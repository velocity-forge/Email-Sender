import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '../db/schema.ts';

// Create the connection
const connectionString = process.env.DATABASE_URL;
const client = postgres(connectionString);
export const db = drizzle(client, { schema });

// Export schema for migrations
export * from '../db/schema.ts';

// Initialize database tables
export async function initializeDatabase() {
  try {
    console.log('Database connection established successfully');
    
    // Test the connection
    const result = await db.select().from(schema.emailTemplates).limit(1);
    console.log('Database query test successful');
    
    return true;
  } catch (error) {
    console.error('Database initialization failed:', error);
    return false;
  }
} 