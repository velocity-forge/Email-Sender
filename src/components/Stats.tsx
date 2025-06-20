import React from 'react';

interface StatsProps {
  stats: any;
  onRefresh: () => void;
}

const Stats: React.FC<StatsProps> = ({ stats, onRefresh }) => {
  if (!stats) {
    return (
      <div className="text-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
        <p className="mt-4 text-secondary-600">Loading statistics...</p>
      </div>
    );
  }

  const totalEmails = stats.total_emails || 0;
  const sentEmails = stats.sent_emails || 0;
  const pendingEmails = stats.pending_emails || 0;
  const failedEmails = stats.failed_emails || 0;
  const totalConfigs = stats.totalConfigs || 0;
  const sentEmailsCount = stats.sentEmails || 0;

  const successRate = totalEmails > 0 ? ((sentEmails / totalEmails) * 100).toFixed(1) : '0';
  const failureRate = totalEmails > 0 ? ((failedEmails / totalEmails) * 100).toFixed(1) : '0';

  return (
    <div className="space-y-6">
      <div className="card">
        <div className="card-header">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="card-title">Email Statistics</h2>
              <p className="text-secondary-600">Overview of email sending performance</p>
            </div>
            <button
              onClick={onRefresh}
              className="btn-secondary"
            >
              🔄 Refresh
            </button>
          </div>
        </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-gradient-to-br from-green-50 to-green-100 p-6 rounded-xl border border-green-200">
            <div className="flex items-center">
              <div className="p-2 bg-green-500 rounded-lg">
                <span className="text-white text-xl">📧</span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-green-600">Total Emails</p>
                <p className="text-2xl font-bold text-green-900">{totalEmails}</p>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-6 rounded-xl border border-blue-200">
            <div className="flex items-center">
              <div className="p-2 bg-blue-500 rounded-lg">
                <span className="text-white text-xl">✅</span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-blue-600">Sent Successfully</p>
                <p className="text-2xl font-bold text-blue-900">{sentEmails}</p>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-yellow-50 to-yellow-100 p-6 rounded-xl border border-yellow-200">
            <div className="flex items-center">
              <div className="p-2 bg-yellow-500 rounded-lg">
                <span className="text-white text-xl">⏳</span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-yellow-600">Pending</p>
                <p className="text-2xl font-bold text-yellow-900">{pendingEmails}</p>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-red-50 to-red-100 p-6 rounded-xl border border-red-200">
            <div className="flex items-center">
              <div className="p-2 bg-red-500 rounded-lg">
                <span className="text-white text-xl">❌</span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-red-600">Failed</p>
                <p className="text-2xl font-bold text-red-900">{failedEmails}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Success/Failure Rates */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
          <div className="bg-white p-6 rounded-xl border border-secondary-200">
            <h3 className="text-lg font-semibold text-secondary-900 mb-4">Success Rate</h3>
            <div className="flex items-center space-x-4">
              <div className="flex-1">
                <div className="flex justify-between text-sm text-secondary-600 mb-1">
                  <span>Success Rate</span>
                  <span>{successRate}%</span>
                </div>
                <div className="w-full bg-secondary-200 rounded-full h-3">
                  <div
                    className="bg-green-500 h-3 rounded-full transition-all duration-500"
                    style={{ width: `${successRate}%` }}
                  ></div>
                </div>
              </div>
              <div className="text-2xl font-bold text-green-600">{successRate}%</div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-xl border border-secondary-200">
            <h3 className="text-lg font-semibold text-secondary-900 mb-4">Failure Rate</h3>
            <div className="flex items-center space-x-4">
              <div className="flex-1">
                <div className="flex justify-between text-sm text-secondary-600 mb-1">
                  <span>Failure Rate</span>
                  <span>{failureRate}%</span>
                </div>
                <div className="w-full bg-secondary-200 rounded-full h-3">
                  <div
                    className="bg-red-500 h-3 rounded-full transition-all duration-500"
                    style={{ width: `${failureRate}%` }}
                  ></div>
                </div>
              </div>
              <div className="text-2xl font-bold text-red-600">{failureRate}%</div>
            </div>
          </div>
        </div>
      </div>

      {/* Email Configuration Stats */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Email Configuration</h3>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-secondary-50 p-4 rounded-lg">
            <h4 className="font-medium text-secondary-900 mb-2">Email Accounts</h4>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-sm text-secondary-600">Total Configurations:</span>
                <span className="text-sm font-medium text-secondary-900">{totalConfigs}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-secondary-600">Total Sent:</span>
                <span className="text-sm font-medium text-secondary-900">{sentEmailsCount}</span>
              </div>
            </div>
          </div>

          <div className="bg-secondary-50 p-4 rounded-lg">
            <h4 className="font-medium text-secondary-900 mb-2">Performance</h4>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-sm text-secondary-600">Average Success Rate:</span>
                <span className="text-sm font-medium text-green-600">{successRate}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-secondary-600">Pending Jobs:</span>
                <span className="text-sm font-medium text-yellow-600">{pendingEmails}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Email Account Details */}
        {stats.availableConfigs && stats.availableConfigs.length > 0 && (
          <div className="mt-6">
            <h4 className="font-medium text-secondary-900 mb-3">Email Account Details</h4>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-secondary-200">
                <thead className="bg-secondary-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                      Email Address
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-secondary-500 uppercase tracking-wider">
                      Daily Limit
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-secondary-200">
                  {stats.availableConfigs.map((config: any, index: number) => (
                    <tr key={index}>
                      <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-secondary-900">
                        {config.user}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-secondary-500">
                        {config.limit} emails/day
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Recent Activity */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Recent Activity</h3>
        </div>
        
        <div className="space-y-4">
          <div className="flex items-center justify-between p-4 bg-secondary-50 rounded-lg">
            <div className="flex items-center space-x-3">
              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
              <div>
                <p className="text-sm font-medium text-secondary-900">Email sending active</p>
                <p className="text-xs text-secondary-500">BullMQ workers processing jobs</p>
              </div>
            </div>
            <span className="text-xs text-secondary-500">Now</span>
          </div>

          <div className="flex items-center justify-between p-4 bg-secondary-50 rounded-lg">
            <div className="flex items-center space-x-3">
              <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
              <div>
                <p className="text-sm font-medium text-secondary-900">Database connected</p>
                <p className="text-xs text-secondary-500">PostgreSQL connection active</p>
              </div>
            </div>
            <span className="text-xs text-secondary-500">Now</span>
          </div>

          <div className="flex items-center justify-between p-4 bg-secondary-50 rounded-lg">
            <div className="flex items-center space-x-3">
              <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
              <div>
                <p className="text-sm font-medium text-secondary-900">Redis connected</p>
                <p className="text-xs text-secondary-500">BullMQ queue system ready</p>
              </div>
            </div>
            <span className="text-xs text-secondary-500">Now</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Stats; 