import scrapingService from './server/services/scrapingService.js';

async function testLocationScraping() {
  console.log('🚀 Testing Location-Based Scraping via Search Query...\n');
  
  try {
    // Test with a location as search query
    const locationQuery = 'United Kingdom';
    const jobId = 'test-location-job-' + Date.now();
    
    console.log(`📍 Testing scraping for location: "${locationQuery}"`);
    console.log('⚠️  Make sure you are logged into the platform in the browser window that opens.\n');
    
    // Use the enhanced startScrapingJob method with location as search query
    const results = await scrapingService.startScrapingJob(
      jobId,
      locationQuery, // Use location as search query
      50 // maxResults
    );
    
    console.log('\n✅ Scraping completed successfully!');
    console.log(`📧 Found ${results.length} profiles:`);
    
    results.forEach((profile, index) => {
      console.log(`${index + 1}. ${profile.email} - ${profile.name || 'Unknown'} (${profile.location || 'Unknown location'})`);
      if (profile.company) {
        console.log(`   Company: ${profile.company}`);
      }
    });
    
  } catch (error) {
    console.error('❌ Error during scraping:', error.message);
  }
}

// Run the test
testLocationScraping(); 