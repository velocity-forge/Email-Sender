import { Queue } from 'bullmq';
import { BullMQOtel } from 'bullmq-otel';
import redis from './redis.js';

const queueSpecs = [
  {
    key: 'email_sending',
    name: 'Email Sending',
    description: 'Send emails to multiple recipients',
    tracerName: 'email-sending',
    readOnlyMode: false,
    allowRetries: true,
  },
  {
    key: 'web_scraping',
    name: 'Web Scraping',
    description: 'Scrape Braintrust talent for email addresses',
    tracerName: 'web-scraping',
    readOnlyMode: false,
    allowRetries: true,
  },
  {
    key: 'github_scraping',
    name: 'GitHub Scraping',
    description: 'Scrape GitHub repositories for email addresses',
    tracerName: 'github-scraping',
    readOnlyMode: false,
    allowRetries: true,
  },
];

export const queues = {
  email_sending: null,
  web_scraping: null,
  github_scraping: null,
};

export function initQueues() {
  try {
    for (const queueSpec of queueSpecs) {
      if (!queues[queueSpec.key]) {
        const queue = new Queue(queueSpec.key, {
          connection: redis,
          telemetry: new BullMQOtel(queueSpec.tracerName),
        });

        queues[queueSpec.key] = queue;

        // Set max listeners
        queue.setMaxListeners(200);

        // Attach event handlers
        queue.on('error', (err) => {
          console.error(`Queue ${queueSpec.key} error:`, err);
        });

        queue.on('waiting', (jobId) => {
          console.debug(`Job ${jobId} waiting in queue ${queueSpec.key}`);
        });

        queue.on('progress', (job, progress) => {
          console.debug(`Job ${job.id} progress in queue ${queueSpec.key}: ${progress}%`);
        });

        queue.on('completed', (job) => {
          console.debug(`Job ${job.id} completed in queue ${queueSpec.key}`);
        });

        queue.on('failed', (job, err) => {
          console.error(`Job ${job?.id} failed in queue ${queueSpec.key}:`, err);
        });

        console.debug(`Queue ${queueSpec.key} created`);
      }
    }
    console.info('All queues initialized');
    return queues;
  } catch (err) {
    console.error('Error initializing queues:', err);
    throw err;
  }
}

export { queueSpecs }; 