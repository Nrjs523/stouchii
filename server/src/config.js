import 'dotenv/config';
export const PORT = process.env.PORT || 3000;
export const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
// Production : libsql://xxx.turso.io + token Turso. Local (sans variables) : fichier SQLite.
export const DB_URL = process.env.TURSO_DATABASE_URL || process.env.DB_FILE || 'file:stouchi.db';
export const DB_AUTH_TOKEN = process.env.TURSO_AUTH_TOKEN || undefined;
