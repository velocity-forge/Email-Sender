import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
import { Email } from '../models/Email.js';

dotenv.config();

class EmailService {
  constructor() {
    this.emailConfigs = this.parseEmailConfigs();
    this.sentEmails = new Set();
    this.loadSentEmails();
  }

  parseEmailConfigs() {
    try {
      const configs = process.env.EMAIL_ACCOUNTS;
      if (!configs) {
        throw new Error('EMAIL_ACCOUNTS not configured');
      }
      return JSON.parse(configs);
    } catch (error) {
      console.error('Error parsing email configs:', error);
      return [];
    }
  }

  async loadSentEmails() {
    try {
      // Load from database instead of file
      const sentEmails = await Email.getPendingEmails();
      sentEmails.forEach(email => {
        this.sentEmails.add(email.to_email);
      });
    } catch (error) {
      console.error('Error loading sent emails:', error);
    }
  }

  async createTransporter(emailConfig) {
    return nodemailer.createTransporter({
      service: 'gmail',
      auth: {
        user: emailConfig.user,
        pass: emailConfig.pass,
      },
    });
  }

  async sendEmail(toEmail, subject, content, fromEmail = null) {
    if (this.sentEmails.has(toEmail)) {
      console.log(`Email already sent to: ${toEmail}`);
      return { success: false, reason: 'already_sent' };
    }

    // Find available email config
    const availableConfig = this.emailConfigs.find(config => {
      // Check if this email account has reached its limit
      return true; // For now, we'll implement rate limiting in the queue
    });

    if (!availableConfig) {
      console.error('No available email configurations');
      return { success: false, reason: 'no_config' };
    }

    try {
      const transporter = await this.createTransporter(availableConfig);
      
      const mailOptions = {
        from: fromEmail || availableConfig.user,
        to: toEmail,
        subject: subject,
        text: content,
        html: content.replace(/\n/g, '<br>'),
      };

      const info = await transporter.sendMail(mailOptions);
      
      // Save to database
      const emailRecord = await Email.saveEmail(
        availableConfig.user,
        toEmail,
        subject,
        content
      );
      
      // Update status to sent
      await Email.updateEmailStatus(emailRecord.id, 'sent');
      
      this.sentEmails.add(toEmail);
      
      console.log(`Email sent successfully to ${toEmail}:`, info.messageId);
      
      return { 
        success: true, 
        messageId: info.messageId,
        emailId: emailRecord.id 
      };
    } catch (error) {
      console.error(`Failed to send email to ${toEmail}:`, error);
      
      // Save failed email to database
      try {
        const emailRecord = await Email.saveEmail(
          availableConfig.user,
          toEmail,
          subject,
          content
        );
        await Email.updateEmailStatus(emailRecord.id, 'failed');
      } catch (dbError) {
        console.error('Error saving failed email to database:', dbError);
      }
      
      return { success: false, reason: 'send_failed', error: error.message };
    }
  }

  async sendBulkEmails(emails, subject, content) {
    const results = [];
    
    for (const email of emails) {
      if (!email || email.trim() === '') continue;
      
      const result = await this.sendEmail(email.trim(), subject, content);
      results.push({ email, ...result });
      
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    return results;
  }

  async sendTemplateEmails(emails, templateId) {
    try {
      const templates = await Email.getTemplates();
      const template = templates.find(t => t.id === parseInt(templateId));
      
      if (!template) {
        throw new Error('Template not found');
      }
      
      return await this.sendBulkEmails(emails, template.subject, template.content);
    } catch (error) {
      console.error('Error sending template emails:', error);
      throw error;
    }
  }

  getEmailStats() {
    return {
      totalConfigs: this.emailConfigs.length,
      sentEmails: this.sentEmails.size,
      availableConfigs: this.emailConfigs.map(config => ({
        user: config.user,
        limit: config.limit
      }))
    };
  }
}

export default new EmailService(); 