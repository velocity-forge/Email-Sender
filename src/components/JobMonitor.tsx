import React, { useState, useEffect } from 'react';

interface QueueStatus {
  waiting: number;
  active: number;
  completed: number;
  failed: number;
}

interface JobStatus {
  id: string;
  state: string;
  progress: number;
  data: any;
  logs: string[];
  result: any;
  failedReason: string;
  timestamp: number;
  processedOn: number;
  finishedOn: number;
}

const JobMonitor: React.FC = () => {
  const [queueStatus, setQueueStatus] = useState<Record<string, QueueStatus>>({});
  const [selectedQueue, setSelectedQueue] = useState<string>('');
  const [jobs, setJobs] = useState<JobStatus[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchQueueStatus();
    const interval = setInterval(fetchQueueStatus, 5000);
    return () => clearInterval(interval);
  }, []);

  const fetchQueueStatus = async () => {
    try {
      const response = await fetch('http://localhost:3000/api/queues/status');
      const data = await response.json();
      if (data.success) {
        setQueueStatus(data.queues);
      }
    } catch (error) {
      console.error('Error fetching queue status:', error);
    }
  };

  const fetchJobs = async (_queueName: string, _state: string = 'waiting') => {
    setLoading(true);
    try {
      // This would need to be implemented in the backend
      // For now, we'll show a placeholder
      setJobs([]);
    } catch (error) {
      console.error('Error fetching jobs:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStateColor = (state: string) => {
    switch (state) {
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'failed':
        return 'bg-red-100 text-red-800';
      case 'active':
        return 'bg-blue-100 text-blue-800';
      case 'waiting':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-secondary-100 text-secondary-800';
    }
  };

  return (
    <div className="space-y-6">
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Job Monitor</h2>
          <p className="text-secondary-600">Monitor BullMQ job queues and their status</p>
        </div>

        {/* Queue Status Overview */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Object.entries(queueStatus).map(([queueName, status]) => (
            <div key={queueName} className="bg-secondary-50 p-4 rounded-lg">
              <h3 className="font-medium text-secondary-900 mb-3 capitalize">
                {queueName.replace('_', ' ')}
              </h3>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm text-secondary-600">Waiting:</span>
                  <span className="text-sm font-medium text-secondary-900">{status.waiting}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-secondary-600">Active:</span>
                  <span className="text-sm font-medium text-secondary-900">{status.active}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-secondary-600">Completed:</span>
                  <span className="text-sm font-medium text-green-600">{status.completed}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-secondary-600">Failed:</span>
                  <span className="text-sm font-medium text-red-600">{status.failed}</span>
                </div>
              </div>
              <button
                onClick={() => setSelectedQueue(queueName)}
                className="mt-3 w-full btn-secondary text-sm"
              >
                View Jobs
              </button>
            </div>
          ))}
        </div>

        {Object.keys(queueStatus).length === 0 && (
          <div className="text-center py-8">
            <div className="text-4xl mb-4">⚙️</div>
            <h3 className="text-lg font-medium text-secondary-900 mb-2">No queues available</h3>
            <p className="text-secondary-600">Make sure the worker processes are running</p>
          </div>
        )}
      </div>

      {/* Selected Queue Jobs */}
      {selectedQueue && (
        <div className="card">
          <div className="card-header">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="card-title capitalize">
                  {selectedQueue.replace('_', ' ')} Jobs
                </h3>
                <p className="text-secondary-600">
                  {queueStatus[selectedQueue]?.waiting || 0} waiting, 
                  {queueStatus[selectedQueue]?.active || 0} active
                </p>
              </div>
              <button
                onClick={() => setSelectedQueue('')}
                className="btn-secondary"
              >
                Close
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {/* Job State Tabs */}
            <div className="flex space-x-1 bg-secondary-100 p-1 rounded-lg">
              {['waiting', 'active', 'completed', 'failed'].map((state) => (
                <button
                  key={state}
                  onClick={() => fetchJobs(selectedQueue, state)}
                  className={`flex-1 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    state === 'waiting' 
                      ? 'bg-white text-secondary-900 shadow-sm' 
                      : 'text-secondary-600 hover:text-secondary-900'
                  }`}
                >
                  {state.charAt(0).toUpperCase() + state.slice(1)}
                  <span className="ml-1 text-xs">
                    ({queueStatus[selectedQueue]?.[state as keyof QueueStatus] || 0})
                  </span>
                </button>
              ))}
            </div>

            {/* Jobs List */}
            {loading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto"></div>
                <p className="mt-2 text-secondary-600">Loading jobs...</p>
              </div>
            ) : jobs.length > 0 ? (
              <div className="space-y-3">
                {jobs.map((job) => (
                  <div key={job.id} className="border border-secondary-200 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-secondary-900">
                        Job {job.id}
                      </span>
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStateColor(job.state)}`}>
                        {job.state}
                      </span>
                    </div>
                    
                    {job.progress !== undefined && (
                      <div className="mb-2">
                        <div className="flex justify-between text-xs text-secondary-600 mb-1">
                          <span>Progress</span>
                          <span>{job.progress}%</span>
                        </div>
                        <div className="w-full bg-secondary-200 rounded-full h-1">
                          <div
                            className="bg-primary-600 h-1 rounded-full transition-all duration-300"
                            style={{ width: `${job.progress}%` }}
                          ></div>
                        </div>
                      </div>
                    )}

                    {job.failedReason && (
                      <div className="text-sm text-red-600 bg-red-50 p-2 rounded">
                        <strong>Error:</strong> {job.failedReason}
                      </div>
                    )}

                    {job.logs && job.logs.length > 0 && (
                      <details className="mt-2">
                        <summary className="text-sm font-medium text-secondary-700 cursor-pointer">
                          View Logs ({job.logs.length})
                        </summary>
                        <div className="mt-2 text-xs text-secondary-600 bg-secondary-50 p-2 rounded max-h-32 overflow-y-auto">
                          {job.logs.map((log, index) => (
                            <div key={index} className="py-1">{log}</div>
                          ))}
                        </div>
                      </details>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <p className="text-secondary-600">No jobs in this state</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Quick Actions */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Quick Actions</h3>
        </div>
        <div className="flex space-x-4">
          <a
            href="http://localhost:4000"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary"
          >
            🎛️ Open BullMQ Dashboard
          </a>
          <button
            onClick={fetchQueueStatus}
            className="btn-secondary"
          >
            🔄 Refresh Status
          </button>
        </div>
      </div>
    </div>
  );
};

export default JobMonitor; 