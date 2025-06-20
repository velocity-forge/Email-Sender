import express from 'express';
import basicAuth from 'express-basic-auth';
import { createBullBoard } from '@bull-board/api';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';
import { ExpressAdapter } from '@bull-board/express';
import { initQueues, queues, queueSpecs } from './config/queues.js';
import dotenv from 'dotenv';

dotenv.config();

let server = null;

function init() {
  const dashboardBasePath = '/';
  
  // Initialize queues
  initQueues();
  
  const queuesAdapters = [];
  
  for (const queueSpec of queueSpecs) {
    if (queues[queueSpec.key]) {
      queuesAdapters.push(
        new BullMQAdapter(queues[queueSpec.key], {
          readOnlyMode: queueSpec.readOnlyMode,
          allowRetries: queueSpec.allowRetries,
          description: queueSpec.description,
        })
      );
    }
  }
  
  const serverAdapter = new ExpressAdapter();
  serverAdapter.setBasePath(dashboardBasePath);
  
  createBullBoard({
    queues: queuesAdapters,
    serverAdapter,
    options: {
      uiConfig: {
        boardTitle: 'Email Sender Dashboard',
        boardLogo: {
          path: `${dashboardBasePath}/img/logo.png`,
          width: '32px',
          height: '32px'
        },
        miscLinks: [
          {
            text: 'API Documentation',
            url: '/api/docs'
          }
        ],
        favIcon: {
          default: `${dashboardBasePath}/favicon.ico`,
          alternative: `${dashboardBasePath}/favicon.ico`
        }
      },
    },
  });
  
  const app = express();
  
  app.get('/health', (req, res) => {
    res.sendStatus(200);
  });
  
  app.use(
    dashboardBasePath,
    basicAuth({
      users: {
        [process.env.QUEUES_DASHBOARD_USER]: process.env.QUEUES_DASHBOARD_PASSWORD 
      },
      challenge: true,
      realm: 'email-sender-dashboard',
    }),
    serverAdapter.getRouter()
  );
  
  const port = process.env.DASHBOARD_PORT ? parseInt(process.env.DASHBOARD_PORT) : 4000;
  
  server = app.listen(port, () => {
    console.log(`BullMQ Dashboard started at http://0.0.0.0:${port}`);
    console.log(`Username: ${process.env.QUEUES_DASHBOARD_USER}`);
    console.log(`Password: ${process.env.QUEUES_DASHBOARD_PASSWORD}`);
  });
}

function teardown() {
  if (server) {
    server.close((err) => {
      if (err) {
        console.error('Error closing dashboard server:', err);
      } else {
        console.log('Dashboard server closed successfully');
      }
    });
  }
  console.log('Dashboard teardown completed');
}

// Handle graceful shutdown
process.on('SIGTERM', teardown);
process.on('SIGINT', teardown);

init(); 