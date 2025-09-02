import { db } from '../config/database.js';
import { emails, emailTemplates, emailJobs, scrapingJobs, scrapedEmails } from '../db/schema.js';
import { eq, desc, and, gte, lte } from 'drizzle-orm';

export class EmailModel {
  // Email Templates
  static async createTemplate(templateData) {
    try {
      const [template] = await db.insert(emailTemplates).values(templateData).returning();
      return template;
    } catch (error) {
      console.error('Error creating template:', error);
      throw error;
    }
  }

  static async getAllTemplates() {
    try {
      return await db.select().from(emailTemplates).orderBy(desc(emailTemplates.created_at));
    } catch (error) {
      console.error('Error fetching templates:', error);
      throw error;
    }
  }

  static async getTemplateById(id) {
    try {
      const [template] = await db.select().from(emailTemplates).where(eq(emailTemplates.id, id));
      return template;
    } catch (error) {
      console.error('Error fetching template:', error);
      throw error;
    }
  }

  static async updateTemplate(id, templateData) {
    try {
      const [template] = await db
        .update(emailTemplates)
        .set({ ...templateData, updated_at: new Date() })
        .where(eq(emailTemplates.id, id))
        .returning();
      return template;
    } catch (error) {
      console.error('Error updating template:', error);
      throw error;
    }
  }

  static async deleteTemplate(id) {
    try {
      await db.delete(emailTemplates).where(eq(emailTemplates.id, id));
      return true;
    } catch (error) {
      console.error('Error deleting template:', error);
      throw error;
    }
  }

  // Emails
  static async createEmail(emailData) {
    try {
      const [email] = await db.insert(emails).values(emailData).returning();
      return email;
    } catch (error) {
      console.error('Error creating email record:', error);
      throw error;
    }
  }

  static async updateEmailStatus(id, status, sentAt = null, errorMessage = null) {
    try {
      const updateData = { status };
      if (sentAt) updateData.sent_at = sentAt;
      if (errorMessage) updateData.error_message = errorMessage;

      const [email] = await db
        .update(emails)
        .set(updateData)
        .where(eq(emails.id, id))
        .returning();
      return email;
    } catch (error) {
      console.error('Error updating email status:', error);
      throw error;
    }
  }

  static async getEmailStats(startDate = null, endDate = null) {
    try {
      let query = db.select({
        total: emails.id,
        sent: emails.status,
        failed: emails.status,
      }).from(emails);

      if (startDate && endDate) {
        query = query.where(
          and(
            gte(emails.created_at, startDate),
            lte(emails.created_at, endDate)
          )
        );
      }

      const results = await query;
      
      const stats = {
        total: results.length,
        sent: results.filter(r => r.status === 'sent').length,
        failed: results.filter(r => r.status === 'failed').length,
      };

      return stats;
    } catch (error) {
      console.error('Error fetching email stats:', error);
      throw error;
    }
  }

  // Email Jobs
  static async createEmailJob(jobData) {
    try {
      const [job] = await db.insert(emailJobs).values(jobData).returning();
      return job;
    } catch (error) {
      console.error('Error creating email job:', error);
      throw error;
    }
  }

  static async updateEmailJob(jobId, updateData) {
    try {
      const [job] = await db
        .update(emailJobs)
        .set(updateData)
        .where(eq(emailJobs.jobId, jobId))
        .returning();
      return job;
    } catch (error) {
      console.error('Error updating email job:', error);
      throw error;
    }
  }

  static async getEmailJobByJobId(jobId) {
    try {
      const [job] = await db.select().from(emailJobs).where(eq(emailJobs.jobId, jobId));
      return job;
    } catch (error) {
      console.error('Error fetching email job:', error);
      throw error;
    }
  }

  static async getAllEmailJobs() {
    try {
      return await db.select().from(emailJobs).orderBy(desc(emailJobs.created_at));
    } catch (error) {
      console.error('Error fetching email jobs:', error);
      throw error;
    }
  }

  // Scraping Jobs
  static async createScrapingJob(jobData) {
    try {
      const [job] = await db.insert(scrapingJobs).values(jobData).returning();
      console.log('job', job);
      return job;
    } catch (error) {
      console.error('Error creating scraping job:', error);
      throw error;
    }
  }

  static async updateScrapingJob(jobId, updateData) {
    try {
      const [job] = await db
        .update(scrapingJobs)
        .set(updateData)
        .where(eq(scrapingJobs.jobId, jobId))
        .returning();
      return job;
    } catch (error) {
      console.error('Error updating scraping job:', error);
      throw error;
    }
  }

  static async getScrapingJobByJobId(jobId) {
    try {
      const [job] = await db.select().from(scrapingJobs).where(eq(scrapingJobs.jobId, jobId));
      return job;
    } catch (error) {
      console.error('Error fetching scraping job:', error);
      throw error;
    }
  }

  static async getAllScrapingJobs() {
    try {
      return await db.select().from(scrapingJobs).orderBy(desc(scrapingJobs.created_at));
    } catch (error) {
      console.error('Error fetching scraping jobs:', error);
      throw error;
    }
  }

  // Scraped Emails
  static async createScrapedEmail(emailData) {
    try {
      const [email] = await db.insert(scrapedEmails).values(emailData).returning();
      return email;
    } catch (error) {
      console.error('Error creating scraped email record:', error);
      throw error;
    }
  }

  static async getScrapedEmails(limit = 50) {
    try {
      return await db.select().from(scrapedEmails).orderBy(desc(scrapedEmails.created_at)).limit(limit);
    } catch (error) {
      console.error('Error fetching scraped emails:', error);
      throw error;
    }
  }

  static async getScrapedEmailsByLocation(location, limit = 50) {
    try {
      return await db.select().from(scrapedEmails).where(eq(scrapedEmails.location, location)).orderBy(desc(scrapedEmails.created_at)).limit(limit);
    } catch (error) {
      console.error('Error fetching scraped emails by location:', error);
      throw error;
    }
  }

  static async deleteScrapedEmail(id) {
    try {
      const [deletedEmail] = await db.delete(scrapedEmails).where(eq(scrapedEmails.id, id)).returning();
      return deletedEmail !== undefined;
    } catch (error) {
      console.error('Error deleting scraped email:', error);
      throw error;
    }
  }
} 