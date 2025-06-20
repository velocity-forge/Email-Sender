import { z } from 'zod';
import emailService from '../services/emailService.js';
import { Email } from '../models/Email.js';

export const emailJobSchema = z.object({
  emails: z.array(z.string().email()),
  subject: z.string(),
  content: z.string(),
  templateId: z.number().optional(),
  userId: z.string().optional(),
});

export const emailJobResponseSchema = z.object({
  totalEmails: z.number(),
  sentEmails: z.number(),
  failedEmails: z.number(),
  results: z.array(z.object({
    email: z.string(),
    success: z.boolean(),
    reason: z.string().optional(),
    error: z.string().optional(),
  })),
});

const REQUEST_TIMEOUT = 300000; 

export const worker = async (job) => {
  await job.updateProgress(1);
  await job.log("Email sending job started");
  
  const data = job.data;
  
  // Validate job data
  try {
    emailJobSchema.parse(data);
  } catch (error) {
    await job.log(`Job data validation failed: ${error.message}`);
    await job.updateProgress(100);
    throw new Error(`Invalid job data: ${error.message}`);
  }
  
  await job.updateProgress(10);
  await job.log("Job data validated");
  
  let results = [];
  
  try {
    await job.updateProgress(20);
    await job.log(`Starting to send ${data.emails.length} emails`);
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
    
    if (data.templateId) {
      // Send template emails
      results = await emailService.sendTemplateEmails(data.emails, data.templateId);
    } else {
      // Send custom emails
      results = await emailService.sendBulkEmails(data.emails, data.subject, data.content);
    }
    
    clearTimeout(timeoutId);
    
  } catch (error) {
    const isTimeout = error.name === 'AbortError';
    const errorMessage = isTimeout 
      ? `Email sending job timed out after ${REQUEST_TIMEOUT / 1000} seconds`
      : `Failed to send emails: ${error.message}`;
    
    await job.log(errorMessage);
    await job.updateProgress(100);
    throw new Error(errorMessage);
  }
  
  await job.updateProgress(80);
  await job.log("Processing results");
  
  // Process results
  const sentEmails = results.filter(r => r.success).length;
  const failedEmails = results.filter(r => !r.success).length;
  
  const responseData = {
    totalEmails: data.emails.length,
    sentEmails,
    failedEmails,
    results,
  };
  
  try {
    await job.updateProgress(90);
    await job.log("Validating response data");
    emailJobResponseSchema.parse(responseData);
  } catch (error) {
    const errorMessage = `Invalid response data: ${error.message}`;
    await job.log(errorMessage);
    await job.updateProgress(100);
    throw new Error(errorMessage);
  }
  
  await job.log(`Email sending completed. Sent: ${sentEmails}, Failed: ${failedEmails}`);
  await job.updateProgress(100);
  
  return responseData;
}; 