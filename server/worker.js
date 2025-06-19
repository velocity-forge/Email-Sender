import { Worker } from 'bullmq';
import { BullMQOtel } from 'bullmq-otel';
import redis from './config/redis.js';
import { worker as emailWorker } from './workers/emailWorker.js';
import { worker as scrapingWorker } from './workers/scrapingWorker.js';

let emailWorkerInstance = null;
let scrapingWorkerInstance = null;

function createWorker(queueName, workerFunction) {
  const worker = new Worker(queueName, workerFunction, {
    connection: redis,
    telemetry: new BullMQOtel(queueName),
    stalledInterval: 30000,
    lockDuration: 60000,
  });

  worker.on('ready', () => {
    console.info({ worker: queueName }, 'Worker is ready');
  });

  worker.on('error', (err) => {
    console.error({ worker: queueName, error: err }, 'Worker encountered an error');
  });

  worker.on('completed', (job) => {
    console.debug({ worker: queueName, jobId: job.id }, 'Job completed successfully');
  });

  worker.on('failed', (job, err) => {
    console.error({ worker: queueName, jobId: job?.id, error: err }, 'Job processing failed');
  });

  return worker;
}

async function init() {
  try {
    // Create email sending worker
    emailWorkerInstance = createWorker('email_sending', emailWorker);
    console.info('Email sending worker created');

    // Create web scraping worker
    scrapingWorkerInstance = createWorker('web_scraping', scrapingWorker);
    console.info('Web scraping worker created');

    console.log('All workers initialized successfully');
  } catch (error) {
    console.error('Error initializing workers:', error);
    process.exit(1);
  }
}

async function teardown() {
  console.info('Teardown initiated, closing all workers...');
  
  if (emailWorkerInstance) {
    await emailWorkerInstance.close();
  }
  
  if (scrapingWorkerInstance) {
    await scrapingWorkerInstance.close();
  }
  
  console.info('All workers closed gracefully.');
}

// Handle graceful shutdown
process.on('SIGTERM', teardown);
process.on('SIGINT', teardown);

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  teardown().then(() => process.exit(1));
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  teardown().then(() => process.exit(1));
});

init().catch(error => {
  console.error('Failed to initialize workers:', error);
  process.exit(1);
}); 