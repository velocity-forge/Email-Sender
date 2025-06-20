import React, { useState, useEffect } from 'react';

interface Template {
  id: number;
  name: string;
  subject: string;
  content: string;
  created_at: string;
}

const TemplateManager: React.FC = () => {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    subject: '',
    content: ''
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchTemplates();
  }, []);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await fetch('http://localhost:3000/api/templates', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json();
      
      if (data.success) {
        setFormData({ name: '', subject: '', content: '' });
        setShowForm(false);
        fetchTemplates();
        alert('Template created successfully!');
      } else {
        alert('Error: ' + data.error);
      }
    } catch (error) {
      console.error('Error creating template:', error);
      alert('Error creating template. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="card">
        <div className="card-header">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="card-title">Email Templates</h2>
              <p className="text-secondary-600">Manage your email templates for quick sending</p>
            </div>
            <button
              onClick={() => setShowForm(!showForm)}
              className="btn-primary"
            >
              {showForm ? 'Cancel' : 'Create Template'}
            </button>
          </div>
        </div>

        {showForm && (
          <form onSubmit={handleSubmit} className="space-y-4 border-t border-secondary-200 pt-6">
            <div>
              <label className="block text-sm font-medium text-secondary-700 mb-2">
                Template Name
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Enter template name"
                className="input-field"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-secondary-700 mb-2">
                Subject
              </label>
              <input
                type="text"
                value={formData.subject}
                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                placeholder="Enter email subject"
                className="input-field"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-secondary-700 mb-2">
                Content
              </label>
              <textarea
                value={formData.content}
                onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                placeholder="Enter email content"
                rows={6}
                className="input-field"
                required
              />
            </div>

            <div className="flex justify-end space-x-3">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="btn-primary disabled:opacity-50"
              >
                {loading ? 'Creating...' : 'Create Template'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Templates List */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {templates.map((template) => (
          <div key={template.id} className="card">
            <div className="card-header">
              <h3 className="font-semibold text-secondary-900">{template.name}</h3>
              <p className="text-sm text-secondary-500">
                Created: {new Date(template.created_at).toLocaleDateString()}
              </p>
            </div>
            
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-secondary-600 mb-1">
                  Subject
                </label>
                <p className="text-sm text-secondary-900 bg-secondary-50 p-2 rounded">
                  {template.subject}
                </p>
              </div>
              
              <div>
                <label className="block text-xs font-medium text-secondary-600 mb-1">
                  Content Preview
                </label>
                <p className="text-sm text-secondary-700 bg-secondary-50 p-2 rounded max-h-24 overflow-y-auto">
                  {template.content.substring(0, 150)}
                  {template.content.length > 150 && '...'}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {templates.length === 0 && !showForm && (
        <div className="text-center py-12">
          <div className="text-4xl mb-4">📝</div>
          <h3 className="text-lg font-medium text-secondary-900 mb-2">No templates yet</h3>
          <p className="text-secondary-600 mb-4">Create your first email template to get started</p>
          <button
            onClick={() => setShowForm(true)}
            className="btn-primary"
          >
            Create Template
          </button>
        </div>
      )}
    </div>
  );
};

export default TemplateManager; 