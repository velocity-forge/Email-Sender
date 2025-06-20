-- Migration: Update scraped_emails table with additional fields
-- Add missing columns for better email data storage

ALTER TABLE "scraped_emails" ADD COLUMN "name" text;
ALTER TABLE "scraped_emails" ADD COLUMN "company" text;
ALTER TABLE "scraped_emails" ADD COLUMN "profile" text;
ALTER TABLE "scraped_emails" ADD COLUMN "scraped_at" timestamp DEFAULT now() NOT NULL; 