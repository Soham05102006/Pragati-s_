import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import jwt from 'jsonwebtoken';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

async function main() {
  const secret = process.env.JWT_SECRET;
  console.log('Using JWT_SECRET from backend/.env:', Boolean(secret));
  // College 2 user_id is 5
  const token = jwt.sign({ id: 5, userId: 5, role: 'college', email: 'college@pragati.com' }, secret, { expiresIn: '1h' });

  const headers = {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  };

  const BASE = 'http://localhost:5001/api';

  console.log('Testing Live Backend Endpoints with College 2 Token...');

  const endpoints = [
    ['GET', '/college/dashboard'],
    ['GET', '/departments'],
    ['GET', '/students'],
    ['GET', '/analytics/dashboard?batch=All'],
    ['GET', '/placement-drives'],
    ['GET', '/college/companies'],
    ['GET', '/college/nominations/statistics']
  ];

  for (const [method, ep] of endpoints) {
    try {
      const res = await fetch(`${BASE}${ep}`, { method, headers });
      const json = await res.json();
      console.log(`\n=== ${method} ${ep} (Status: ${res.status}) ===`);
      if (ep === '/college/dashboard') {
        console.log('Overview:', json.data?.overview);
        console.table(json.data?.stats?.map(d => ({ title: d.title, value: d.value, change: d.change, trend: d.trend })));
      } else if (ep === '/departments') {
        console.table(json.data.map(d => ({ id: d.id, name: d.name, totalStudents: d.totalStudents, totalCourses: d.totalCourses })));
      } else if (ep === '/students') {
        const list = json.data?.students || json.data || json;
        console.log(`Total students returned: ${list?.length}`);
        console.table(list.map(s => ({ id: s.id, name: s.name, dept: s.department, status: s.placementStatus })));
      } else if (ep.startsWith('/analytics/dashboard')) {
        console.log('Analytics KPIs:', json.data);
      } else if (ep === '/placement-drives') {
        console.log(`Total drives returned: ${json.data?.length || json.length}`);
      } else if (ep === '/college/companies') {
        console.log(`Total companies returned: ${json.data?.length || json.length}`);
      } else if (ep === '/college/nominations/statistics') {
        console.log('Nomination Statistics:', json.data);
      }
    } catch (err) {
      console.error(`Failed ${ep}:`, err.message);
    }
  }
}

main();
