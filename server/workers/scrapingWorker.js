import { z } from 'zod';
import scrapingService from '../services/scrapingService.js';
import { EmailModel } from '../models/Email.js';

export const scrapingJobSchema = z.object({
  searchQuery: z.string().optional(),
  maxEmails: z.number().optional(),
  userId: z.string().optional(),
}).refine((data) => {
  // searchQuery must be provided
  return data.searchQuery && data.searchQuery.trim() !== '';
}, {
  message: "searchQuery must be provided"
});

export const scrapingJobResponseSchema = z.object({
  totalEmails: z.number(),
  scrapedEmails: z.array(z.object({
    email: z.string(),
    source: z.string(),
    location: z.string().optional(),
    githubUrl: z.string().optional(),
  })),
  searchQuery: z.string(),
});

const REQUEST_TIMEOUT = 1800000; // 30 minutes

export const worker = async (job) => {
  await job.updateProgress(1);
  await job.log("Web scraping job started");
  
  const data = job.data;
  
  // Validate job data
  try {
    scrapingJobSchema.parse(data);
  } catch (error) {
    await job.log(`Job data validation failed: ${error.message}`);
    await job.updateProgress(100);
    throw new Error(`Invalid job data: ${error.message}`);
  }
  
  await job.updateProgress(10);
  await job.log("Job data validated");
  
  let scrapedEmails = [];
  
  try {
    await job.updateProgress(20);
    await job.log(`Starting scraping with query: "${data.searchQuery}"`);
    
    // Use the enhanced startScrapingJob method that handles both regular search and location-based search
    const enrichedProfiles = await scrapingService.startScrapingJob(
      job.id,
      data.searchQuery,
      data.maxEmails || 100
    );
    
    // Convert profiles to the expected email format
    scrapedEmails = enrichedProfiles.map(profile => ({
      email: profile.email,
      name: profile.name || '',
      company: profile.company || '',
      profile: profile.profile || '',
      location: profile.location || '',
      source: profile.source || 'web_scraping',
      githubUrl: profile.githubUrl || null
    }));
    
  } catch (error) {
    const errorMessage = `Failed to scrape emails: ${error.message}`;
    await job.log(errorMessage);
    await job.updateProgress(100);
    throw new Error(errorMessage);
  }
  
  await job.updateProgress(80);
  await job.log("Processing scraped emails");
  
  // Limit emails if specified
  if (data.maxEmails && scrapedEmails.length > data.maxEmails) {
    scrapedEmails = scrapedEmails.slice(0, data.maxEmails);
  }
  
  // Save scraped emails to database
  try {
    await job.log("Saving scraped emails to database");
    for (const emailData of scrapedEmails) {
      try {
        await EmailModel.createScrapedEmail({
          email: emailData.email,
          name: emailData.name || '',
          company: emailData.company || '',
          profile: emailData.profile || '',
          location: emailData.location || '',
          source: emailData.source || 'web_scraping',
          githubUrl: emailData.githubUrl || null,
          scrapedAt: new Date()
        });
      } catch (dbError) {
        await job.log(`Failed to save email ${emailData.email}: ${dbError.message}`);
        // Continue with other emails
      }
    }
    await job.log(`Successfully saved ${scrapedEmails.length} emails to database`);
  } catch (error) {
    await job.log(`Error saving emails to database: ${error.message}`);
    // Don't fail the job if database save fails
  }
  
  const responseData = {
    totalEmails: scrapedEmails.length,
    scrapedEmails,
    searchQuery: data.searchQuery,
  };
  
  try {
    await job.updateProgress(90);
    await job.log("Validating response data");
    scrapingJobResponseSchema.parse(responseData);
  } catch (error) {
    const errorMessage = `Invalid response data: ${error.message}`;
    await job.log(errorMessage);
    await job.updateProgress(100);
    throw new Error(errorMessage);
  }
  
  await job.log(`Scraping completed. Found ${scrapedEmails.length} emails for query: "${data.searchQuery}"`);
  await job.updateProgress(100);
  
  return responseData;
}; 