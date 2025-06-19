import puppeteer from 'puppeteer';
import { Email } from '../models/Email.js';
import dotenv from 'dotenv';

dotenv.config();

class ScrapingService {
  constructor() {
    this.maxConcurrentBrowsers = parseInt(process.env.MAX_CONCURRENT_BROWSERS) || 3;
    this.scrapingDelay = parseInt(process.env.SCRAPING_DELAY) || 2000;
    this.activeBrowsers = 0;
  }

  async createBrowser() {
    if (this.activeBrowsers >= this.maxConcurrentBrowsers) {
      throw new Error('Maximum concurrent browsers reached');
    }

    this.activeBrowsers++;
    
    const browser = await puppeteer.launch({
      headless: false,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--no-first-run',
        '--no-zygote',
        '--disable-gpu'
      ]
    });

    browser.on('disconnected', () => {
      this.activeBrowsers--;
    });

    return browser;
  }

  async scrapeBraintrustTalent(location) {
    const browser = await this.createBrowser();
    const emails = [];
    
    try {
      const page = await browser.newPage();
      
      // Set user agent to avoid detection
      await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36');
      
      // Navigate to Braintrust talent page
      await page.goto('https://app.usebraintrust.com/talent', {
        waitUntil: 'networkidle2',
        timeout: 30000
      });

      // Wait for page to load
      await page.waitForTimeout(3000);

      // Select location if provided
      if (location) {
        try {
          // Look for location filter
          const locationSelector = '[data-testid="location-filter"], .location-filter, select[name="location"]';
          await page.waitForSelector(locationSelector, { timeout: 5000 });
          await page.select(locationSelector, location);
          await page.waitForTimeout(2000);
        } catch (error) {
          console.log('Location filter not found or not selectable');
        }
      }

      let hasNextPage = true;
      let currentPage = 1;

      while (hasNextPage) {
        console.log(`Scraping page ${currentPage}...`);
        
        // Wait for talent cards to load
        await page.waitForSelector('[data-testid="talent-card"], .talent-card, .profile-card', { timeout: 10000 });
        
        // Get all talent cards on current page
        const talentCards = await page.$$('[data-testid="talent-card"], .talent-card, .profile-card');
        
        for (let i = 0; i < talentCards.length; i++) {
          try {
            const card = talentCards[i];
            
            // Check if talent has GitHub
            const githubElement = await card.$('a[href*="github.com"], .github-link');
            if (!githubElement) {
              console.log('Skipping talent without GitHub');
              continue;
            }

            // Click on the talent card to open profile
            await card.click();
            await page.waitForTimeout(2000);

            // Look for GitHub link in profile
            const githubLink = await page.$('a[href*="github.com"]');
            if (githubLink) {
              const githubUrl = await githubLink.evaluate(el => el.href);
              console.log(`Found GitHub URL: ${githubUrl}`);
              
              // Scrape GitHub for email
              const email = await this.scrapeGitHubEmail(githubUrl);
              if (email) {
                emails.push({
                  email,
                  source: 'braintrust',
                  location,
                  githubUrl
                });
                
                // Save to database
                await Email.saveScrapedEmail(email, 'braintrust', location, githubUrl);
              }
            }

            // Go back to talent list
            await page.goBack();
            await page.waitForTimeout(1000);
            
          } catch (error) {
            console.error('Error processing talent card:', error);
            continue;
          }
        }

        // Check for next page
        try {
          const nextButton = await page.$('[data-testid="next-page"], .next-page, .pagination-next');
          if (nextButton) {
            const isDisabled = await nextButton.evaluate(el => el.disabled || el.classList.contains('disabled'));
            if (!isDisabled) {
              await nextButton.click();
              await page.waitForTimeout(2000);
              currentPage++;
            } else {
              hasNextPage = false;
            }
          } else {
            hasNextPage = false;
          }
        } catch (error) {
          console.log('No next page found or error navigating');
          hasNextPage = false;
        }
      }

    } catch (error) {
      console.error('Error scraping Braintrust:', error);
    } finally {
      await browser.close();
    }

    return emails;
  }

  async scrapeGitHubEmail(githubUrl) {
    const browser = await this.createBrowser();
    
    try {
      const page = await browser.newPage();
      await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36');
      
      // Navigate to GitHub profile
      await page.goto(githubUrl, { waitUntil: 'networkidle2' });
      await page.waitForTimeout(2000);

      // Look for email in profile
      let email = await this.extractEmailFromPage(page);
      
      if (!email) {
        // Look for repositories
        const reposLink = await page.$('a[href*="/repositories"], a[href*="/repos"]');
        if (reposLink) {
          await reposLink.click();
          await page.waitForTimeout(2000);
          
          // Click on first repository
          const firstRepo = await page.$('a[href*="/"]');
          if (firstRepo) {
            await firstRepo.click();
            await page.waitForTimeout(2000);
            
            // Look for commits
            const commitsLink = await page.$('a[href*="/commits"], a[href*="/commits/"]');
            if (commitsLink) {
              await commitsLink.click();
              await page.waitForTimeout(2000);
              
              // Click on first commit
              const firstCommit = await page.$('a[href*="/commit/"]');
              if (firstCommit) {
                await firstCommit.click();
                await page.waitForTimeout(2000);
                
                // Add .patch to URL
                const currentUrl = page.url();
                const patchUrl = currentUrl + '.patch';
                
                await page.goto(patchUrl, { waitUntil: 'networkidle2' });
                await page.waitForTimeout(2000);
                
                // Extract email from patch content
                email = await this.extractEmailFromPage(page);
              }
            }
          }
        }
      }

      return email;
      
    } catch (error) {
      console.error('Error scraping GitHub:', error);
      return null;
    } finally {
      await browser.close();
    }
  }

  async extractEmailFromPage(page) {
    try {
      // Get page content
      const content = await page.content();
      
      // Email regex pattern
      const emailRegex = /([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9._-]+)/gi;
      const matches = content.match(emailRegex);
      
      if (matches && matches.length > 0) {
        // Filter out common false positives
        const validEmails = matches.filter(email => {
          const lowerEmail = email.toLowerCase();
          return !lowerEmail.includes('example.com') && 
                 !lowerEmail.includes('test.com') &&
                 !lowerEmail.includes('noreply') &&
                 !lowerEmail.includes('no-reply') &&
                 !lowerEmail.includes('github.com') &&
                 !lowerEmail.includes('localhost');
        });
        
        return validEmails[0] || null;
      }
      
      return null;
    } catch (error) {
      console.error('Error extracting email:', error);
      return null;
    }
  }

  async scrapeMultipleLocations(locations) {
    const allEmails = [];
    
    for (const location of locations) {
      console.log(`Scraping location: ${location}`);
      const emails = await this.scrapeBraintrustTalent(location);
      allEmails.push(...emails);
      
      // Add delay between locations
      await new Promise(resolve => setTimeout(resolve, this.scrapingDelay));
    }
    
    return allEmails;
  }
}

export default new ScrapingService(); 