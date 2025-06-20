# Email Sender App

A comprehensive email sending application built with Next.js, Vite, Tailwind CSS, and a robust backend with BullMQ, Redis, and PostgreSQL. The app includes web scraping capabilities for collecting email addresses from Braintrust talent.

## Features

### 🚀 Core Features
- **Bulk Email Sending**: Send emails to multiple recipients simultaneously
- **Email Templates**: Create and manage reusable email templates
- **Web Scraping**: Automatically scrape email addresses from Braintrust talent
- **Job Monitoring**: Real-time monitoring of email sending and scraping jobs
- **Statistics Dashboard**: Comprehensive analytics and performance metrics

### 🔧 Technical Features
- **BullMQ Integration**: Robust job queue management with Redis
- **PostgreSQL Database**: Reliable data storage for emails, templates, and scraped data
- **Puppeteer Scraping**: Advanced web scraping with browser automation
- **Rate Limiting**: Built-in rate limiting to prevent email service abuse
- **Real-time Updates**: Live job status updates and progress tracking

## Architecture

```
├── Frontend (React + Vite + Tailwind CSS)
│   ├── Email Sender - Bulk email sending interface
│   ├── Template Manager - Email template management
│   ├── Scraping Manager - Web scraping interface
│   ├── Job Monitor - Real-time job monitoring
│   └── Statistics - Performance analytics
│
├── Backend (Express.js + BullMQ)
│   ├── Email Service - Nodemailer integration
│   ├── Scraping Service - Puppeteer web scraping
│   ├── Queue Management - BullMQ job processing
│   └── Database Models - PostgreSQL integration
│
└── Infrastructure
    ├── Redis - Job queue storage
    ├── PostgreSQL - Data persistence
    └── BullMQ Dashboard - Job monitoring interface
```

## Prerequisites

Before running this application, make sure you have the following installed:

- **Node.js** (v18 or higher)
- **PostgreSQL** (v12 or higher)
- **Redis** (v6 or higher)
- **npm** or **yarn**

## Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd message-sender
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp env.example .env
   ```
   
   Edit `.env` file with your configuration:
   ```env
   # Server Configuration
   PORT=3000
   NODE_ENV=development

   # Redis Configuration
   REDIS_HOST=localhost
   REDIS_PORT=6379
   REDIS_PASSWORD=
   REDIS_DATABASE_INDEX=0
   REDIS_TLS=false

   # PostgreSQL Configuration
   POSTGRES_HOST=localhost
   POSTGRES_PORT=5432
   POSTGRES_USER=postgres
   POSTGRES_PASSWORD=your_password
   POSTGRES_DB=email_sender

   # Email Configuration
   EMAIL_ACCOUNTS=[
     {
       "user": "your-email@gmail.com",
       "pass": "your-app-password",
       "limit": 23
     }
   ]

   # BullMQ Dashboard
   QUEUES_DASHBOARD_USER=admin
   QUEUES_DASHBOARD_PASSWORD=admin123

   # JWT Secret
   JWT_SECRET=your-super-secret-jwt-key

   # Scraping Configuration
   SCRAPING_DELAY=2000
   MAX_CONCURRENT_BROWSERS=3
   MAX_EMAILS_PER_DAY=100
   ```

4. **Set up PostgreSQL database**
   ```bash
   # Create database
   createdb email_sender
   
   # Or using psql
   psql -U postgres
   CREATE DATABASE email_sender;
   ```

5. **Start Redis server**
   ```bash
   # On macOS with Homebrew
   brew services start redis
   
   # On Ubuntu/Debian
   sudo systemctl start redis-server
   
   # On Windows
   redis-server
   ```

## Running the Application

### Development Mode

Run all services simultaneously:
```bash
npm run dev:full
```

Or run services individually:

1. **Start the frontend (Vite dev server)**
   ```bash
   npm run dev
   ```

2. **Start the backend API server**
   ```bash
   npm run server
   ```

3. **Start the BullMQ worker**
   ```bash
   npm run worker
   ```

4. **Start the BullMQ dashboard**
   ```bash
   npm run dashboard
   ```

### Production Mode

1. **Build the frontend**
   ```bash
   npm run build
   ```

2. **Start production servers**
   ```bash
   npm run server
   npm run worker
   npm run dashboard
   ```

## Access Points

- **Frontend Application**: http://localhost:5173
- **Backend API**: http://localhost:3000
- **BullMQ Dashboard**: http://localhost:4000 (admin/admin123)
- **Health Check**: http://localhost:3000/health

## API Endpoints

### Email Management
- `POST /api/emails/send` - Send bulk emails
- `GET /api/templates` - Get email templates
- `POST /api/templates` - Create email template

### Web Scraping
- `POST /api/scraping/start` - Start scraping job
- `GET /api/scraped-emails` - Get scraped emails

### Job Management
- `GET /api/jobs/:jobId` - Get job status
- `GET /api/queues/status` - Get queue status

### Statistics
- `GET /api/stats/emails` - Get email statistics

## Usage Guide

### 1. Email Sending

1. Navigate to the "Send Emails" tab
2. Choose an email template or enter custom subject/content
3. Enter email addresses (one per line)
4. Click "Send Emails" to queue the job
5. Monitor progress in the job status section

### 2. Template Management

1. Go to the "Templates" tab
2. Click "Create Template"
3. Enter template name, subject, and content
4. Save the template for future use

### 3. Web Scraping

1. Navigate to the "Web Scraping" tab
2. Enter locations to scrape (one per line)
3. Set maximum emails to find
4. Click "Start Scraping" to begin the process
5. Monitor progress and view results

### 4. Job Monitoring

1. Go to the "Job Monitor" tab
2. View real-time queue status
3. Monitor job progress and logs
4. Access the BullMQ dashboard for detailed monitoring

### 5. Statistics

1. Visit the "Statistics" tab
2. View email sending performance metrics
3. Monitor success/failure rates
4. Check email account configurations

## Web Scraping Details

The application includes advanced web scraping capabilities:

1. **Braintrust Talent Scraping**:
   - Navigates to https://app.usebraintrust.com/talent
   - Filters by location
   - Identifies profiles with GitHub links
   - Extracts email addresses from GitHub repositories

2. **GitHub Email Extraction**:
   - Visits GitHub profiles
   - Navigates to repositories
   - Checks commit history
   - Extracts emails from commit patches

3. **Rate Limiting**:
   - Configurable delays between requests
   - Concurrent browser limits
   - Daily email collection limits

## Configuration

### Email Accounts

Configure multiple Gmail accounts in the `.env` file:

```json
EMAIL_ACCOUNTS=[
  {
    "user": "email1@gmail.com",
    "pass": "app-password-1",
    "limit": 23
  },
  {
    "user": "email2@gmail.com", 
    "pass": "app-password-2",
    "limit": 8
  }
]
```

**Note**: Use Gmail App Passwords, not regular passwords.

### Scraping Configuration

- `SCRAPING_DELAY`: Delay between requests (ms)
- `MAX_CONCURRENT_BROWSERS`: Maximum concurrent browser instances
- `MAX_EMAILS_PER_DAY`: Daily email collection limit

## Troubleshooting

### Common Issues

1. **Redis Connection Error**
   - Ensure Redis server is running
   - Check Redis configuration in `.env`

2. **PostgreSQL Connection Error**
   - Verify database exists and credentials are correct
   - Check PostgreSQL service is running

3. **Email Sending Failures**
   - Verify Gmail App Passwords are correct
   - Check email account limits
   - Ensure 2FA is enabled on Gmail accounts

4. **Scraping Issues**
   - Check internet connection
   - Verify target websites are accessible
   - Adjust scraping delays if needed

### Logs

- **Server logs**: Check console output for API server
- **Worker logs**: Monitor worker process output
- **BullMQ Dashboard**: View detailed job logs at http://localhost:4000

## Security Considerations

- Use environment variables for sensitive data
- Implement proper authentication for production
- Set up HTTPS in production
- Configure firewall rules appropriately
- Monitor and log all activities

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is licensed under the MIT License.

## Support

For support and questions:
- Create an issue in the repository
- Check the troubleshooting section
- Review the BullMQ documentation
