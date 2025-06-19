import puppeteer from 'puppeteer';
import { EmailModel } from '../models/Email.js';
import dotenv from 'dotenv';

dotenv.config();

class ScrapingService {
  constructor() {
    this.maxConcurrentBrowsers = parseInt(process.env.MAX_CONCURRENT_BROWSERS) || 3;
    this.scrapingDelay = parseInt(process.env.SCRAPING_DELAY) || 2000;
    this.activeBrowsers = 0;
    this.browser = null;
  }

  async initializeBrowser() {
    if (!this.browser) {
      this.browser = await puppeteer.launch({
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--no-first-run',
          '--no-zygote',
          '--single-process',
          '--disable-gpu'
        ]
      });
    }
    return this.browser;
  }

  async scrapeBraintrustTalent(searchQuery = '', maxResults = 100) {
    const browser = await this.initializeBrowser();
    const page = await browser.newPage();
    
    try {
      // Set user agent to avoid detection
      await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36');
      
      // Navigate to Braintrust talent page
      await page.goto('https://app.usebraintrust.com/talent', {
        waitUntil: 'networkidle2',
        timeout: 30000
      });

      // Wait for the page to load
      await page.waitForSelector('body', { timeout: 10000 });

      // If there's a search query, try to find and fill search input
      if (searchQuery) {
        try {
          // Look for search input - this selector might need adjustment based on actual page structure
          const searchInput = await page.$('input[type="search"], input[placeholder*="search"], .search-input');
          if (searchInput) {
            await searchInput.type(searchQuery);
            await page.keyboard.press('Enter');
            await page.waitForTimeout(2000);
          }
        } catch (error) {
          console.log('Search input not found, proceeding without search');
        }
      }

      // Extract talent profiles
      const profiles = await page.evaluate((maxResults) => {
        const results = [];
        
        // Look for profile cards or list items
        const profileElements = document.querySelectorAll('.talent-card, .profile-card, .user-card, [data-testid*="talent"], [data-testid*="profile"]');
        
        for (let i = 0; i < Math.min(profileElements.length, maxResults); i++) {
          const element = profileElements[i];
          
          // Extract name
          const nameElement = element.querySelector('.name, .full-name, h3, h4, [data-testid*="name"]');
          const name = nameElement ? nameElement.textContent.trim() : '';
          
          // Extract company
          const companyElement = element.querySelector('.company, .organization, .employer, [data-testid*="company"]');
          const company = companyElement ? companyElement.textContent.trim() : '';
          
          // Extract profile URL
          const profileLink = element.querySelector('a[href*="/talent/"], a[href*="/profile/"]');
          const profile = profileLink ? profileLink.href : '';
          
          // Try to extract email from various sources
          let email = '';
          
          // Check for email in text content
          const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g;
          const textContent = element.textContent;
          const emailMatches = textContent.match(emailRegex);
          if (emailMatches) {
            email = emailMatches[0];
          }
          
          // Check for email in data attributes
          if (!email) {
            const emailAttr = element.getAttribute('data-email') || 
                            element.getAttribute('data-user-email') ||
                            element.querySelector('[data-email]')?.getAttribute('data-email');
            if (emailAttr) {
              email = emailAttr;
            }
          }
          
          if (email) {
            results.push({
              email,
              name,
              company,
              profile
            });
          }
        }
        
        return results;
      }, maxResults);

      return profiles;

    } catch (error) {
      console.error('Error scraping Braintrust:', error);
      throw error;
    } finally {
      await page.close();
    }
  }

  async scrapeGitHubFromProfile(profileUrl) {
    if (!profileUrl) return null;
    
    const browser = await this.initializeBrowser();
    const page = await browser.newPage();
    
    try {
      await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36');
      
      await page.goto(profileUrl, {
        waitUntil: 'networkidle2',
        timeout: 15000
      });

      // Look for GitHub links
      const githubInfo = await page.evaluate(() => {
        const githubLinks = Array.from(document.querySelectorAll('a[href*="github.com"]'));
        
        for (const link of githubLinks) {
          const href = link.href;
          const username = href.match(/github\.com\/([^\/]+)/)?.[1];
          
          if (username) {
            return {
              githubUrl: href,
              username: username
            };
          }
        }
        
        return null;
      });

      return githubInfo;

    } catch (error) {
      console.error('Error scraping GitHub from profile:', error);
      return null;
    } finally {
      await page.close();
    }
  }

  async scrapeGitHubEmails(githubUrl) {
    if (!githubUrl) return [];
    
    const browser = await this.initializeBrowser();
    const page = await browser.newPage();
    
    try {
      await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36');
      
      await page.goto(githubUrl, {
        waitUntil: 'networkidle2',
        timeout: 15000
      });

      // Extract email from GitHub profile
      const email = await page.evaluate(() => {
        // Look for email in profile bio or other elements
        const emailElements = document.querySelectorAll('.bio, .profile-bio, [data-testid*="bio"]');
        
        for (const element of emailElements) {
          const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g;
          const matches = element.textContent.match(emailRegex);
          if (matches) {
            return matches[0];
          }
        }
        
        return null;
      });

      return email ? [email] : [];

    } catch (error) {
      console.error('Error scraping GitHub emails:', error);
      return [];
    } finally {
      await page.close();
    }
  }

  async startScrapingJob(jobId, searchQuery = '', maxResults = 100) {
    try {
      // Create scraping job record
      const jobData = {
        jobId,
        status: 'running',
        targetUrl: 'https://app.usebraintrust.com/talent',
        searchQuery,
        maxResults,
        startedAt: new Date()
      };

      await EmailModel.createScrapingJob(jobData);

      // Start scraping
      const profiles = await this.scrapeBraintrustTalent(searchQuery, maxResults);
      
      // For each profile, try to get GitHub info and emails
      const enrichedProfiles = [];
      
      for (const profile of profiles) {
        let emails = [profile.email];
        
        // If we have a profile URL, try to get GitHub info
        if (profile.profile) {
          const githubInfo = await this.scrapeGitHubFromProfile(profile.profile);
          
          if (githubInfo && githubInfo.githubUrl) {
            const githubEmails = await this.scrapeGitHubEmails(githubInfo.githubUrl);
            emails = [...new Set([...emails, ...githubEmails])];
            
            profile.githubUrl = githubInfo.githubUrl;
          }
        }
        
        // Add all found emails to the profile
        profile.emails = emails.filter(email => email && email.trim() !== '');
        
        if (profile.emails.length > 0) {
          enrichedProfiles.push(profile);
        }
      }

      // Update job with results
      await EmailModel.updateScrapingJob(jobId, {
        status: 'completed',
        results: enrichedProfiles,
        completedAt: new Date()
      });

      return enrichedProfiles;

    } catch (error) {
      console.error('Error in scraping job:', error);
      
      // Update job with error
      await EmailModel.updateScrapingJob(jobId, {
        status: 'failed',
        errorMessage: error.message,
        completedAt: new Date()
      });
      
      throw error;
    }
  }

  async getScrapingJobByJobId(jobId) {
    return await EmailModel.getScrapingJobByJobId(jobId);
  }

  async getAllScrapingJobs() {
    return await EmailModel.getAllScrapingJobs();
  }

  async closeBrowser() {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }
}

export default new ScrapingService(); 