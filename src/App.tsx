import { useState, useEffect } from 'react';
import EmailSender from './components/EmailSender';
import TemplateManager from './components/TemplateManager';
import ScrapingManager from './components/ScrapingManager';
import JobMonitor from './components/JobMonitor';
import Stats from './components/Stats';
import Navbar from './components/Navbar';

function App() {
  const [activeTab, setActiveTab] = useState('email');
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/stats/emails');
      const data = await response.json();
      if (data.success) {
        setStats(data.stats);
      }
    } catch (error) {
      console.error('Error fetching stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const tabs = [
    { id: 'email', name: 'Send Emails', icon: '📧' },
    { id: 'templates', name: 'Templates', icon: '📝' },
    { id: 'scraping', name: 'Web Scraping', icon: '🕷️' },
    { id: 'jobs', name: 'Job Monitor', icon: '⚙️' },
    { id: 'stats', name: 'Statistics', icon: '📊' },
  ];

  const renderContent = () => {
    switch (activeTab) {
      case 'email':
        return <EmailSender onEmailSent={fetchStats} />;
      case 'templates':
        return <TemplateManager />;
      case 'scraping':
        return <ScrapingManager />;
      case 'jobs':
        return <JobMonitor />;
      case 'stats':
        return <Stats stats={stats} onRefresh={fetchStats} />;
      default:
        return <EmailSender onEmailSent={fetchStats} />;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-secondary-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
          <p className="mt-4 text-secondary-600">Loading Email Sender...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-secondary-50">
      <Navbar />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Tab Navigation */}
        <div className="mb-8">
          <nav className="flex space-x-1 bg-white p-1 rounded-xl shadow-sm border border-secondary-200">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                  activeTab === tab.id
                    ? 'bg-primary-100 text-primary-700 shadow-sm'
                    : 'text-secondary-600 hover:text-secondary-900 hover:bg-secondary-50'
                }`}
              >
                <span className="text-lg">{tab.icon}</span>
                <span>{tab.name}</span>
              </button>
            ))}
          </nav>
        </div>

        {/* Main Content */}
        <div className="space-y-6">
          {renderContent()}
        </div>
      </div>
    </div>
  );
}

export default App;
