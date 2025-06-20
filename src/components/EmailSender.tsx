import React, { useState, useEffect } from 'react';

interface Template {
  id: number;
  name: string;
  subject: string;
  content: string;
}

interface EmailSenderProps {
  onEmailSent: () => void;
}

const EmailSender: React.FC<EmailSenderProps> = ({ onEmailSent }) => {
  const [emails, setEmails] = useState<string>('');
  const [subject, setSubject] = useState<string>('');
  const [content, setContent] = useState<string>('');
  const [selectedTemplate, setSelectedTemplate] = useState<number | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<any>(null);

  useEffect(() => {
    fetchTemplates();
  }, []);

  useEffect(() => {
    if (jobId) {
      const interval = setInterval(() => {
        checkJobStatus();
      }, 2000);
      return () => clearInterval(interval);
    }
  }, [jobId]);

  const fetchTemplates = async () => {
    try {
      const response = await fetch('http://localhost:3000/api/templates');
      const data = await response.json();
      if (data.success) {
        setTemplates(data.templates);
      }
    } catch (error) {
      console.error('Error fetching templates:', error);
    }
  };

  const handleTemplateChange = (templateId: number | null) => {
    setSelectedTemplate(templateId);
    if (templateId !== null) {
      const template = templates.find(t => t.id === templateId);
      if (template) {
        setSubject(template.subject);
        setContent(template.content);
      }
    } else {
      setSubject('');
      setContent('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const emailList = emails.split('\n').map(email => email.trim()).filter(email => email);
    
    if (emailList.length === 0) {
      alert('Please enter at least one email address');
      return;
    }

    if (!selectedTemplate && (!subject || !content)) {
      alert('Please enter subject and content or select a template');
      return;
    }

    setLoading(true);
    
    try {
      const response = await fetch('http://localhost:3000/api/emails/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          emails: emailList,
          subject,
          content,
          templateId: selectedTemplate || undefined,
        }),
      });

      const data = await response.json();
      
      if (data.success) {
        setJobId(data.jobId);
        alert('Email sending job queued successfully!');
        onEmailSent();
      } else {
        alert('Error: ' + data.error);
      }
    } catch (error) {
      console.error('Error sending emails:', error);
      alert('Error sending emails. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const checkJobStatus = async () => {
    if (!jobId) return;
    
    try {
      const response = await fetch(`http://localhost:3000/api/jobs/${jobId}?queue=email_sending`);
      const data = await response.json();
      
      if (data.success) {
        setJobStatus(data.job);
        
        if (data.job.state === 'completed' || data.job.state === 'failed') {
          setJobId(null);
        }
      }
    } catch (error) {
      console.error('Error checking job status:', error);
    }
  };

  return (
    <div className="space-y-6">
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Send Emails</h2>
          <p className="text-secondary-600">Send emails to multiple recipients using templates or custom content</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Template Selection */}
          <div>
            <label className="block text-sm font-medium text-secondary-700 mb-2">
              Email Template (Optional)
            </label>
            <select
              value={selectedTemplate || ''}
              onChange={(e) => handleTemplateChange(parseInt(e.target.value) || null)}
              className="input-field"
            >
              <option value="">Select a template...</option>
              {templates.map((template) => (
                <option key={template.id} value={template.id}>
                  {template.name}
                </option>
              ))}
            </select>
          </div>

          {/* Email Addresses */}
          <div>
            <label className="block text-sm font-medium text-secondary-700 mb-2">
              Email Addresses (one per line)
            </label>
            <textarea
              value={emails}
              onChange={(e) => setEmails(e.target.value)}
              placeholder="Enter email addresses, one per line&#10;example@email.com&#10;another@email.com"
              rows={6}
              className="input-field"
              required
            />
            <p className="mt-1 text-sm text-secondary-500">
              {emails.split('\n').filter(email => email.trim()).length} email(s) entered
            </p>
          </div>

          {/* Subject */}
          <div>
            <label className="block text-sm font-medium text-secondary-700 mb-2">
              Subject
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Enter email subject"
              className="input-field"
              required={!selectedTemplate}
            />
          </div>

          {/* Content */}
          <div>
            <label className="block text-sm font-medium text-secondary-700 mb-2">
              Content
            </label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Enter email content"
              rows={8}
              className="input-field"
              required={!selectedTemplate}
            />
          </div>

          {/* Submit Button */}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Sending...' : 'Send Emails'}
            </button>
          </div>
        </form>
      </div>

      {/* Job Status */}
      {jobStatus && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Job Status</h3>
          </div>
          <div className="space-y-4">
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
                  <p>Total: {jobStatus.result.totalEmails}</p>
                  <p>Sent: {jobStatus.result.sentEmails}</p>
                  <p>Failed: {jobStatus.result.failedEmails}</p>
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
          </div>
        </div>
      )}
    </div>
  );
};

export default EmailSender; 