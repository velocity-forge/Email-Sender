import nodemailer from 'nodemailer';
import { EmailModel } from '../models/Email.js';

class EmailService {
  constructor() {
    this.transporters = new Map();
  }

  createTransporter(emailConfig) {
    const key = `${emailConfig.host}:${emailConfig.port}:${emailConfig.user}`;
    
    if (this.transporters.has(key)) {
      return this.transporters.get(key);
    }

    const transporter = nodemailer.createTransporter({
      host: emailConfig.host,
      port: emailConfig.port,
      secure: emailConfig.secure || false,
      auth: {
        user: emailConfig.user,
        pass: emailConfig.password,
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

  async sendTemplateEmail(templateId, recipients, variables, emailConfigs) {
    try {
      // Get template
      const template = await EmailModel.getTemplateById(templateId);
      if (!template) {
        throw new Error('Template not found');
      }

      // Create email job record
      const jobData = {
        templateId: template.id,
        recipients: recipients,
        variables: variables,
        totalEmails: recipients.length,
        sentEmails: 0,
        failedEmails: 0,
        status: 'pending'
      };

      const emailJob = await EmailModel.createEmailJob(jobData);

      // Process emails
      const emailsData = recipients.map((recipient, index) => {
        const emailConfig = emailConfigs[index % emailConfigs.length];
        
        // Replace variables in subject and body
        let subject = template.subject;
        let body = template.body;
        
        Object.keys(variables).forEach(key => {
          const regex = new RegExp(`{{${key}}}`, 'g');
          subject = subject.replace(regex, variables[key]);
          body = body.replace(regex, variables[key]);
        });

        return {
          fromEmail: emailConfig.user,
          toEmail: recipient,
          subject,
          body,
          emailConfig,
          emailJobId: emailJob.id
        };
      });

      // Send emails
      const results = await this.sendBulkEmails(emailsData);
      
      // Update job status
      const sentCount = results.filter(r => r.success).length;
      const failedCount = results.filter(r => !r.success).length;
      
      await EmailModel.updateEmailJob(emailJob.jobId, {
        status: 'completed',
        sentEmails: sentCount,
        failedEmails: failedCount,
        completedAt: new Date()
      });

      return {
        jobId: emailJob.jobId,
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