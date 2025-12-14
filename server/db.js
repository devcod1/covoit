import dotenv from 'dotenv';
import pkg from 'pg';

dotenv.config();
const { Pool } = pkg;

if (!process.env.DATABASE_URL) {
  throw new Error('Missing DATABASE_URL');
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

export async function init() {
  await pool.query(`
    create table if not exists users (
      id uuid primary key,
      email text not null unique,
      username text not null unique,
      password_hash text not null,
      full_name text not null,
      phone text not null,
      birth_date date not null,
      gender text not null,
      address text,
      created_at timestamptz not null default now()
    );
  `);
}

export async function query(text, params) {
  const res = await pool.query(text, params);
  return res;
}
