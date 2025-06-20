// Example: Using the API endpoint for integrated scraping (locations and search via searchQuery)
// This script demonstrates how to trigger scraping jobs via the API

const API_BASE_URL = 'http://localhost:3000/api';

async function startLocationScraping() {
  console.log('🚀 Starting Location-Based Scraping via API...\n');
  
  try {
    // Example 1: Scrape using location as search query
    const scrapingJob = await fetch(`${API_BASE_URL}/scraping/start`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        searchQuery: 'United Kingdom',
        maxEmails: 50
      })
    });
    
    const jobResponse = await scrapingJob.json();
    
    if (jobResponse.success) {
      console.log('✅ Location-based scraping job started successfully!');
      console.log(`📋 Job ID: ${jobResponse.jobId}`);
      
      // Monitor job progress
      await monitorJobProgress(jobResponse.jobId);
      
    } else {
      console.error('❌ Failed to start location-based scraping job:', jobResponse.error);
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

async function startSearchScraping() {
  console.log('🔍 Starting Search-Based Scraping via API...\n');
  
  try {
    // Example 2: Scrape using search query
    const scrapingJob = await fetch(`${API_BASE_URL}/scraping/start`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        searchQuery: 'React Developer',
        maxEmails: 30
      })
    });
    
    const jobResponse = await scrapingJob.json();
    
    if (jobResponse.success) {
      console.log('✅ Search-based scraping job started successfully!');
      console.log(`📋 Job ID: ${jobResponse.jobId}`);
      
      // Monitor job progress
      await monitorJobProgress(jobResponse.jobId);
      
    } else {
      console.error('❌ Failed to start search-based scraping job:', jobResponse.error);
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

async function monitorJobProgress(jobId) {
  console.log('\n📊 Monitoring job progress...');
  
  const maxAttempts = 60; // 5 minutes with 5-second intervals
  let attempts = 0;
  
  while (attempts < maxAttempts) {
    try {
      const response = await fetch(`${API_BASE_URL}/jobs/${jobId}?queue=web_scraping`);
      const jobData = await response.json();
      
      if (jobData.success) {
        const job = jobData.job;
        console.log(`📈 Job Status: ${job.state} (${job.progress || 0}%)`);
        
        if (job.state === 'completed') {
          console.log('🎉 Job completed successfully!');
          console.log(`📧 Results: ${job.results ? job.results.length : 0} profiles found`);
          break;
        } else if (job.state === 'failed') {
          console.error('❌ Job failed:', job.failedReason || 'Unknown error');
          break;
        }
      }
      
    } catch (error) {
      console.error('❌ Error monitoring job:', error.message);
    }
    
    attempts++;
    await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds
  }
  
  if (attempts >= maxAttempts) {
    console.log('⏰ Job monitoring timed out');
  }
}

async function getScrapedEmails() {
  console.log('\n📧 Fetching scraped emails...');
  
  try {
    const response = await fetch(`${API_BASE_URL}/scraped-emails?limit=20`);
    const data = await response.json();
    
    if (data.success) {
      console.log(`📊 Found ${data.emails.length} scraped emails:`);
      
      data.emails.forEach((email, index) => {
        console.log(`${index + 1}. ${email.email} - ${email.name || 'Unknown'} (${email.location || 'Unknown location'})`);
      });
    } else {
      console.error('❌ Failed to fetch emails:', data.error);
    }
    
  } catch (error) {
    console.error('❌ Error fetching emails:', error.message);
  }
}

// Run the examples
async function runExamples() {
  console.log('🎯 Running Integrated Scraping Examples\n');
  
  // Example 1: Location-based scraping (using location as search query)
  await startLocationScraping();
  
  // Wait a bit between examples
  console.log('\n⏳ Waiting 10 seconds before next example...\n');
  await new Promise(resolve => setTimeout(resolve, 10000));
  
  // Example 2: Search-based scraping
  await startSearchScraping();
  
  // Wait a bit then fetch results
  setTimeout(async () => {
    await getScrapedEmails();
  }, 15000);
}

runExamples(); 