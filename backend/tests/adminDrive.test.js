import test from 'node:test';
import assert from 'node:assert/strict';
import { pool } from '../config/db.js';
import * as driveService from '../services/admin.drive.service.js';

test('listDrives: "all" status and "all" stage do not add status/stage WHERE clauses', async (t) => {
  const queries = [];
  const originalQuery = pool.query;
  pool.query = async (sql, params) => {
    queries.push({ sql, params });
    if (sql.trim().startsWith('SELECT COUNT(*)')) {
      return { rows: [{ count: '2' }] };
    }
    return {
      rows: [
        { id: 1, title: 'Drive A', status: 'active', frozen: false, current_stage: 'application', company_id: 1, company_name: 'Acme', candidate_count: '3', created_at: '2026-01-01' },
        { id: 2, title: 'Drive B', status: 'active', frozen: true, current_stage: 'screening', company_id: 1, company_name: 'Acme', candidate_count: '0', created_at: '2026-01-02' },
      ],
    };
  };
  t.after(() => { pool.query = originalQuery; });

  const result = await driveService.listDrives({ status: 'all', stage: 'all', page: 1, limit: 500 });
  assert.equal(result.total, 2);
  assert.equal(result.drives.length, 2);
  assert.equal(result.drives[0].status, 'active');
  assert.equal(result.drives[1].status, 'frozen');
  assert.equal(result.drives[1].frozen, true);
  assert.ok(!queries[0].sql.includes('d.status'), 'Should not filter by d.status when status is all');
  assert.ok(!queries[0].sql.includes('d.current_stage'), 'Should not filter by d.current_stage when stage is all');
});

test('listDrives: "frozen" status filters by status=frozen OR frozen=TRUE', async (t) => {
  const queries = [];
  const originalQuery = pool.query;
  pool.query = async (sql, params) => {
    queries.push({ sql, params });
    if (sql.trim().startsWith('SELECT COUNT(*)')) return { rows: [{ count: '1' }] };
    return { rows: [] };
  };
  t.after(() => { pool.query = originalQuery; });

  await driveService.listDrives({ status: 'frozen' });
  assert.ok(queries[0].sql.includes("LOWER(d.status) = 'frozen' OR COALESCE(d.frozen, FALSE) = TRUE"));
});

test('freezeDrive: sets both frozen=TRUE and status="frozen"', async (t) => {
  const executed = [];
  const originalConnect = pool.connect;
  pool.connect = async () => ({
    query: async (sql, params) => {
      executed.push({ sql, params });
      if (sql.includes('SELECT users.id')) return { rows: [{ id: 1 }] };
      if (sql.includes('SELECT frozen, status')) return { rows: [{ frozen: false, status: 'active' }] };
      if (sql.includes('UPDATE recruitment_drives')) return { rows: [{ frozen_at: '2026-01-01T00:00:00Z', status: 'frozen' }] };
      return { rows: [] };
    },
    release: () => {},
  });
  const originalQuery = pool.query;
  pool.query = async (sql) => {
    if (sql.includes('SELECT users.id')) return { rows: [{ id: 1 }] };
    return { rows: [] };
  };
  t.after(() => {
    pool.connect = originalConnect;
    pool.query = originalQuery;
  });

  const res = await driveService.freezeDrive(32, '00000000-0000-0000-0000-000000000001');
  assert.equal(res.status, 'frozen');
  assert.equal(res.frozen, true);
  const updateCall = executed.find((q) => q.sql.includes('UPDATE recruitment_drives'));
  assert.ok(updateCall.sql.includes("SET frozen = TRUE, status = 'frozen'"));
});

test('unfreezeDrive: succeeds when status="frozen" even if frozen boolean was false', async (t) => {
  const executed = [];
  const originalConnect = pool.connect;
  pool.connect = async () => ({
    query: async (sql, params) => {
      executed.push({ sql, params });
      if (sql.includes('SELECT frozen, status')) return { rows: [{ frozen: false, status: 'frozen' }] };
      return { rows: [] };
    },
    release: () => {},
  });
  t.after(() => { pool.connect = originalConnect; });

  const res = await driveService.unfreezeDrive(33);
  assert.equal(res.status, 'active');
  assert.equal(res.frozen, false);
  const updateCall = executed.find((q) => q.sql.includes('UPDATE recruitment_drives'));
  assert.ok(updateCall.sql.includes("SET frozen = FALSE, status = 'active'"));
});
