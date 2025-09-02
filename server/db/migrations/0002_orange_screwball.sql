ALTER TABLE "scraped_emails" DROP COLUMN IF EXISTS "company";
ALTER TABLE "scraped_emails" DROP COLUMN IF EXISTS "profile";
ALTER TABLE "scraped_emails" DROP COLUMN IF EXISTS "source";
ALTER TABLE "scraped_emails" DROP COLUMN IF EXISTS "github_url";
ALTER TABLE "scraped_emails" DROP COLUMN IF EXISTS "repo_url";
ALTER TABLE "scraped_emails" DROP COLUMN IF EXISTS "commit_url";
ALTER TABLE "scraped_emails" DROP COLUMN IF EXISTS "metadata";