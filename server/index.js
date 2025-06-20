import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { createBullBoard } from '@bull-board/api';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter.js';
import { ExpressAdapter } from '@bull-board/express';
import basicAuth from 'express-basic-auth';
import { emailQueue, scrapingQueue } from './config/queues.js';
import { initializeDatabase } from './config/database.js';
import emailService from './services/emailService.js';
import scrapingService from './services/scrapingService.js';
import { EmailModel } from './models/Email.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT;

// Security middleware
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});
app.use('/api/', limiter);

// BullMQ Dashboard
const serverAdapter = new ExpressAdapter();
serverAdapter.setBasePath('/admin/queues');

createBullBoard({
  queues: [
    new BullMQAdapter(emailQueue),
    new BullMQAdapter(scrapingQueue)
  ],
  serverAdapter: serverAdapter,
});

// Basic auth for dashboard
const dashboardAuth = basicAuth({
  users: { 
    [process.env.DASHBOARD_USER]: process.env.DASHBOARD_PASSWORD 
  },
  challenge: true,
  realm: 'BullMQ Dashboard'
});

app.use('/admin/queues', dashboardAuth, serverAdapter.getRouter());

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Email Templates API
app.get('/api/templates', async (req, res) => {
  try {
    const templates = await EmailModel.getAllTemplates();
    res.json(templates);
  } catch (error) {
    console.error('Error fetching templates:', error);
    res.status(500).json({ error: 'Failed to fetch templates' });
  }
});

app.post('/api/templates', async (req, res) => {
  try {
    const { name, subject, body, variables } = req.body;
    const template = await EmailModel.createTemplate({
      name,
      subject,
      body,
      variables: variables || {}
    });
    res.status(201).json(template);
  } catch (error) {
    console.error('Error creating template:', error);
    res.status(500).json({ error: 'Failed to create template' });
  }
});

app.put('/api/templates/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, subject, body, variables } = req.body;
    const template = await EmailModel.updateTemplate(parseInt(id), {
      name,
      subject,
      body,
      variables: variables || {}
    });
    res.json(template);
  } catch (error) {
    console.error('Error updating template:', error);
    res.status(500).json({ error: 'Failed to update template' });
  }
});

app.delete('/api/templates/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await EmailModel.deleteTemplate(parseInt(id));
    res.status(204).send();
  } catch (error) {
    console.error('Error deleting template:', error);
    res.status(500).json({ error: 'Failed to delete template' });
  }
});

// Email Sending API
app.post('/api/send-emails', async (req, res) => {
  try {
    const { templateId, recipients, variables, emailConfigs } = req.body;
    
    if (!templateId || !recipients || !emailConfigs) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Add job to queue
    const job = await emailQueue.add('send-template-emails', {
      templateId,
      recipients,
      variables: variables || {},
      emailConfigs
    }, {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
    });

    res.json({ 
      message: 'Email job queued successfully', 
      jobId: job.id,
      totalRecipients: recipients.length 
    });
  } catch (error) {
    console.error('Error queuing email job:', error);
    res.status(500).json({ error: 'Failed to queue email job' });
  }
});

// Scraping API
app.post('/api/scrape', async (req, res) => {
  try {
    const { searchQuery, maxResults } = req.body;
    
    // Add job to queue
    const job = await scrapingQueue.add('scrape-braintrust', {
      searchQuery: searchQuery || '',
      maxResults: maxResults || 100
    }, {
      attempts: 2,
      backoff: {
        type: 'exponential',
        delay: 5000,
      },
    });

    res.json({ 
      message: 'Scraping job queued successfully', 
      jobId: job.id 
    });
  } catch (error) {
    console.error('Error queuing scraping job:', error);
    res.status(500).json({ error: 'Failed to queue scraping job' });
  }
});

// Scraping API - Frontend compatible endpoints
app.post('/api/scraping/start', async (req, res) => {
  try {
    
    const { searchQuery, locations, maxEmails, page } = req.body;
    
    let finalSearchQuery = '';
    
    // Handle both old format (locations array) and new format (searchQuery)
    if (searchQuery && searchQuery.trim() !== '') {
      finalSearchQuery = searchQuery.trim();
      console.log('Using searchQuery:', finalSearchQuery);
    } else if (locations && Array.isArray(locations) && locations.length > 0) {
      // Convert locations array to search query (use first location for now)
      finalSearchQuery = locations[0].trim();
      console.log(`Converting locations array to search query: "${finalSearchQuery}"`);
    } else {
      console.log('No valid searchQuery or locations found');
      return res.status(400).json({ 
        success: false,
        error: 'Either searchQuery or locations array is required' 
      });
    }

    console.log('Final search query:', finalSearchQuery, 'Page:', page || 1);

    // Add job to queue with page parameter
    const job = await scrapingQueue.add('scrape-braintrust', {
      searchQuery: finalSearchQuery,
      maxEmails: maxEmails || 100,
      page: page || 1
    }, {
      attempts: 2,
      backoff: {
        type: 'exponential',
        delay: 5000,
      },
    });

    // Create a record in the database for the scraping job
    await EmailModel.createScrapingJob({
      jobId: job.id,
      status: 'queued',
      targetUrl: 'https://app.usebraintrust.com/talent', // Hardcoded for now
      searchQuery: finalSearchQuery,
      maxResults: maxEmails || 100,
    });

    res.json({ 
      success: true,
      message: 'Scraping job queued successfully', 
      jobId: job.id 
    });
  } catch (error) {
    console.error('Error queuing scraping job:', error);
    res.status(500).json({ 
      success: false,
      error: 'Failed to queue scraping job' 
    });
  }
});

app.get('/api/scraped-emails', async (req, res) => {
  try {
    const { limit = 50 } = req.query;
    
    // Get scraped emails from database
    const emails = await EmailModel.getScrapedEmails(parseInt(limit));
    
    res.json({ 
      success: true,
      emails: emails 
    });
  } catch (error) {
    console.error('Error fetching scraped emails:', error);
    res.status(500).json({ 
      success: false,
      error: 'Failed to fetch scraped emails' 
    });
  }
});

app.delete('/api/scraped-emails/:id', async (req, res) => {
  try {
    const { id } = req.params;
    console.log('Attempting to delete scraped email with ID:', id);
    
    // Delete scraped email from database
    const deleted = await EmailModel.deleteScrapedEmail(parseInt(id));
    console.log('Delete result:', deleted);
    
    if (!deleted) {
      console.log('Email not found for deletion');
      return res.status(404).json({ 
        success: false,
        error: 'Email not found' 
      });
    }
    
    console.log('Email deleted successfully');
    res.json({ 
      success: true,
      message: 'Email deleted successfully' 
    });
  } catch (error) {
    console.error('Error deleting scraped email:', error);
    res.status(500).json({ 
      success: false,
      error: 'Failed to delete scraped email' 
    });
  }
});

// Job Status API
app.get('/api/jobs/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;
    const { queue } = req.query;

    let job;
    let jobData;

    if (queue === 'email') {
      job = await emailQueue.getJob(jobId);
      jobData = await EmailModel.getEmailJobByJobId(jobId);
    } else if (queue === 'web_scraping') {
      job = await scrapingQueue.getJob(jobId);
      jobData = await EmailModel.getScrapingJobByJobId(jobId);
    } else {
      return res.status(400).json({ success: false, error: 'Invalid queue type' });
    }

    if (!job) {
      // If job is not in BullMQ, check our DB, it might be a completed/failed job record
      if (jobData) {
        return res.json({
          success: true,
          job: {
            id: jobId,
            state: jobData.status,
            progress: 100,
            ...jobData
          }
        })
      }
      return res.status(404).json({ success: false, error: 'Job not found' });
    }
    
    const state = await job.getState();
    const progress = job.progress;
    const failedReason = job.failedReason;
    
    res.json({ 
      success: true,
      job: {
        id: job.id,
        state,
        progress,
        failedReason,
        data: job.data,
        ...jobData,
      }
    });
  } catch (error) {
    console.error(`Error fetching job status:`, error);
    res.status(500).json({ success: false, error: 'Failed to fetch job status' });
  }
});

// Stats API
app.get('/api/stats', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const stats = await emailService.getEmailStats(
      startDate ? new Date(startDate) : null,
      endDate ? new Date(endDate) : null
    );
    res.json(stats);
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Unhandled error:', error);
  res.status(500).json({ error: 'Internal server error' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Initialize database and start server
async function startServer() {
  try {
    // Initialize database
    const dbInitialized = await initializeDatabase();
    if (!dbInitialized) {
      console.error('Failed to initialize database');
      process.exit(1);
    }

    // Start server
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
      console.log(`BullMQ Dashboard available at http://localhost:${PORT}/admin/queues`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer(); 