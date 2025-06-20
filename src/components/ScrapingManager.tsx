import React, { useState, useEffect } from 'react';
import { format } from 'date-fns';

interface ScrapedEmail {
  id: number;
  email: string;
  name: string;
  location: string;
  skills: string;
  search_location: string;
  page: number;
  profile_url: string;
  scraped_at: string;
  created_at: string;
}

const ScrapingManager: React.FC = () => {
  const [location, setLocation] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [maxEmails, setMaxEmails] = useState<number>(100);
  const [loading, setLoading] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<any>(null);
  const [scrapedEmails, setScrapedEmails] = useState<ScrapedEmail[]>([]);

  // Predefined location options
  const locationOptions = [
    { value: '', label: 'Select a location...' },
    { value: 'united kingdom', label: 'United Kingdom' },
    { value: 'london', label: 'London, GB' },
    { value: 'manchester', label: 'Manchester, GB' },
    { value: 'birmingham', label: 'Birmingham, GB' },
    { value: 'leeds', label: 'Leeds, GB' },
    { value: 'liverpool', label: 'Liverpool, GB' },
    { value: 'sheffield', label: 'Sheffield, GB' },
    { value: 'edinburgh', label: 'Edinburgh, GB' },
    { value: 'glasgow', label: 'Glasgow, GB' },
    { value: 'bristol', label: 'Bristol, GB' },
    { value: 'cardiff', label: 'Cardiff, GB' },
    { value: 'united states', label: 'United States' },
    { value: 'california', label: 'California, USA' },
    { value: 'new york', label: 'New York, USA' },
    { value: 'texas', label: 'Texas, USA' },
    { value: 'florida', label: 'Florida, USA' },
    { value: 'illinois', label: 'Illinois, USA' },
    { value: 'pennsylvania', label: 'Pennsylvania, USA' },
    { value: 'ohio', label: 'Ohio, USA' },
    { value: 'georgia', label: 'Georgia, USA' },
    { value: 'north carolina', label: 'North Carolina, USA' },
    { value: 'michigan', label: 'Michigan, USA' },
    { value: 'canada', label: 'Canada' },
    { value: 'toronto', label: 'Toronto, CA' },
    { value: 'vancouver', label: 'Vancouver, CA' },
    { value: 'montreal', label: 'Montreal, CA' },
    { value: 'calgary', label: 'Calgary, CA' },
    { value: 'edmonton', label: 'Edmonton, CA' },
    { value: 'india', label: 'India' },
    { value: 'mumbai', label: 'Mumbai, IN' },
    { value: 'delhi', label: 'Delhi, IN' },
    { value: 'bangalore', label: 'Bangalore, IN' },
    { value: 'hyderabad', label: 'Hyderabad, IN' },
    { value: 'chennai', label: 'Chennai, IN' },
    { value: 'kolkata', label: 'Kolkata, IN' },
    { value: 'pune', label: 'Pune, IN' },
    { value: 'japan', label: 'Japan' },
    { value: 'tokyo', label: 'Tokyo, JP' },
    { value: 'osaka', label: 'Osaka, JP' },
    { value: 'kyoto', label: 'Kyoto, JP' },
    { value: 'yokohama', label: 'Yokohama, JP' },
    { value: 'nagoya', label: 'Nagoya, JP' },
    { value: 'china', label: 'China' },
    { value: 'beijing', label: 'Beijing, CN' },
    { value: 'shanghai', label: 'Shanghai, CN' },
    { value: 'guangzhou', label: 'Guangzhou, CN' },
    { value: 'shenzhen', label: 'Shenzhen, CN' },
    { value: 'chengdu', label: 'Chengdu, CN' },
    { value: 'remote', label: 'Remote' },
  ];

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
    
    if (!location) {
      alert('Please select a location');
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
          searchQuery: location,
          page: page,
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

  const deleteEmail = async (id: number) => {
    if (!confirm('Are you sure you want to delete this email?')) {
      return;
    }

    console.log('Attempting to delete email with ID:', id);

    try {
      const response = await fetch(`http://localhost:3000/api/scraped-emails/${id}`, {
        method: 'DELETE',
      });

      const data = await response.json();
      console.log('Delete response:', data);
      
      if (data.success) {
        // Remove the email from the local state
        setScrapedEmails(prev => prev.filter(email => email.id !== id));
        alert('Email deleted successfully!');
      } else {
        alert('Error: ' + data.error);
      }
    } catch (error) {
      console.error('Error deleting email:', error);
      alert('Error deleting email. Please try again.');
    }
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
              Location
            </label>
            <select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="input-field"
              required
            >
              {locationOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <p className="mt-1 text-sm text-secondary-500">
              Select the location to scrape for talent
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-secondary-700 mb-2">
              Page Number
            </label>
            <input
              type="number"
              value={page}
              onChange={(e) => setPage(parseInt(e.target.value) || 1)}
              min="1"
              max="100"
              className="input-field"
            />
            <p className="mt-1 text-sm text-secondary-500">
              Page number to start scraping from (will be appended to URL as &page={page})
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
              Maximum number of emails to scrape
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
                  Name
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                  Location
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                  Search Location
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                  Skills
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                  Page
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                  Date
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                  Actions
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
                    {email.name || 'N/A'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-500">
                    {email.location || 'N/A'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-500">
                    {locationOptions.find(option => option.value === email.search_location)?.label || 'N/A'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-500">
                    {email.skills || 'N/A'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-500">
                    {email.page || 'N/A'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-500">
                    {format(new Date(email.created_at), 'MMM d, h:mm a')}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-secondary-500">
                    <div className="flex space-x-2">
                      {email.profile_url && (
                        <button
                          onClick={() => window.open(email.profile_url, '_blank')}
                          className="text-blue-600 hover:text-blue-900"
                          title="View Profile"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                        </button>
                      )}
                      <button
                        onClick={() => deleteEmail(email.id)}
                        className="text-red-600 hover:text-red-900"
                        title="Delete Email"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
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