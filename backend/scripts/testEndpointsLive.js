import { pool } from '../config/db.js';
import jwt from 'jsonwebtoken';
import http from 'http';

// Let's create a token for user college@pragati.com (college_id = 2)
// First find user in DB
async function run() {
  const userRes = await pool.query("SELECT * FROM users WHERE email = 'college@pragati.com'");
  let user = userRes.rows[0];
  if (!user) {
    const anyUser = await pool.query("SELECT * FROM users LIMIT 1");
    user = anyUser.rows[0];
  }
  console.log('Using user:', user.email, 'id:', user.id, 'role:', user.role);

  const collegeRes = await pool.query("SELECT id FROM colleges LIMIT 1");
  const collegeId = collegeRes.rows[0]?.id || 2;
  console.log('College ID:', collegeId);

  const secret = process.env.JWT_SECRET || 'fallback_secret';
  const token = jwt.sign({
    id: user.id,
    userId: user.id,
    role: 'college',
    collegeId: collegeId,
    email: user.email
  }, secret, { expiresIn: '1h' });

  // Make HTTP requests to the running backend (assuming on port 5000 or whatever)
  // Let's check backend port from .env
  const port = process.env.PORT || 5000;
  console.log(`Testing against http://localhost:${port}`);

  const endpoints = [
    `/api/college/nominations/eligible?driveId=54`,
    `/api/college/nominations?driveId=54`,
    `/api/college/nominations/eligible`,
    `/api/college/nominations`,
    `/api/college/nominations/statistics`,
    `/api/placement-drives/54/eligible`,
    `/api/placement-drives/54/nominations`,
    `/api/placement-drives/2/eligible`,
    `/api/placement-drives/2/nominations`
  ];

  for (const ep of endpoints) {
    await new Promise((resolve) => {
      const req = http.request({
        hostname: 'localhost',
        port: port,
        path: ep,
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      }, (res) => {
        let body = '';
        res.on('data', chunk => body += chunk);
        res.on('end', () => {
          console.log(`Endpoint ${ep} => Status: ${res.statusCode}`);
          if (res.statusCode >= 400) {
            console.log('  Response body:', body.substring(0, 300));
          } else {
            console.log('  Success. Items count:', body.length > 500 ? body.substring(0, 100) + '...' : body);
          }
          resolve();
        });
      });
      req.on('error', (err) => {
        console.log(`Endpoint ${ep} => ERROR: ${err.message}`);
        resolve();
      });
      req.end();
    });
  }

  await pool.end();
}

run();
