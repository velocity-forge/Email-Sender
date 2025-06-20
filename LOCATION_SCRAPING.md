# Integrated Scraping Feature

This feature allows you to automatically scrape emails from talent platforms using either location-based filtering or search queries. The system supports two modes:

## 🎯 **Scraping Modes**

### 1. **Location-Based Scraping**
- Click the location button
- Wait for the location popup to appear
- Input the specified location (e.g., "United Kingdom")
- Press Enter to select the location
- Click the Apply button
- Extract emails from the filtered results

### 2. **Search-Based Scraping**
- Use search queries to find specific talent
- Extract emails from search results
- Enhanced with GitHub profile scraping

## 🔧 **How It Works**

The integrated scraping system uses Puppeteer to automate UI interactions and provides a unified interface for both scraping modes:

- **Unified Job Processing**: Single `startScrapingJob` method handles both modes
- **Location Button Detection**: Automatically finds and clicks location filter buttons
- **Popup Handling**: Waits for location selection popups to appear
- **Location Input**: Types locations and selects from suggestions
- **Filter Application**: Clicks Apply buttons to filter results
- **Email Extraction**: Scrapes emails from filtered talent profiles
- **GitHub Enhancement**: Enriches profiles with GitHub information

## 📡 **API Usage**

### Start a Scraping Job (Location-Based)

```javascript
POST /api/scraping/start
Content-Type: application/json

{
  "locations": ["United Kingdom", "Canada", "India"],
  "maxEmails": 100
}
```

### Start a Scraping Job (Search-Based)

```javascript
POST /api/scraping/start
Content-Type: application/json

{
  "searchQuery": "React Developer",
  "maxEmails": 50
}
```

**Response:**
```json
{
  "success": true,
  "message": "Scraping job queued successfully",
  "jobId": "job_123456"
}
```

### Monitor Job Progress

```javascript
GET /api/jobs/{jobId}?queue=web_scraping
```

**Response:**
```json
{
  "success": true,
  "job": {
    "id": "job_123456",
    "state": "completed",
    "progress": 100,
    "results": [...]
  }
}
```

### Get Scraped Emails

```javascript
GET /api/scraped-emails?limit=50
```

**Response:**
```json
{
  "success": true,
  "emails": [
    {
      "id": 1,
      "email": "john.doe@example.com",
      "name": "John Doe",
      "company": "Tech Corp",
      "location": "United Kingdom",
      "source": "web_scraping",
      "createdAt": "2024-01-01T00:00:00Z"
    }
  ]
}
```

## 🔧 **Direct Service Usage**

You can also use the scraping service directly:

```javascript
import scrapingService from './server/services/scrapingService.js';

// Location-based scraping
const locationResults = await scrapingService.startScrapingJob(
  'job-123',
  '', // searchQuery (empty for location-based)
  50, // maxResults
  ['United Kingdom', 'Canada'] // locations
);

// Search-based scraping
const searchResults = await scrapingService.startScrapingJob(
  'job-124',
  'React Developer', // searchQuery
  30 // maxResults
);

console.log(`Found ${locationResults.length} location-based profiles`);
console.log(`Found ${searchResults.length} search-based profiles`);
```

## ⚙️ **Configuration**

### Environment Variables

- `MAX_CONCURRENT_BROWSERS`: Maximum number of concurrent browser instances (default: 3)
- `SCRAPING_DELAY`: Delay between scraping operations in milliseconds (default: 2000)

### Browser Settings

The scraping service uses a persistent browser session stored in `puppeteer_user_data/` to maintain login sessions.

## 🌍 **Supported Locations**

The system can handle various location formats:
- Countries: "United Kingdom", "Canada", "India"
- States: "California", "Texas", "New York"
- Cities: "London", "Toronto", "Mumbai"

## 🛡️ **Error Handling**

The system includes robust error handling:

- **Location Not Found**: If a location can't be found, it logs an error and continues with the next location
- **UI Changes**: Multiple selectors are tried to handle UI variations
- **Network Issues**: Automatic retries with exponential backoff
- **Database Errors**: Individual email save failures don't stop the entire job
- **Mode Validation**: Ensures either locations or searchQuery is provided

## 📋 **Example Usage**

### 1. Start the Server

```bash
npm run dev:full
```

### 2. Test Location-Based Scraping

```bash
node test-location-scraping.js
```

### 3. Test API Integration

```bash
node example-api-usage.js
```

### 4. Monitor Progress

Check the BullMQ dashboard at `http://localhost:3000/admin/queues` to monitor job progress.

## 🔍 **Job Schema**

The system validates job data using this schema:

```javascript
{
  locations: string[], // Optional - for location-based scraping
  searchQuery: string, // Optional - for search-based scraping
  maxEmails: number,   // Optional - limit results
  userId: string       // Optional - user identifier
}
```

**Validation Rules:**
- Either `locations` array or `searchQuery` must be provided
- `locations` must be a non-empty array if provided
- `searchQuery` must be a non-empty string if provided

## 🐛 **Troubleshooting**

### Common Issues

1. **Location Button Not Found**
   - The UI may have changed
   - Check the browser console for alternative selectors
   - Update the selectors in `applyLocationFilter` method

2. **Login Required**
   - Make sure you're logged into the platform
   - The browser session is persistent, so login once and it should work

3. **No Emails Found**
   - Check if the location filter is working correctly
   - Verify that the page structure hasn't changed
   - Check the browser console for any errors

4. **Job Validation Errors**
   - Ensure you're providing either `locations` or `searchQuery`
   - Check that the data types match the expected schema

### Debug Mode

To enable debug logging, set the environment variable:
```bash
DEBUG=true npm run dev:full
```

## 📊 **Database Schema**

The scraped emails are stored in the `scraped_emails` table with the following structure:

```sql
CREATE TABLE scraped_emails (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL,
  name TEXT,
  company TEXT,
  profile TEXT,
  source TEXT NOT NULL,
  location TEXT,
  github_url TEXT,
  scraped_at TIMESTAMP DEFAULT NOW() NOT NULL,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP DEFAULT NOW() NOT NULL
);
```

## 🔒 **Security Considerations**

- The scraping service runs in a controlled environment
- Browser sessions are isolated
- Rate limiting is applied to prevent abuse
- All operations are logged for audit purposes

## ⚡ **Performance Tips**

- Use reasonable `maxEmails` limits to avoid overwhelming the target site
- Consider using multiple smaller jobs instead of one large job
- Monitor the BullMQ dashboard for job performance
- Adjust `SCRAPING_DELAY` based on the target site's response times
- Location-based scraping may be slower than search-based due to UI interactions 