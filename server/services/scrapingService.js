import puppeteer from 'puppeteer';
import { EmailModel } from '../models/Email.js';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

// Helper function to create a delay
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

class ScrapingService {
  constructor() {
    this.maxConcurrentBrowsers = parseInt(process.env.MAX_CONCURRENT_BROWSERS) || 3;
    this.scrapingDelay = parseInt(process.env.SCRAPING_DELAY) || 2000;
    this.activeBrowsers = 0;
    this.browser = null;
  }

  async initializeBrowser() {
    if (!this.browser || !this.browser.isConnected()) {
      try {
        // Close existing browser if it exists but is disconnected
        if (this.browser) {
          try {
            await this.browser.close();
          } catch (error) {
            console.log('Error closing existing browser:', error.message);
          }
        }
        
        this.browser = await puppeteer.launch({
          headless: false,
          userDataDir: path.resolve('./puppeteer_user_data'),
          args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-accelerated-2d-canvas',
            '--no-first-run',
            '--no-zygote',
            '--single-process',
            '--disable-gpu',
            '--disable-web-security',
            '--disable-features=VizDisplayCompositor'
          ],
          ignoreDefaultArgs: ['--disable-extensions']
        });
        
        // Add error handlers for browser disconnection
        this.browser.on('disconnected', () => {
          console.log('Browser disconnected, will reinitialize on next use');
          this.browser = null;
        });
        
      } catch (error) {
        console.error('Error initializing browser:', error);
        throw error;
      }
    }
    return this.browser;
  }

  async isBrowserConnected() {
    return this.browser && this.browser.isConnected();
  }

  async ensureBrowserConnection() {
    if (!await this.isBrowserConnected()) {
      console.log('Browser not connected, reinitializing...');
      await this.initializeBrowser();
    }
    return this.browser;
  }

  async scrapeBraintrustTalentEnhanced(searchQuery = '', maxResults = 100, pageNumber = 1) {
    console.log('Starting enhanced Braintrust talent scraping for:', searchQuery, 'page:', pageNumber);
    
    let browser = null;
    let page = null;
    
    try {
      browser = await this.ensureBrowserConnection();
      page = await browser.newPage();
      
      // Set user agent to avoid detection
      await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36');
      
      console.log('\n ACTION REQUIRED: Please log in to your Google/Braintrust account in the new browser window. The script will continue once you navigate to the talent page.\n');

      // Navigate to Braintrust talent page with retry logic
      let talentUrl = 'https://app.usebraintrust.com/talent';
      let navigationSuccess = false;
      let retryCount = 0;
      const maxRetries = 3;
      
      while (!navigationSuccess && retryCount < maxRetries) {
        try {
          await page.goto(talentUrl, {
            waitUntil: 'networkidle2',
            timeout: 120000
          });
          navigationSuccess = true;
        } catch (error) {
          retryCount++;
          console.log(`Navigation attempt ${retryCount} failed:`, error.message);
          if (retryCount < maxRetries) {
            await delay(2000);
            // Reinitialize browser if connection was lost
            if (error.message.includes('Protocol error') || error.message.includes('Connection closed')) {
              browser = await this.ensureBrowserConnection();
              page = await browser.newPage();
              await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36');
            }
          } else {
            throw error;
          }
        }
      }

      // Wait for the page to load completely
      await page.waitForSelector('body', { timeout: 10000 });
      await delay(3000); // Additional wait to ensure page is fully loaded

      // Apply location filter if searchQuery is a location
      if (searchQuery) {
        const locationKeywords = ['united kingdom', 'canada', 'india', 'japan', 'china', 'london', 'toronto', 'mumbai', 'tokyo', 'beijing', 'california', 'texas', 'new york', 'united states', 'usa'];
        const isLocation = locationKeywords.some(keyword => 
          searchQuery.toLowerCase().includes(keyword.toLowerCase())
        );

        if (isLocation) {
          console.log(`Detected location search: "${searchQuery}". Applying location filter...`);
          try {
            const cleanLocation = searchQuery.split(',')[0].trim();
            await this.applyLocationFilter(page, cleanLocation, pageNumber);
            console.log(`Successfully applied location filter for: ${cleanLocation}`);
            
            // Wait for the URL to update after applying filter
            await delay(3000);
          } catch (error) {
            console.error(`Failed to apply location filter for ${searchQuery}:`, error);
          }
        }
      }

      // Now append page parameter to the current URL with retry logic
      if (pageNumber > 1) {
        let pageNavigationSuccess = false;
        retryCount = 0;
        
        while (!pageNavigationSuccess && retryCount < maxRetries) {
          try {
            const currentUrl = page.url();
            const separator = currentUrl.includes('?') ? '&' : '?';
            const newUrl = `${currentUrl}${separator}page=${pageNumber}`;
            console.log(`Navigating to page ${pageNumber}: ${newUrl}`);
            
            await page.goto(newUrl, {
              waitUntil: 'networkidle2',
              timeout: 30000
            });
            
            await delay(3000);
            pageNavigationSuccess = true;
          } catch (error) {
            retryCount++;
            console.log(`Page navigation attempt ${retryCount} failed:`, error.message);
            if (retryCount < maxRetries) {
              await delay(2000);
              // Reinitialize browser if connection was lost
              if (error.message.includes('Protocol error') || error.message.includes('Connection closed')) {
                browser = await this.ensureBrowserConnection();
                page = await browser.newPage();
                await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36');
                // Navigate back to talent page
                await page.goto('https://app.usebraintrust.com/talent', {
                  waitUntil: 'networkidle2',
                  timeout: 120000
                });
                await delay(3000);
              }
            } else {
              throw error;
            }
          }
        }
      }

      const scrapedEmails = [];
      let currentPage = pageNumber;
      let totalProfilesProcessed = 0;
      
      while (totalProfilesProcessed < maxResults) {
        console.log(`Processing page ${currentPage}, profiles processed: ${totalProfilesProcessed}`);
        
        try {
          // Wait for talent cards to load with retry logic
          let profileData = [];
          let retryCount = 0;
          const maxRetries = 3;
          
          while (profileData.length === 0 && retryCount < maxRetries) {
            try {
              await page.waitForSelector('.style_talent-listing-card__link__7-HwD', { timeout: 10000 });
              await delay(2000); // Wait for dynamic content to load
              
              // Extract profile information including name, location, skills, and profile URL
              profileData = await page.evaluate(() => {
                const profiles = [];
                const profileCards = document.querySelectorAll('.style_talent-listing-card__wrapper__Z0E85');
                
                profileCards.forEach(card => {
                  try {
                    // Get profile link
                    const profileLink = card.querySelector('.style_talent-listing-card__link__7-HwD');
                    const profileUrl = profileLink ? profileLink.href : null;
                    
                    if (!profileUrl) return;
                    
                    // Get name
                    const nameElement = card.querySelector('.style_talent-listing-card__name__t9VgU a');
                    const name = nameElement ? nameElement.textContent.trim() : '';
                    
                    // Get location
                    const locationElement = card.querySelector('.style_talent-listing-card__timezone__eBxp0 p');
                    const location = locationElement ? locationElement.textContent.trim() : '';
                    
                    // Get skills
                    const skillElements = card.querySelectorAll('.style_talent-listing-card__skills__BkMdO .chip-ds');
                    const skills = Array.from(skillElements).map(skill => {
                      const skillText = skill.querySelector('.chip-ds__label');
                      return skillText ? skillText.textContent.trim() : '';
                    }).filter(skill => skill);
                    
                    profiles.push({
                      profileUrl,
                      name,
                      location,
                      skills: skills.join(', ')
                    });
                  } catch (error) {
                    console.log('Error extracting profile data:', error);
                  }
                });
                
                return profiles;
              });
              
              if (profileData.length === 0) {
                console.log(`No profile data found on attempt ${retryCount + 1}, retrying...`);
                retryCount++;
                await delay(2000);
              }
            } catch (error) {
              console.log(`Error finding profile data on attempt ${retryCount + 1}:`, error.message);
              retryCount++;
              await delay(2000);
            }
          }
          
          if (profileData.length === 0) {
            console.log('No profile data found after all retries, moving to next page or stopping');
            break;
          }
          
          console.log(`Found ${profileData.length} profiles on page ${currentPage}`);
          
          // Process each profile on the current page
          for (let i = 0; i < profileData.length && totalProfilesProcessed < maxResults; i++) {
            const profile = profileData[i];
            console.log(`Processing profile ${totalProfilesProcessed + 1}/${maxResults}: ${profile.name} - ${profile.profileUrl}`);
            
            try {
              // Navigate to individual profile page with proper error handling and retry logic
              let profileNavigationSuccess = false;
              retryCount = 0;
              
              while (!profileNavigationSuccess && retryCount < maxRetries) {
                try {
                  await page.goto(profile.profileUrl, { 
                    waitUntil: 'networkidle2',
                    timeout: 30000 
                  });
                  
                  // Wait for page to load completely
                  await delay(2000);
                  profileNavigationSuccess = true;
                } catch (error) {
                  retryCount++;
                  console.log(`Profile navigation attempt ${retryCount} failed:`, error.message);
                  if (retryCount < maxRetries) {
                    await delay(2000);
                    // Reinitialize browser if connection was lost
                    if (error.message.includes('Protocol error') || error.message.includes('Connection closed')) {
                      browser = await this.ensureBrowserConnection();
                      page = await browser.newPage();
                      await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36');
                    }
                  } else {
                    console.log(`Failed to navigate to profile after ${maxRetries} attempts, skipping...`);
                    break;
                  }
                }
              }
              
              if (!profileNavigationSuccess) {
                continue; // Skip this profile and move to next
              }
              
              // Look for GitHub link with error handling
              let githubLink = null;
              try {
                githubLink = await page.evaluate(() => {
                  const githubButton = document.querySelector('a[href*="github.com"][target="_blank"]');
                  return githubButton ? githubButton.href : null;
                });
              } catch (evalError) {
                console.log('Error evaluating GitHub link:', evalError.message);
                githubLink = null;
              }
              
              if (githubLink) {
                console.log(`Found GitHub link: ${githubLink}`);
                
                try {
                  // Open GitHub profile in new tab with error handling
                  let githubPage = null;
                  try {
                    githubPage = await browser.newPage();
                    await githubPage.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36');
                    await githubPage.goto(githubLink, { 
                      waitUntil: 'networkidle2',
                      timeout: 30000 
                    });
                    
                    // Wait for GitHub page to load
                    await delay(2000);
                  } catch (githubNavError) {
                    console.log('Error navigating to GitHub page:', githubNavError.message);
                    if (githubPage) {
                      try {
                        await githubPage.close();
                      } catch (closeError) {
                        console.log('Error closing GitHub page:', closeError.message);
                      }
                    }
                    continue; // Skip this profile and move to next
                  }
                  
                  // Look for repository links with error handling
                  let repoLinks = [];
                  try {
                    repoLinks = await githubPage.evaluate(() => {
                      // More specific selector for repository links
                      const repos = Array.from(document.querySelectorAll('a[href*="/"][data-view-component="true"].Link'));
                      
                      // Filter for actual repository links (should contain username/repo pattern)
                      return repos
                        .filter(repo => {
                          const href = repo.getAttribute('href');
                          // Check if it's a repository link (contains username/repo pattern)
                          return href && 
                                 href.startsWith('/') && 
                                 !href.includes('?') && 
                                 !href.includes('#') &&
                                 href.split('/').length === 3 && // username/repo format
                                 !href.includes('github.com'); // Exclude full URLs
                        })
                        .map(repo => {
                          const href = repo.getAttribute('href');
                          // Convert relative URLs to absolute GitHub URLs
                          return href.startsWith('/') ? `https://github.com${href}` : href;
                        })
                        .filter(href => href.includes('github.com'));
                    });
                  } catch (evalError) {
                    console.log('Error evaluating repository links:', evalError.message);
                  }
                  
                  if (repoLinks.length > 0) {
                    console.log(`Found ${repoLinks.length} repositories`);
                    
                    // Try to find email in commits from the first repository
                    const firstRepoUrl = repoLinks[0];
                    console.log(`Checking repository: ${firstRepoUrl}`);
                    
                    await githubPage.goto(firstRepoUrl, { 
                      waitUntil: 'networkidle2',
                      timeout: 30000 
                    });
                    await delay(2000);
                    
                    // Look for commits link with error handling
                    let commitsLink = null;
                    try {
                      commitsLink = await githubPage.evaluate(() => {
                        const links = Array.from(document.querySelectorAll('a'));
                        const commitsLink = links.find(link => 
                          link.textContent.includes('commits') || 
                          link.href.includes('/commits')
                        );
                        return commitsLink ? commitsLink.href : null;
                      });
                    } catch (evalError) {
                      console.log('Error evaluating commits link:', evalError.message);
                    }
                    
                    if (commitsLink) {
                      console.log(`Found commits link: ${commitsLink}`);
                      await githubPage.goto(commitsLink, { 
                        waitUntil: 'networkidle2',
                        timeout: 30000 
                      });
                      await delay(2000);
                      
                      // Find first commit link with error handling
                      let firstCommitLink = null;
                      try {
                        firstCommitLink = await githubPage.evaluate(() => {
                          const commitLinks = Array.from(document.querySelectorAll('a[href*="/commit/"]'));
                          return commitLinks.length > 0 ? commitLinks[0].href : null;
                        });
                      } catch (evalError) {
                        console.log('Error evaluating commit links:', evalError.message);
                      }
                      
                      if (firstCommitLink) {
                        console.log(`Found commit link: ${firstCommitLink}`);
                        
                        // Navigate to commit page and add .patch to URL
                        const patchUrl = firstCommitLink + '.patch';
                        await githubPage.goto(patchUrl, { 
                          waitUntil: 'networkidle2',
                          timeout: 30000 
                        });
                        await delay(2000);
                        
                        // Extract email from patch content with error handling
                        let email = null;
                        try {
                          email = await githubPage.evaluate(() => {
                            const content = document.body.textContent;
                            const emailMatch = content.match(/From: .*? <([^>]+@[^>]+)>/);
                            return emailMatch ? emailMatch[1] : null;
                          });
                        } catch (evalError) {
                          console.log('Error extracting email from patch:', evalError.message);
                        }
                        
                        if (email) {
                          console.log(`Found email: ${email}`);
                          
                          // Validate email - filter out invalid emails
                          const isValidEmail = (email) => {
                            // Filter out GitHub noreply emails
                            if (email.includes('noreply.github.com') || 
                                email.includes('users.noreply.github.com') ||
                                email.includes('@users.noreply.github.com')) {
                              return false;
                            }
                            
                            // Filter out emails that are just numbers or look like IDs
                            if (/^\d+@/.test(email) || /^\d+[+]\w+@/.test(email)) {
                              return false;
                            }
                            
                            // Basic email format validation
                            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                            if (!emailRegex.test(email)) {
                              return false;
                            }
                            
                            // Filter out common invalid patterns
                            const invalidPatterns = [
                              'example.com',
                              'test.com',
                              'localhost',
                              'invalid',
                              'no-reply',
                              'noreply'
                            ];
                            
                            const emailLower = email.toLowerCase();
                            return !invalidPatterns.some(pattern => emailLower.includes(pattern));
                          };
                          
                          if (isValidEmail(email)) {
                            // Save email to database with all profile metadata
                            try {
                              await EmailModel.createScrapedEmail({
                                email: email,
                                name: profile.name,
                                location: profile.location,
                                skills: profile.skills,
                                search_location: searchQuery,
                                page: currentPage,
                                profile_url: profile.profileUrl
                              });
                              console.log(`Email saved to database: ${email}`);
                            } catch (dbError) {
                              console.error('Error saving email to database:', dbError.message);
                            }
                            
                            scrapedEmails.push({
                              email: email,
                              name: profile.name,
                              location: profile.location,
                              skills: profile.skills,
                              search_location: searchQuery,
                              page: currentPage,
                              profile_url: profile.profileUrl
                            });
                          } else {
                            console.log(`Skipping invalid email: ${email}`);
                          }
                        } else {
                          console.log('No email found in commit patch');
                        }
                      } else {
                        console.log('No commit links found');
                      }
                    } else {
                      console.log('No commits link found');
                    }
                  } else {
                    console.log('No repositories found');
                  }
                  
                  // Always close GitHub page to prevent memory leaks
                  if (githubPage) {
                    try {
                      await githubPage.close();
                    } catch (closeError) {
                      console.log('Error closing GitHub page:', closeError.message);
                    }
                  }
                } catch (githubError) {
                  console.error('Error processing GitHub profile:', githubError.message);
                  // Ensure GitHub page is closed even if there's an error
                  if (githubPage) {
                    try {
                      await githubPage.close();
                    } catch (closeError) {
                      console.log('Error closing GitHub page after error:', closeError.message);
                    }
                  }
                }
              } else {
                console.log('No GitHub link found on profile');
              }
              
              totalProfilesProcessed++;
              
            } catch (profileError) {
              console.error(`Error processing profile ${profile.profileUrl}:`, profileError.message);
              continue;
            }
          }
          
          // Check if there are more pages with error handling
          let hasNextPage = false;
          try {
            // First, let's log the current page URL to understand where we are
            const currentUrl = await page.url();
            console.log(`Current page URL: ${currentUrl}`);
            
            // Check if we're on an individual profile page (which won't have pagination)
            if (currentUrl.includes('/talent/') && currentUrl.match(/\/talent\/\d+/)) {
              console.log('⚠️  Currently on individual profile page - need to go back to listing page');
              
              // Navigate back to the main talent listing page
              const baseUrl = currentUrl.split('/talent/')[0] + '/talent/';
              const urlParams = new URLSearchParams();
              
              // Preserve any existing query parameters
              if (currentUrl.includes('place_id=')) {
                const placeIdMatch = currentUrl.match(/place_id=([^&]+)/);
                if (placeIdMatch) {
                  urlParams.set('place_id', placeIdMatch[1]);
                }
              }
              
              // Add the current page number
              urlParams.set('page', currentPage.toString());
              
              const listingPageUrl = `${baseUrl}?${urlParams.toString()}`;
              console.log(`🔄 Navigating back to listing page: ${listingPageUrl}`);
              
              try {
                await page.goto(listingPageUrl, {
                  waitUntil: 'networkidle2',
                  timeout: 30000
                });
                
                await delay(2000); // Wait for the page to load
                console.log(`✅ Now on listing page: ${await page.url()}`);
              } catch (navError) {
                console.log('❌ Navigation failed, trying to reconnect...');
                
                // Try to reconnect to browser and create new page
                try {
                  browser = await this.ensureBrowserConnection();
                  page = await browser.newPage();
                  await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36');
                  
                  // Navigate directly to the listing page
                  await page.goto(listingPageUrl, {
                    waitUntil: 'networkidle2',
                    timeout: 30000
                  });
                  
                  await delay(2000);
                  console.log(`✅ Reconnected and now on listing page: ${await page.url()}`);
                } catch (reconnectError) {
                  console.log('❌ Reconnection failed:', reconnectError.message);
                  // Continue without pagination check
                  hasNextPage = false;
                  console.log(`📄 Next page available: ${hasNextPage}`);
                  break;
                }
              }
            }
            
            // Now check for next page
            hasNextPage = await page.evaluate(() => {
              console.log('🔍 Checking for next page button...');
              
              // Look for the next page link using the correct selector from the HTML
              const nextButton = document.querySelector('a[aria-label="Go to next page"]');
              
              console.log('All pagination elements found:', {
                total: document.querySelectorAll('a[aria-label*="page"]').length,
                nextButton: nextButton ? 'found' : 'not found',
                allPaginationLinks: Array.from(document.querySelectorAll('a[aria-label*="page"]')).map(el => ({
                  ariaLabel: el.getAttribute('aria-label'),
                  href: el.href,
                  classes: el.className,
                  ariaDisabled: el.getAttribute('aria-disabled'),
                  tabIndex: el.tabIndex
                }))
              });
              
              // For <a> tags, we need to check different properties than for buttons
              if (nextButton) {
                // Check if the link is disabled using multiple indicators
                const isDisabled = nextButton.classList.contains('Mui-disabled') || 
                                 nextButton.hasAttribute('disabled') ||
                                 nextButton.getAttribute('aria-disabled') === 'true' ||
                                 nextButton.style.pointerEvents === 'none' ||
                                 nextButton.style.opacity === '0.5' ||
                                 nextButton.tabIndex === -1;
                
                const hasValidHref = nextButton.href && nextButton.href !== 'javascript:void(0)' && nextButton.href !== '#';
                
                return !isDisabled && hasValidHref;
              }
              
              // Fallback: Try to find next page link using different selectors
              console.log('Trying fallback selectors for next page...');
              
              // Method 1: Look for any link with "next" in aria-label
              const nextLink1 = document.querySelector('a[aria-label*="next"]');
              if (nextLink1) {
                console.log('Found next link with fallback 1:', nextLink1.href);
                const isDisabled = nextLink1.classList.contains('Mui-disabled') || 
                                 nextLink1.getAttribute('aria-disabled') === 'true';
                return !isDisabled && nextLink1.href;
              }
              
              // Method 2: Look for link with NavigateNextIcon
              const nextLink2 = document.querySelector('a svg[data-testid="NavigateNextIcon"]');
              if (nextLink2) {
                const parentLink = nextLink2.closest('a');
                if (parentLink) {
                  console.log('Found next link with NavigateNextIcon:', parentLink.href);
                  const isDisabled = parentLink.classList.contains('Mui-disabled') || 
                                   parentLink.getAttribute('aria-disabled') === 'true';
                  return !isDisabled && parentLink.href;
                }
              }
              
              // Method 3: Look for any pagination link that's not disabled
              const allPaginationLinks = document.querySelectorAll('a[href*="page="]');
              for (const link of allPaginationLinks) {
                const isDisabled = link.classList.contains('Mui-disabled') || 
                                 link.getAttribute('aria-disabled') === 'true';
                if (!isDisabled && link.href.includes('page=')) {
                  const currentPageMatch = window.location.href.match(/page=(\d+)/);
                  const linkPageMatch = link.href.match(/page=(\d+)/);
                  if (currentPageMatch && linkPageMatch) {
                    const currentPage = parseInt(currentPageMatch[1]);
                    const linkPage = parseInt(linkPageMatch[1]);
                    if (linkPage > currentPage) {
                      console.log('Found next page link with page number check:', link.href);
                      return true;
                    }
                  }
                }
              }
              
              return false;
            });
          } catch (evalError) {
            console.log('❌ Error checking for next page:', evalError.message);
            console.log('Error stack:', evalError.stack);
            // If there's an error, assume no next page
            hasNextPage = false;
          }
          
          console.log(`📄 Next page available: ${hasNextPage}`);
          
          // Navigate to next page if we've processed all profiles on current page (20 profiles) 
          // and haven't reached maxResults yet
          if (hasNextPage && totalProfilesProcessed < maxResults) {
            console.log(`Processed all ${profileData.length} profiles on page ${currentPage}, moving to next page...`);
            try {
              await page.click('a[aria-label="Go to next page"]');
              await delay(3000);
              currentPage++;
            } catch (navError) {
              console.error('Error navigating to next page:', navError.message);
              break;
            }
          } else if (totalProfilesProcessed >= maxResults) {
            console.log(`Reached max profiles limit (${maxResults}), stopping...`);
            break;
          } else {
            console.log('No more pages available');
            break;
          }
          
        } catch (pageError) {
          console.error(`Error processing page ${currentPage}:`, pageError.message);
          break;
        }
      }
      
      console.log(`Scraping completed. Found ${scrapedEmails.length} emails from ${totalProfilesProcessed} profiles`);
      return scrapedEmails;

    } catch (error) {
      console.error('Error in enhanced Braintrust scraping:', error);
      throw error;
    } finally {
      // Ensure proper cleanup even if there's an error
      try {
        if (page && !page.isClosed()) {
          await page.close();
        }
      } catch (cleanupError) {
        console.log('Error during page cleanup:', cleanupError.message);
      }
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
    }
  }

  async startScrapingJob(jobId, searchQuery = '', maxResults = 100, pageNumber = 1) {
    try {
      // Update job status to 'running'
      await EmailModel.updateScrapingJob(jobId, {
        status: 'running',
        startedAt: new Date()
      });

      console.log(`Starting enhanced scraping job with query: "${searchQuery}", page: ${pageNumber}`);

      // Use the enhanced scrapeBraintrustTalent method that implements the complete workflow
      const profiles = await this.scrapeBraintrustTalentEnhanced(searchQuery, maxResults, pageNumber);
      
      console.log(`Enhanced scraping completed. Found ${profiles.length} profiles with emails.`);

      // Update job with results
      await EmailModel.updateScrapingJob(jobId, {
        status: 'completed',
        results: profiles,
        completedAt: new Date()
      });

      return profiles;

    } catch (error) {
      console.error('Error in enhanced scraping job:', error);
      await EmailModel.updateScrapingJob(jobId, {
        status: 'failed',
        errorMessage: `Error during enhanced scraping process: ${error.message}`,
        completedAt: new Date(),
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

  async updateJobProgress(jobId, progress) {
    // Implementation of updateJobProgress method
  }

  async closeBrowser() {
    // This function will now do nothing, to keep the browser open.
    console.log('Browser window is being kept open for persistent sessions.');
  }

  async scrapeMultipleLocations(locations = []) {
    const browser = await this.initializeBrowser();
    const page = await browser.newPage();
    const allEmails = [];
    
    try {
      // Set user agent to avoid detection
      await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36');
      
      console.log('\n ACTION REQUIRED: Please log in to your account in the new browser window. The script will continue once you navigate to the talent page.\n');

      // Navigate to the talent page
      await page.goto('https://app.usebraintrust.com/talent', {
        waitUntil: 'networkidle2',
        timeout: 120000
      });

      // Wait for the page to load
      await page.waitForSelector('body', { timeout: 10000 });

      // Process each location
      for (const location of locations) {
        console.log(`Processing location: ${location}`);
        
        try {
          // Apply location filter
          await this.applyLocationFilter(page, location);
          
          // Wait for results to load
          await delay(3000);
          
          // Extract emails from current location
          const locationEmails = await this.extractEmailsFromPage(page, location);
          allEmails.push(...locationEmails);
          
          console.log(`Found ${locationEmails.length} emails for location: ${location}`);
          
        } catch (error) {
          console.error(`Error processing location ${location}:`, error);
          // Continue with next location
        }
      }

      return allEmails;

    } catch (error) {
      console.error('Error in scrapeMultipleLocations:', error);
      throw error;
    }
  }

  async applyLocationFilter(page, location, pageNumber) {
    try {
      // Look for location button - find button containing span with title="Location"
      const locationButton = await page.evaluate(() => {
        const locationSpan = document.querySelector('span[title="Location"]');
        if (locationSpan) {
          return locationSpan.closest('button');
        }
        return null;
      });
      
      if (locationButton) {
        console.log('Found location button, clicking...');
        await page.click('span[title="Location"]');
      } else {
        console.log('Location button not found, trying alternative selectors...');
        // Try alternative selectors based on the HTML structure you provided
        const alternativeSelectors = [
          'button:has(svg[viewBox="0 0 11 14"])',
          'button:has(.style_button__icon__N0xIj)',
          '[data-testid="location-filter"]',
          'button[title="Location"]'
        ];
        
        for (const selector of alternativeSelectors) {
          const button = await page.$(selector);
          if (button) {
            console.log(`Found location button with selector: ${selector}`);
            await button.click();
            break;
          }
        }
      }

      // Wait for the location popup to appear
      await page.waitForSelector('.style_popover-content__9uguX, [data-testid="multiple-location-field"], .MuiAutocomplete-root', { 
        timeout: 10000 
      });

      // Wait a bit for the popup to fully load
      await delay(1000);

      // Find the location input field
      const locationInput = await page.$('#location, .MuiAutocomplete-input');
      
      if (!locationInput) {
        throw new Error('Location input field not found');
      }

      // Clear the input and type the location
      await locationInput.click();
      await locationInput.type(location);
      
      // Wait for suggestions to appear
      await delay(1000);
      
      // Press Enter to select the first suggestion
      await page.keyboard.press('Enter');
      
      // Wait for the selection to be applied
      await delay(1000);

      // Improved Apply button detection with multiple strategies
      let applyButtonClicked = false;
      
      // Strategy 1: Look for button with exact text "Apply"
      try {
        const applyButton = await page.evaluate(() => {
          const buttons = Array.from(document.querySelectorAll('button'));
          const applyButton = buttons.find(button => {
            const text = button.textContent.trim();
            return text === 'Apply';
          });
          return applyButton;
        });
        
        if (applyButton) {
          await page.evaluate(() => {
            const buttons = Array.from(document.querySelectorAll('button'));
            const applyButton = buttons.find(button => {
              const text = button.textContent.trim();
              return text === 'Apply';
            });
            if (applyButton) {
              applyButton.click();
            }
          });
          console.log(`Applied location filter: ${location}`);
          applyButtonClicked = true;
        }
      } catch (error) {
        console.log('Strategy 1 failed:', error.message);
      }
      
      // Strategy 2: Look for button with class css-8az1x and text containing "Apply"
      if (!applyButtonClicked) {
        try {
          const applyButton = await page.evaluate(() => {
            const buttons = Array.from(document.querySelectorAll('.css-8az1x'));
            const applyButton = buttons.find(button => {
              const text = button.textContent.trim();
              return text.includes('Apply');
            });
            return applyButton;
          });
          
          if (applyButton) {
            await page.evaluate(() => {
              const buttons = Array.from(document.querySelectorAll('.css-8az1x'));
              const applyButton = buttons.find(button => {
                const text = button.textContent.trim();
                return text.includes('Apply');
              });
              if (applyButton) {
                applyButton.click();
              }
            });
            console.log(`Applied location filter using css-8az1x: ${location}`);
            applyButtonClicked = true;
          }
        } catch (error) {
          console.log('Strategy 2 failed:', error.message);
        }
      }
      
      // Strategy 3: Look for any button with text starting with "Apply"
      if (!applyButtonClicked) {
        try {
          const applyButton = await page.evaluate(() => {
            const buttons = Array.from(document.querySelectorAll('button'));
            const applyButton = buttons.find(button => {
              const text = button.textContent.trim();
              return text.startsWith('Apply');
            });
            return applyButton;
          });
          
          if (applyButton) {
            await page.evaluate(() => {
              const buttons = Array.from(document.querySelectorAll('button'));
              const applyButton = buttons.find(button => {
                const text = button.textContent.trim();
                return text.startsWith('Apply');
              });
              if (applyButton) {
                applyButton.click();
              }
            });
            console.log(`Applied location filter using text starts with Apply: ${location}`);
            applyButtonClicked = true;
          }
        } catch (error) {
          console.log('Strategy 3 failed:', error.message);
        }
      }
      
      // Strategy 4: Try clicking by XPath
      if (!applyButtonClicked) {
        try {
          const applyButton = await page.evaluateHandle(() => {
            const xpath = "//button[contains(text(), 'Apply')]";
            const result = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null);
            return result.singleNodeValue;
          });
          
          if (applyButton) {
            await applyButton.click();
            console.log(`Applied location filter using XPath: ${location}`);
            applyButtonClicked = true;
          }
        } catch (error) {
          console.log('Strategy 4 failed:', error.message);
        }
      }

      if (!applyButtonClicked) {
        console.log('Apply button not found, location filter may have been applied automatically');
      }

      // Wait for the filter to be applied and results to load
      await delay(3000);

    } catch (error) {
      console.error(`Error applying location filter for ${location}:`, error);
      throw error;
    }
  }

  async extractEmailsFromPage(page, location) {
    try {
      const emails = await page.evaluate((location) => {
        const results = [];
        
        // Look for profile cards or list items
        const profileElements = document.querySelectorAll('.talent-card, .profile-card, .user-card, [data-testid*="talent"], [data-testid*="profile"], .css-1oi6jqs');
        
        for (const element of profileElements) {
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
              profile,
              source: 'web_scraping',
              location: location
            });
          }
        }
        
        return results;
      }, location);

      return emails;

    } catch (error) {
      console.error(`Error extracting emails for location ${location}:`, error);
      return [];
    }
  }
}

const scrapingService = new ScrapingService();
export default scrapingService; 