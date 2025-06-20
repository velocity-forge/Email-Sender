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
  const [selectedEmailConfig, setSelectedEmailConfig] = useState<string>('');
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(false);
  const [sendingProgress, setSendingProgress] = useState<{ current: number; total: number } | null>(null);

  // Hardcoded email configurations
  const emailConfigs = [
    {
      email: "win930107@gmail.com",
      name: "Rajesh Patel",
      location: "Singapore",
      pass: "nsag kapj faok fzcl",
    },
    {
      email: "founder960107@gmail.com",
      name: "Rajesh Patel",
      location: "Singapore",
      pass: "ojmp wemq yvcr ziay",
    },
  ];

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      const response = await fetch('http://localhost:3000/api/templates');
      const data = await response.json();
      if (data.success) {
        setTemplates(data.templates);
      } else {
        console.error('Error fetching templates:', data.error);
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

    if (!selectedEmailConfig) {
      alert('Please select an email configuration');
      return;
    }

    setLoading(true);
    setSendingProgress({ current: 0, total: emailList.length });
    
    try {
      const selectedConfig = emailConfigs.find(config => config.email === selectedEmailConfig);
      
      const response = await fetch('http://localhost:3000/api/send-emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          templateId: selectedTemplate || undefined,
          recipients: emailList,
          variables: {},
          emailConfigs: selectedConfig ? [selectedConfig] : [],
        }),
      });

      const data = await response.json();
      
      if (data.success) {
        alert(`Email sending job queued successfully! Job ID: ${data.jobId}`);
        onEmailSent();
        
        // Reset form
        setEmails('');
        setSubject('');
        setContent('');
        setSelectedTemplate(null);
        setSelectedEmailConfig('');
      } else {
        alert('Error: ' + data.error);
      }
    } catch (error) {
      console.error('Error sending emails:', error);
      alert('Error sending emails. Please try again.');
    } finally {
      setLoading(false);
      setSendingProgress(null);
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
          {/* Email Configuration Selection */}
          <div>
            <label className="block text-sm font-medium text-secondary-700 mb-2">
              From Email Address
            </label>
            <select
              value={selectedEmailConfig}
              onChange={(e) => setSelectedEmailConfig(e.target.value)}
              className="input-field"
              required
            >
              <option value="">Select email address...</option>
              {emailConfigs.map((config) => (
                <option key={config.email} value={config.email}>
                  {config.email} ({config.name} - {config.location})
                </option>
              ))}
            </select>
            <p className="mt-1 text-sm text-secondary-500">
              Choose which email address to send from
            </p>
          </div>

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

      {/* Sending Progress */}
      {sendingProgress && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Sending Progress</h3>
          </div>
          <div className="space-y-4">
            <div className="flex justify-between text-sm text-secondary-600 mb-1">
              <span>Progress</span>
              <span>{sendingProgress.current} / {sendingProgress.total}</span>
            </div>
            <div className="w-full bg-secondary-200 rounded-full h-2">
              <div
                className="bg-primary-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${(sendingProgress.current / sendingProgress.total) * 100}%` }}
              ></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EmailSender; 