import nodemailer from 'nodemailer';
import { EmailModel } from '../models/Email.js';

class EmailService {
  constructor() {
    this.transporters = new Map();
  }

  createTransporter(emailConfig) {
    const key = `${emailConfig.user}`;
    
    if (this.transporters.has(key)) {
      return this.transporters.get(key);
    }

    const transporter = nodemailer.createTransporter({
      service: 'gmail',
      auth: {
        user: emailConfig.user,
        pass: emailConfig.pass,
      },
    });

    this.transporters.set(key, transporter);
    return transporter;
  }

  async sendEmail(emailData) {
    const { fromEmail, toEmail, subject, body, emailConfig } = emailData;
    
    try {
      // Create email record in database
      const emailRecord = await EmailModel.createEmail({
        fromEmail,
        toEmail,
        subject,
        body,
        status: 'pending'
      });

      // Create transporter
      const transporter = this.createTransporter(emailConfig);

      // Send email
      const info = await transporter.sendMail({
        from: fromEmail,
        to: toEmail,
        subject: subject,
        html: body,
      });

      // Update email status to sent
      await EmailModel.updateEmailStatus(
        emailRecord.id, 
        'sent', 
        new Date(),
        null
      );

      console.log(`Email sent successfully to ${toEmail}:`, info.messageId);
      return { success: true, messageId: info.messageId, emailId: emailRecord.id };

    } catch (error) {
      console.error(`Failed to send email to ${toEmail}:`, error);
      
      // Update email status to failed if we have an email record
      if (emailData.emailId) {
        await EmailModel.updateEmailStatus(
          emailData.emailId, 
          'failed', 
          null,
          error.message
        );
      }

      return { success: false, error: error.message };
    }
  }

  async sendBulkEmails(emailsData) {
    const results = [];
    
    for (const emailData of emailsData) {
      const result = await this.sendEmail(emailData);
      results.push(result);
      
      // Add a small delay between emails to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    return results;
  }

  async sendTemplateEmails({ template, recipients, variables, emailConfigs }) {
    try {
      const results = [];
      
      for (let i = 0; i < recipients.length; i++) {
        const recipient = recipients[i];
        const emailConfig = emailConfigs[i % emailConfigs.length];
        
        // Get variables for this specific recipient
        const recipientVariables = variables[recipient] || variables || {};
        
        // Replace variables in subject and body
        let subject = template.subject;
        let body = template.content;
        
        // Replace template variables with real data
        const templateVariables = {
          ...recipientVariables,
          // Default variables from email config
          my_name: emailConfig.name || 'Unknown',
          my_location: emailConfig.location || 'Unknown',
          // If recipient is a scraped email, use their name as developer_name
          developer_name: recipientVariables.developer_name || 'there'
        };
        
        Object.keys(templateVariables).forEach(key => {
          const regex = new RegExp(`{{${key}}}`, 'g');
          subject = subject.replace(regex, templateVariables[key]);
          body = body.replace(regex, templateVariables[key]);
        });

        // Create email data
        const emailData = {
          fromEmail: emailConfig.email,
          toEmail: recipient,
          subject,
          body,
          emailConfig
        };

        // Send email
        const result = await this.sendEmail(emailData);
        results.push({
          recipient,
          success: result.success,
          messageId: result.messageId,
          error: result.error
        });

        // Add a small delay between emails to avoid rate limiting
        if (i < recipients.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      }

      const sentCount = results.filter(r => r.success).length;
      const failedCount = results.filter(r => !r.success).length;

      return {
        total: recipients.length,
        sent: sentCount,
        failed: failedCount,
        results
      };

    } catch (error) {
      console.error('Error sending template emails:', error);
      throw error;
    }
  }

  async getEmailStats(startDate = null, endDate = null) {
    return await EmailModel.getEmailStats(startDate, endDate);
  }

  async getAllEmailJobs() {
    return await EmailModel.getAllEmailJobs();
  }

  async getEmailJobByJobId(jobId) {
    return await EmailModel.getEmailJobByJobId(jobId);
  }
}

export default new EmailService(); 