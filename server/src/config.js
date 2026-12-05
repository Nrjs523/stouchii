import 'dotenv/config';
export const PORT = process.env.PORT || 3000;
export const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
export const DB_FILE = process.env.DB_FILE || 'stouchi.db';
