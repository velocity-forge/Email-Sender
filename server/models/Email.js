import pool from '../config/database.js';

export class Email {
  static async createTable() {
    const query = `
      CREATE TABLE IF NOT EXISTS emails (
        id SERIAL PRIMARY KEY,
        from_email VARCHAR(255) NOT NULL,
        to_email VARCHAR(255) NOT NULL,
        subject TEXT NOT NULL,
        content TEXT NOT NULL,
        status VARCHAR(50) DEFAULT 'pending',
        sent_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      
      CREATE TABLE IF NOT EXISTS email_templates (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        subject TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      
      CREATE TABLE IF NOT EXISTS scraped_emails (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) NOT NULL,
        source VARCHAR(255) NOT NULL,
        location VARCHAR(255),
        github_url VARCHAR(500),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
      
      CREATE INDEX IF NOT EXISTS idx_emails_status ON emails(status);
      CREATE INDEX IF NOT EXISTS idx_emails_sent_at ON emails(sent_at);
      CREATE INDEX IF NOT EXISTS idx_scraped_emails_source ON scraped_emails(source);
    `;
    
    try {
      await pool.query(query);
      console.log('Email tables created successfully');
    } catch (error) {
      console.error('Error creating email tables:', error);
      throw error;
    }
  }

  static async saveEmail(fromEmail, toEmail, subject, content) {
    const query = `
      INSERT INTO emails (from_email, to_email, subject, content)
      VALUES ($1, $2, $3, $4)
      RETURNING *
    `;
    
    try {
      const result = await pool.query(query, [fromEmail, toEmail, subject, content]);
      return result.rows[0];
    } catch (error) {
      console.error('Error saving email:', error);
      throw error;
    }
  }

  static async updateEmailStatus(id, status) {
    const query = `
      UPDATE emails 
      SET status = $1, sent_at = CASE WHEN $1 = 'sent' THEN CURRENT_TIMESTAMP ELSE sent_at END
      WHERE id = $2
      RETURNING *
    `;
    
    try {
      const result = await pool.query(query, [status, id]);
      return result.rows[0];
    } catch (error) {
      console.error('Error updating email status:', error);
      throw error;
    }
  }

  static async getPendingEmails() {
    const query = `
      SELECT * FROM emails 
      WHERE status = 'pending' 
      ORDER BY created_at ASC
    `;
    
    try {
      const result = await pool.query(query);
      return result.rows;
    } catch (error) {
      console.error('Error getting pending emails:', error);
      throw error;
    }
  }

  static async saveTemplate(name, subject, content) {
    const query = `
      INSERT INTO email_templates (name, subject, content)
      VALUES ($1, $2, $3)
      RETURNING *
    `;
    
    try {
      const result = await pool.query(query, [name, subject, content]);
      return result.rows[0];
    } catch (error) {
      console.error('Error saving template:', error);
      throw error;
    }
  }

  static async getTemplates() {
    const query = `
      SELECT * FROM email_templates 
      ORDER BY created_at DESC
    `;
    
    try {
      const result = await pool.query(query);
      return result.rows;
    } catch (error) {
      console.error('Error getting templates:', error);
      throw error;
    }
  }

  static async saveScrapedEmail(email, source, location = null, githubUrl = null) {
    const query = `
      INSERT INTO scraped_emails (email, source, location, github_url)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (email) DO NOTHING
      RETURNING *
    `;
    
    try {
      const result = await pool.query(query, [email, source, location, githubUrl]);
      return result.rows[0];
    } catch (error) {
      console.error('Error saving scraped email:', error);
      throw error;
    }
  }

  static async getScrapedEmails(limit = 100) {
    const query = `
      SELECT * FROM scraped_emails 
      ORDER BY created_at DESC 
      LIMIT $1
    `;
    
    try {
      const result = await pool.query(query, [limit]);
      return result.rows;
    } catch (error) {
      console.error('Error getting scraped emails:', error);
      throw error;
    }
  }

  static async getEmailStats() {
    const query = `
      SELECT 
        COUNT(*) as total_emails,
        COUNT(CASE WHEN status = 'sent' THEN 1 END) as sent_emails,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_emails,
        COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed_emails
      FROM emails
    `;
    
    try {
      const result = await pool.query(query);
      return result.rows[0];
    } catch (error) {
      console.error('Error getting email stats:', error);
      throw error;
    }
  }
} 