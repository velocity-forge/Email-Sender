import React from 'react';

const Navbar: React.FC = () => {
  return (
    <nav className="bg-white shadow-sm border-b border-secondary-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-lg">📧</span>
              </div>
              <h1 className="text-xl font-bold text-secondary-900">Email Sender</h1>
            </div>
          </div>
          
          <div className="flex items-center space-x-4">
            <a
              href="http://localhost:4000"
              target="_blank"
              rel="noopener noreferrer"
              className="text-secondary-600 hover:text-primary-600 transition-colors duration-200"
            >
              🎛️ Dashboard
            </a>
            <div className="w-px h-6 bg-secondary-300"></div>
            <span className="text-sm text-secondary-500">
              Powered by BullMQ + Redis
            </span>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar; 