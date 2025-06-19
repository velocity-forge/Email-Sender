import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { createBullBoard } from '@bull-board/api';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';
import { ExpressAdapter } from '@bull-board/express';
import basicAuth from 'express-basic-auth';
import { emailQueue, scrapingQueue } from './config/queues.js';
import { initializeDatabase } from './config/database.js';
import emailService from './services/emailService.js';
import scrapingService from './services/scrapingService.js';
import { EmailModel } from './models/Email.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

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
    [process.env.DASHBOARD_USER || 'admin']: process.env.DASHBOARD_PASSWORD || 'admin123' 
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

// Job Status API
app.get('/api/jobs/email', async (req, res) => {
  try {
    const jobs = await EmailModel.getAllEmailJobs();
    res.json(jobs);
  } catch (error) {
    console.error('Error fetching email jobs:', error);
    res.status(500).json({ error: 'Failed to fetch email jobs' });
  }
});

app.get('/api/jobs/scraping', async (req, res) => {
  try {
    const jobs = await EmailModel.getAllScrapingJobs();
    res.json(jobs);
  } catch (error) {
    console.error('Error fetching scraping jobs:', error);
    res.status(500).json({ error: 'Failed to fetch scraping jobs' });
  }
});

app.get('/api/jobs/email/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;
    const job = await EmailModel.getEmailJobByJobId(jobId);
    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }
    res.json(job);
  } catch (error) {
    console.error('Error fetching email job:', error);
    res.status(500).json({ error: 'Failed to fetch email job' });
  }
});

app.get('/api/jobs/scraping/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;
    const job = await EmailModel.getScrapingJobByJobId(jobId);
    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }
    res.json(job);
  } catch (error) {
    console.error('Error fetching scraping job:', error);
    res.status(500).json({ error: 'Failed to fetch scraping job' });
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