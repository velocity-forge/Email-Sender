import { Worker } from 'bullmq';
import { emailQueue, scrapingQueue } from './config/queues.js';
import { initializeDatabase } from './config/database.js';
import emailService from './services/emailService.js';
import scrapingService from './services/scrapingService.js';
import { EmailModel } from './models/Email.js';
import dotenv from 'dotenv';

dotenv.config();

// Initialize database
async function initializeWorker() {
  try {
    const dbInitialized = await initializeDatabase();
    if (!dbInitialized) {
      console.error('Failed to initialize database for worker');
      process.exit(1);
    }
    console.log('Worker database initialized');
  } catch (error) {
    console.error('Error initializing worker database:', error);
    process.exit(1);
  }
}

// Email sending worker
const emailWorker = new Worker(emailQueue.name, async (job) => {
  console.log(`Processing email job ${job.id}`);
  
  try {
    const { templateId, recipients, variables, emailConfigs } = job.data;
    
    // Update job status to running
    await emailService.updateEmailJob(job.id, {
      status: 'running',
      startedAt: new Date()
    });

    // Send template emails
    const result = await emailService.sendTemplateEmail(
      templateId,
      recipients,
      variables,
      emailConfigs
    );

    console.log(`Email job ${job.id} completed: ${result.sent} sent, ${result.failed} failed`);
    return result;

  } catch (error) {
    console.error(`Email job ${job.id} failed:`, error);
    
    // Update job status to failed
    await emailService.updateEmailJob(job.id, {
      status: 'failed',
      errorMessage: error.message,
      completedAt: new Date()
    });
    
    throw error;
  }
}, {
  connection: {
    host: process.env.REDIS_HOST || 'localhost',
    port: process.env.REDIS_PORT || 6379,
    password: process.env.REDIS_PASSWORD,
  },
  concurrency: 1, // Process one email job at a time
});

// Scraping worker
const scrapingWorker = new Worker(scrapingQueue.name, async (job) => {
  console.log(`Processing scraping job ${job.id}`);
  
  try {
    const { searchQuery, maxEmails, page } = job.data;
    
    // Start scraping job with page parameter
    const results = await scrapingService.startScrapingJob(
      job.id,
      searchQuery,
      maxEmails,
      page || 1
    );

    console.log(`Scraping job ${job.id} completed: ${results.length} profiles found`);
    // Update job record with results
    await EmailModel.updateScrapingJob(job.id, {
      status: 'completed',
      results,
      completedAt: new Date()
    });
    return results;

  } catch (error) {
    console.error(`Error in scraping job:`, error);
    // Update job status to failed
    await EmailModel.updateScrapingJob(job.id, {
      status: 'failed',
      errorMessage: error.message,
      completedAt: new Date()
    });
    
    console.error(`Scraping job ${job.id} failed:`, error.message);
    throw error;
  }
}, {
  connection: {
    host: process.env.REDIS_HOST || 'localhost',
    port: process.env.REDIS_PORT || 6379,
    password: process.env.REDIS_PASSWORD,
  },
  concurrency: 1, // Process one scraping job at a time
});

// Worker event handlers
emailWorker.on('completed', (job, result) => {
  console.log(`Email job ${job.id} completed successfully`);
});

emailWorker.on('failed', (job, err) => {
  console.error(`Email job ${job.id} failed:`, err.message);
});

scrapingWorker.on('completed', (job, result) => {
  console.log(`Scraping job ${job.id} completed successfully`);
});

scrapingWorker.on('failed', (job, err) => {
  console.error(`Scraping job ${job.id} failed:`, err.message);
});

// Graceful shutdown
async function shutdown() {
  console.log('Shutting down workers...');
  
  try {
    await emailWorker.close();
    await scrapingWorker.close();
    await scrapingService.closeBrowser();
    console.log('Workers shut down successfully');
    process.exit(0);
  } catch (error) {
    console.error('Error shutting down workers:', error);
    process.exit(1);
  }
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

// Start worker
async function startWorker() {
  await initializeWorker();
  
  console.log('Email worker started');
  console.log('Scraping worker started');
  console.log('Workers are ready to process jobs');
}

startWorker().catch(error => {
  console.error('Failed to start worker:', error);
  process.exit(1);
}); 