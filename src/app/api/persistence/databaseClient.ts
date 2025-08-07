import { drizzle, NodePgDatabase } from 'drizzle-orm/node-postgres';
import 'dotenv/config';
import { Pool } from 'pg';

export const db: NodePgDatabase<Record<string, never>> & { $client: Pool; } = drizzle({
    connection: {
        connectionString: process.env.DATABASE_URL!,
    }
});
// Export the type of the database instance for type safety
export type DB = typeof db;
