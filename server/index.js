import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { initQueues, queues } from './config/queues.js';
import { Email } from './models/Email.js';
import emailService from './services/emailService.js';
import scrapingService from './services/scrapingService.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});
app.use('/api/', limiter);

// Initialize database and queues
async function initializeApp() {
  try {
    // Create database tables
    await Email.createTable();
    console.log('Database tables created');
    
    // Initialize BullMQ queues
    initQueues();
    console.log('BullMQ queues initialized');
    
  } catch (error) {
    console.error('Error initializing app:', error);
    process.exit(1);
  }
}

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// API Routes

// Email sending endpoints
app.post('/api/emails/send', async (req, res) => {
  try {
    const { emails, subject, content, templateId } = req.body;
    
    if (!emails || !Array.isArray(emails) || emails.length === 0) {
      return res.status(400).json({ error: 'Emails array is required' });
    }
    
    if (!templateId && (!subject || !content)) {
      return res.status(400).json({ error: 'Subject and content are required when not using template' });
    }
    
    // Add job to email sending queue
    const job = await queues.email_sending.add('send-emails', {
      emails,
      subject: subject || '',
      content: content || '',
      templateId,
      userId: req.user?.id
    }, {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
    });
    
    res.json({ 
      success: true, 
      jobId: job.id,
      message: 'Email sending job queued successfully' 
    });
    
  } catch (error) {
    console.error('Error queuing email job:', error);
    res.status(500).json({ error: 'Failed to queue email job' });
  }
});

// Template management endpoints
app.post('/api/templates', async (req, res) => {
  try {
    const { name, subject, content } = req.body;
    
    if (!name || !subject || !content) {
      return res.status(400).json({ error: 'Name, subject, and content are required' });
    }
    
    const template = await Email.saveTemplate(name, subject, content);
    res.json({ success: true, template });
    
  } catch (error) {
    console.error('Error creating template:', error);
    res.status(500).json({ error: 'Failed to create template' });
  }
});

app.get('/api/templates', async (req, res) => {
  try {
    const templates = await Email.getTemplates();
    res.json({ success: true, templates });
    
  } catch (error) {
    console.error('Error getting templates:', error);
    res.status(500).json({ error: 'Failed to get templates' });
  }
});

// Scraping endpoints
app.post('/api/scraping/start', async (req, res) => {
  try {
    const { locations, maxEmails } = req.body;
    
    if (!locations || !Array.isArray(locations) || locations.length === 0) {
      return res.status(400).json({ error: 'Locations array is required' });
    }
    
    // Add job to scraping queue
    const job = await queues.web_scraping.add('scrape-emails', {
      locations,
      maxEmails: maxEmails || parseInt(process.env.MAX_EMAILS_PER_DAY) || 100,
      userId: req.user?.id
    }, {
      attempts: 2,
      backoff: {
        type: 'exponential',
        delay: 5000,
      },
    });
    
    res.json({ 
      success: true, 
      jobId: job.id,
      message: 'Scraping job queued successfully' 
    });
    
  } catch (error) {
    console.error('Error queuing scraping job:', error);
    res.status(500).json({ error: 'Failed to queue scraping job' });
  }
});

// Get scraped emails
app.get('/api/scraped-emails', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 100;
    const emails = await Email.getScrapedEmails(limit);
    res.json({ success: true, emails });
    
  } catch (error) {
    console.error('Error getting scraped emails:', error);
    res.status(500).json({ error: 'Failed to get scraped emails' });
  }
});

// Job status endpoints
app.get('/api/jobs/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;
    const { queue } = req.query;
    
    if (!queue || !queues[queue]) {
      return res.status(400).json({ error: 'Valid queue name is required' });
    }
    
    const job = await queues[queue].getJob(jobId);
    
    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }
    
    const state = await job.getState();
    const progress = await job.progress;
    const logs = await job.getLogs();
    
    res.json({
      success: true,
      job: {
        id: job.id,
        state,
        progress,
        data: job.data,
        logs: logs.logs,
        result: job.returnvalue,
        failedReason: job.failedReason,
        timestamp: job.timestamp,
        processedOn: job.processedOn,
        finishedOn: job.finishedOn,
      }
    });
    
  } catch (error) {
    console.error('Error getting job status:', error);
    res.status(500).json({ error: 'Failed to get job status' });
  }
});

// Statistics endpoints
app.get('/api/stats/emails', async (req, res) => {
  try {
    const stats = await Email.getEmailStats();
    const emailServiceStats = emailService.getEmailStats();
    
    res.json({ 
      success: true, 
      stats: { ...stats, ...emailServiceStats } 
    });
    
  } catch (error) {
    console.error('Error getting email stats:', error);
    res.status(500).json({ error: 'Failed to get email stats' });
  }
});

// Queue status endpoints
app.get('/api/queues/status', async (req, res) => {
  try {
    const queueStatus = {};
    
    for (const [queueName, queue] of Object.entries(queues)) {
      if (queue) {
        const waiting = await queue.getWaiting();
        const active = await queue.getActive();
        const completed = await queue.getCompleted();
        const failed = await queue.getFailed();
        
        queueStatus[queueName] = {
          waiting: waiting.length,
          active: active.length,
          completed: completed.length,
          failed: failed.length,
        };
      }
    }
    
    res.json({ success: true, queues: queueStatus });
    
  } catch (error) {
    console.error('Error getting queue status:', error);
    res.status(500).json({ error: 'Failed to get queue status' });
  }
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Unhandled error:', error);
  res.status(500).json({ error: 'Internal server error' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Start server
async function startServer() {
  await initializeApp();
  
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`Health check: http://localhost:${PORT}/health`);
    console.log(`API base: http://localhost:${PORT}/api`);
  });
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully...');
  
  // Close all queue connections
  for (const queue of Object.values(queues)) {
    if (queue) {
      await queue.close();
    }
  }
  
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully...');
  
  // Close all queue connections
  for (const queue of Object.values(queues)) {
    if (queue) {
      await queue.close();
    }
  }
  
  process.exit(0);
});

startServer().catch(error => {
  console.error('Failed to start server:', error);
  process.exit(1);
}); 