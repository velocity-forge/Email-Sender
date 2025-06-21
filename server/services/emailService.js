import nodemailer from 'nodemailer';
import { EmailModel } from '../models/Email.js';

class EmailService {
  constructor() {
    this.transporters = new Map();
  }

  createTransporter(emailConfig) {
    const key = `${emailConfig.email}`;
    
    if (this.transporters.has(key)) {
      return this.transporters.get(key);
    }

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: emailConfig.email,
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
        from: `"${emailConfig.name || emailConfig.email}" <${fromEmail}>`,
        to: toEmail,
        subject: subject,
        html: body,
      });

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
      
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    return results;
  }

  async sendTemplateEmails({ template, recipients, variables, emailConfigs }) {
    try {
      const results = [];
      
      for (let i = 0; i < recipients.length; i++) {
        const recipient = recipients[i];
        const emailConfig = emailConfigs[i % emailConfigs.length];
        
        const recipientVariables = variables[recipient] || variables || {};
        
        let subject = template.subject;
        let body = template.content;
        
        const templateVariables = {
          ...recipientVariables,
          my_name: emailConfig.name,
          my_location: emailConfig.location,
          developer_name: recipientVariables.developer_name || 'there'
        };
        
        Object.keys(templateVariables).forEach(key => {
          const regex = new RegExp(`{{\\s*${key}\\s*}}`, 'g');
          subject = subject.replace(regex, templateVariables[key]);
          body = body.replace(regex, templateVariables[key]);
        });

        const emailData = {
          fromEmail: emailConfig.email,
          toEmail: recipient,
          subject,
          body,
          emailConfig
        };

        const result = await this.sendEmail(emailData);
        results.push({
          recipient,
          success: result.success,
          messageId: result.messageId,
          error: result.error
        });

        if (i < recipients.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 1000));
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