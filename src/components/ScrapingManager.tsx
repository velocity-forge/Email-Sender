import React, { useState, useEffect } from 'react';

interface ScrapedEmail {
  id: number;
  email: string;
  source: string;
  location: string;
  github_url: string;
  created_at: string;
}

const ScrapingManager: React.FC = () => {
  const [locations, setLocations] = useState<string>('');
  const [maxEmails, setMaxEmails] = useState<number>(100);
  const [loading, setLoading] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<any>(null);
  const [scrapedEmails, setScrapedEmails] = useState<ScrapedEmail[]>([]);

  useEffect(() => {
    fetchScrapedEmails();
  }, []);

  const fetchScrapedEmails = async () => {
    try {
      const response = await fetch('http://localhost:3000/api/scraped-emails?limit=50');
      const data = await response.json();
      if (data.success) {
        setScrapedEmails(data.emails);
      }
    } catch (error) {
      console.error('Error fetching scraped emails:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const locationList = locations.split('\n').map(loc => loc.trim()).filter(loc => loc);
    
    if (locationList.length === 0) {
      alert('Please enter at least one location');
      return;
    }

    setLoading(true);
    
    try {
      const response = await fetch('http://localhost:3000/api/scraping/start', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          searchQuery: locationList[0],
          maxEmails,
        }),
      });

      const data = await response.json();
      
      if (data.success) {
        setJobId(data.jobId);
        alert('Scraping job queued successfully!');
      } else {
        alert('Error: ' + data.error);
      }
    } catch (error) {
      console.error('Error starting scraping job:', error);
      alert('Error starting scraping job. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const checkJobStatus = async () => {
    if (!jobId) return;
    
    try {
      const response = await fetch(`http://localhost:3000/api/jobs/${jobId}?queue=web_scraping`);
      const data = await response.json();
      
      if (data.success) {
        setJobStatus(data.job);
        
        if (data.job.state === 'completed' || data.job.state === 'failed') {
          setJobId(null);
          fetchScrapedEmails();
        }
      }
    } catch (error) {
      console.error('Error checking job status:', error);
    }
  };

  const exportEmails = () => {
    const emailList = scrapedEmails.map(email => email.email).join('\n');
    const blob = new Blob([emailList], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'scraped_emails.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Web Scraping</h2>
          <p className="text-secondary-600">Scrape Braintrust talent for email addresses</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-secondary-700 mb-2">
              Locations (one per line)
            </label>
            <textarea
              value={locations}
              onChange={(e) => setLocations(e.target.value)}
              placeholder="Enter locations to scrape&#10;San Francisco, CA&#10;New York, NY&#10;Remote"
              rows={4}
              className="input-field"
              required
            />
            <p className="mt-1 text-sm text-secondary-500">
              {locations.split('\n').filter(loc => loc.trim()).length} location(s) entered
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-secondary-700 mb-2">
              Maximum Emails to Find
            </label>
            <input
              type="number"
              value={maxEmails}
              onChange={(e) => setMaxEmails(parseInt(e.target.value) || 100)}
              min="1"
              max="1000"
              className="input-field"
            />
            <p className="mt-1 text-sm text-secondary-500">
              Maximum number of emails to scrape per day
            </p>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Starting...' : 'Start Scraping'}
            </button>
          </div>
        </form>
      </div>

      {/* Job Status */}
      {jobId && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Scraping Job Status</h3>
          </div>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-secondary-700">Job ID:</span>
              <span className="text-sm text-secondary-600">{jobId}</span>
            </div>

            {jobStatus && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-secondary-700">Status:</span>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                    jobStatus.state === 'completed' ? 'bg-green-100 text-green-800' :
                    jobStatus.state === 'failed' ? 'bg-red-100 text-red-800' :
                    jobStatus.state === 'active' ? 'bg-blue-100 text-blue-800' :
                    'bg-yellow-100 text-yellow-800'
                  }`}>
                    {jobStatus.state}
                  </span>
                </div>
                
                {jobStatus.progress !== undefined && (
                  <div>
                    <div className="flex justify-between text-sm text-secondary-600 mb-1">
                      <span>Progress</span>
                      <span>{jobStatus.progress}%</span>
                    </div>
                    <div className="w-full bg-secondary-200 rounded-full h-2">
                      <div
                        className="bg-primary-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${jobStatus.progress}%` }}
                      ></div>
                    </div>
                  </div>
                )}

                {jobStatus.result && (
                  <div className="bg-secondary-50 p-4 rounded-lg">
                    <h4 className="font-medium text-secondary-900 mb-2">Results:</h4>
                    <div className="text-sm text-secondary-700">
                      <p>Total Emails Found: {jobStatus.result.totalEmails}</p>
                      <p>Locations Scraped: {jobStatus.result.locations.join(', ')}</p>
                    </div>
                  </div>
                )}

                {jobStatus.logs && jobStatus.logs.length > 0 && (
                  <div className="bg-secondary-50 p-4 rounded-lg">
                    <h4 className="font-medium text-secondary-900 mb-2">Logs:</h4>
                    <div className="text-sm text-secondary-700 max-h-32 overflow-y-auto">
                      {jobStatus.logs.map((log: string, index: number) => (
                        <div key={index} className="py-1">{log}</div>
                      ))}
                    </div>
                  </div>
                )}

                {jobStatus.state === 'failed' && jobStatus.failedReason && (
                  <div className="text-red-600 bg-red-50 p-3 rounded-lg">
                    <p className="font-bold">Error:</p>
                    <p className="text-sm">{jobStatus.failedReason}</p>
                  </div>
                )}
              </>
            )}

            <div className="flex justify-end pt-2">
              <button
                onClick={checkJobStatus}
                className="btn-secondary"
              >
                Refresh Status
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Scraped Emails */}
      <div className="card">
        <div className="card-header">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="card-title">Scraped Emails</h3>
              <p className="text-secondary-600">Recently scraped email addresses</p>
            </div>
            <button
              onClick={exportEmails}
              disabled={scrapedEmails.length === 0}
              className="btn-secondary disabled:opacity-50"
            >
              Export Emails
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-secondary-200">
            <thead className="bg-secondary-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                  Email
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                  Source
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                  Location
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                  Date
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-secondary-200">
              {scrapedEmails.map((email) => (
                <tr key={email.id}>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-secondary-900">
                    {email.email}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-500">
                    {email.source}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-500">
                    {email.location || 'N/A'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-500">
                    {new Date(email.created_at).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {scrapedEmails.length === 0 && (
          <div className="text-center py-8">
            <div className="text-4xl mb-4">🕷️</div>
            <h3 className="text-lg font-medium text-secondary-900 mb-2">No scraped emails yet</h3>
            <p className="text-secondary-600">Start a scraping job to collect email addresses</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ScrapingManager; 