import { z } from 'zod';
import scrapingService from '../services/scrapingService.js';
import { Email } from '../models/Email.js';

export const scrapingJobSchema = z.object({
  locations: z.array(z.string()),
  maxEmails: z.number().optional(),
  userId: z.string().optional(),
});

export const scrapingJobResponseSchema = z.object({
  totalEmails: z.number(),
  scrapedEmails: z.array(z.object({
    email: z.string(),
    source: z.string(),
    location: z.string().optional(),
    githubUrl: z.string().optional(),
  })),
  locations: z.array(z.string()),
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
    await job.log(`Starting to scrape ${data.locations.length} locations`);
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
    
    // Scrape multiple locations
    scrapedEmails = await scrapingService.scrapeMultipleLocations(data.locations);
    
    clearTimeout(timeoutId);
    
  } catch (error) {
    const isTimeout = error.name === 'AbortError';
    const errorMessage = isTimeout 
      ? `Scraping job timed out after ${REQUEST_TIMEOUT / 1000} seconds`
      : `Failed to scrape emails: ${error.message}`;
    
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
  
  const responseData = {
    totalEmails: scrapedEmails.length,
    scrapedEmails,
    locations: data.locations,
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
  
  await job.log(`Scraping completed. Found ${scrapedEmails.length} emails from ${data.locations.length} locations`);
  await job.updateProgress(100);
  
  return responseData;
}; 