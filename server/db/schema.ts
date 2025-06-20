import { pgTable, serial, text, timestamp, boolean, integer, jsonb } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Email templates table
export const emailTemplates = pgTable('email_templates', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  subject: text('subject').notNull(),
  body: text('body').notNull(),
  variables: jsonb('variables').$type<Record<string, string>>().default({}),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Emails table for tracking sent emails
export const emails = pgTable('emails', {
  id: serial('id').primaryKey(),
  fromEmail: text('from_email').notNull(),
  toEmail: text('to_email').notNull(),
  subject: text('subject').notNull(),
  body: text('body').notNull(),
  templateId: integer('template_id').references(() => emailTemplates.id),
  status: text('status').notNull().default('pending'), 
  sentAt: timestamp('sent_at'),
  errorMessage: text('error_message'),
  metadata: jsonb('metadata').$type<Record<string, any>>().default({}),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Scraped emails table
export const scrapedEmails = pgTable('scraped_emails', {
  id: serial('id').primaryKey(),
  email: text('email').notNull(),
  name: text('name'),
  company: text('company'),
  profile: text('profile'),
  source: text('source').notNull(),
  location: text('location'),
  githubUrl: text('github_url'),
  scrapedAt: timestamp('scraped_at').defaultNow().notNull(),
  metadata: jsonb('metadata').$type<Record<string, any>>().default({}),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Scraping jobs table
export const scrapingJobs = pgTable('scraping_jobs', {
  id: serial('id').primaryKey(),
  jobId: text('job_id').notNull().unique(), 
  status: text('status').notNull().default('pending'), 
  targetUrl: text('target_url').notNull(),
  searchQuery: text('search_query'),
  maxResults: integer('max_results').default(100),
  results: jsonb('results').$type<Array<{ email: string; name?: string; company?: string; profile?: string }>>().default([]),
  errorMessage: text('error_message'),
  startedAt: timestamp('started_at'),
  completedAt: timestamp('completed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Email sending jobs table
export const emailJobs = pgTable('email_jobs', {
  id: serial('id').primaryKey(),
  jobId: text('job_id').notNull().unique(), 
  status: text('status').notNull().default('pending'), 
  templateId: integer('template_id').references(() => emailTemplates.id),
  recipients: jsonb('recipients').$type<string[]>().notNull(),
  variables: jsonb('variables').$type<Record<string, string>>().default({}),
  totalEmails: integer('total_emails').notNull(),
  sentEmails: integer('sent_emails').default(0),
  failedEmails: integer('failed_emails').default(0),
  errorMessage: text('error_message'),
  startedAt: timestamp('started_at'),
  completedAt: timestamp('completed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Relations
export const emailTemplatesRelations = relations(emailTemplates, ({ many }) => ({
  emails: many(emails),
  emailJobs: many(emailJobs),
}));

export const emailsRelations = relations(emails, ({ one }) => ({
  template: one(emailTemplates, {
    fields: [emails.templateId],
    references: [emailTemplates.id],
  }),
}));

export const emailJobsRelations = relations(emailJobs, ({ one }) => ({
  template: one(emailTemplates, {
    fields: [emailJobs.templateId],
    references: [emailTemplates.id],
  }),
}));

// Types for TypeScript
export type EmailTemplate = typeof emailTemplates.$inferSelect;
export type NewEmailTemplate = typeof emailTemplates.$inferInsert;
export type Email = typeof emails.$inferSelect;
export type NewEmail = typeof emails.$inferInsert;
export type ScrapedEmail = typeof scrapedEmails.$inferSelect;
export type NewScrapedEmail = typeof scrapedEmails.$inferInsert;
export type ScrapingJob = typeof scrapingJobs.$inferSelect;
export type NewScrapingJob = typeof scrapingJobs.$inferInsert;
export type EmailJob = typeof emailJobs.$inferSelect;
export type NewEmailJob = typeof emailJobs.$inferInsert; 