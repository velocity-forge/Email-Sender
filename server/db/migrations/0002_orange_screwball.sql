ALTER TABLE "scraped_emails" DROP COLUMN IF EXISTS "company";--> statement-breakpoint
ALTER TABLE "scraped_emails" DROP COLUMN IF EXISTS "profile";--> statement-breakpoint
ALTER TABLE "scraped_emails" DROP COLUMN IF EXISTS "source";--> statement-breakpoint
ALTER TABLE "scraped_emails" DROP COLUMN IF EXISTS "github_url";--> statement-breakpoint
ALTER TABLE "scraped_emails" DROP COLUMN IF EXISTS "repo_url";--> statement-breakpoint
ALTER TABLE "scraped_emails" DROP COLUMN IF EXISTS "commit_url";--> statement-breakpoint
ALTER TABLE "scraped_emails" DROP COLUMN IF EXISTS "metadata";