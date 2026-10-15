import dns from 'dns';
dns.setDefaultResultOrder('ipv4first');
import { pool } from '../config/db.js';

async function test() {
  const tables = await pool.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name;");
  console.log('PUBLIC TABLES IN DB:', tables.rows.map(r => r.table_name));
  process.exit(0);
}

test();
