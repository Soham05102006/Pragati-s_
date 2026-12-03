import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import 'dotenv/config';
import { pool } from '../config/db.js';
import { sendNotification, searchNotificationUsers, listTemplates, createTemplate, deleteTemplate } from '../services/admin.notification.service.js';
import { getNotifications } from '../services/notification.service.js';

describe('Admin Notification Broadcast -> Role Inboxes', () => {
  const createdUserIds = [];
  const createdAdminNotifIds = [];
  const createdTemplateIds = [];
  const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const createdAuthIds = [];

  before(async () => {
    const roles = ['student', 'mentor', 'college', 'company'];
    for (const role of roles) {
      const email = `notif_${role}_${suffix}@pragati.test`;
      const au = await pool.query(
        `INSERT INTO auth_users (email, password_hash, role) VALUES ($1, 'x', $2) RETURNING id`,
        [email, role]
      );
      createdAuthIds.push(au.rows[0].id);
      const u = await pool.query(
        `INSERT INTO users (auth_user_id, email, role, full_name) VALUES ($1, $2, $3, $4) RETURNING id, role`,
        [au.rows[0].id, email, role, `Notif ${role} ${suffix}`]
      );
      createdUserIds.push(u.rows[0]);
    }
    assert.strictEqual(createdUserIds.length, 4, 'Expected isolated test users for all 4 roles');
  });

  after(async () => {
    if (createdAdminNotifIds.length > 0) {
      await pool.query(`DELETE FROM notification_deliveries WHERE notification_id = ANY($1::int[])`, [createdAdminNotifIds]);
      await pool.query(`DELETE FROM admin_notifications WHERE id = ANY($1::int[])`, [createdAdminNotifIds]);
    }
    await pool.query(`DELETE FROM notifications WHERE title LIKE $1`, [`%${suffix}%`]);
    if (createdTemplateIds.length > 0) {
      await pool.query(`DELETE FROM notification_templates WHERE id = ANY($1::int[])`, [createdTemplateIds]);
    }
    if (createdUserIds.length > 0) {
      const uids = createdUserIds.map((u) => u.id);
      await pool.query(`DELETE FROM notification_deliveries WHERE user_id = ANY($1::int[])`, [uids]);
      await pool.query(`DELETE FROM users WHERE id = ANY($1::int[])`, [uids]);
    }
    if (createdAuthIds.length > 0) {
      await pool.query(`DELETE FROM auth_users WHERE id = ANY($1::int[])`, [createdAuthIds]);
    }
  });

  it('delivers in-app notification to All Users across all roles', async () => {
    const subject = `All Users Broadcast ${suffix}`;
    const result = await sendNotification({
      to: { group: 'all' },
      channel: ['in-app'],
      subject,
      message: 'Hello everyone',
    });

    assert.equal(result.notification.status, 'sent');
    assert.ok(result.notification.recipientCount >= createdUserIds.length);
    createdAdminNotifIds.push(Number(result.notification.id.replace('notif_', '')));

    for (const user of createdUserIds) {
      const inbox = await getNotifications({ userId: user.id, page: 1, limit: 10 });
      const found = inbox.notifications.find((n) => n.title === subject);
      assert.ok(found, `Expected notification in ${user.role} inbox`);
      assert.equal(found.isRead, false);
    }
  });

  it('normalizes plural role groups (colleges, mentors) and delivers to public.notifications', async () => {
    const subject = `College & Mentor Notice ${suffix}`;
    const result = await sendNotification({
      to: { groups: ['colleges', 'mentors'] },
      channel: ['in-app'],
      subject,
      message: 'Role-targeted broadcast',
    });

    assert.equal(result.notification.status, 'sent');
    createdAdminNotifIds.push(Number(result.notification.id.replace('notif_', '')));

    const collegeUser = createdUserIds.find((u) => u.role === 'college');
    const mentorUser = createdUserIds.find((u) => u.role === 'mentor');
    const companyUser = createdUserIds.find((u) => u.role === 'company');

    const collegeInbox = await getNotifications({ userId: collegeUser.id, page: 1, limit: 10 });
    const mentorInbox = await getNotifications({ userId: mentorUser.id, page: 1, limit: 10 });
    const companyInbox = await getNotifications({ userId: companyUser.id, page: 1, limit: 10 });

    assert.ok(collegeInbox.notifications.some((n) => n.title === subject));
    assert.ok(mentorInbox.notifications.some((n) => n.title === subject));
    assert.ok(!companyInbox.notifications.some((n) => n.title === subject));
  });

  it('delivers in-app notification to a Specific User', async () => {
    const companyUser = createdUserIds.find((u) => u.role === 'company');
    const subject = `Specific User Notice ${suffix}`;
    const result = await sendNotification({
      to: { specificUserId: companyUser.id },
      channel: ['in-app'],
      subject,
      message: 'Direct message',
    });

    assert.equal(result.notification.recipientCount, 1);
    createdAdminNotifIds.push(Number(result.notification.id.replace('notif_', '')));

    const inbox = await getNotifications({ userId: companyUser.id, page: 1, limit: 10 });
    assert.ok(inbox.notifications.some((n) => n.title === subject));
  });

  it('searches users filtered by normalized role (mentors -> mentor)', async () => {
    const mentorUser = createdUserIds.find((u) => u.role === 'mentor');
    const rowRes = await pool.query(`SELECT email FROM users WHERE id = $1`, [mentorUser.id]);
    const emailPrefix = rowRes.rows[0].email.split('@')[0].slice(0, 6);

    const results = await searchNotificationUsers({ q: emailPrefix, role: 'mentors' });
    assert.ok(results.length >= 1, 'Expected at least 1 matching mentor');
    assert.ok(results.every((u) => u.role === 'mentor'), 'All results should have role=mentor');
    assert.ok(results.some((u) => u.id === mentorUser.id));
  });

  /* ── Template CRUD tests ─────────────────────────────────────── */

  it('listTemplates returns at least 5 seeded default templates', async () => {
    const templates = await listTemplates();
    assert.ok(templates.length >= 5, `Expected >= 5 seeded templates, got ${templates.length}`);
    const names = templates.map((t) => t.name);
    assert.ok(names.includes('Placement Drive Announcement'), 'Missing: Placement Drive Announcement');
    assert.ok(names.includes('Assessment Reminder'), 'Missing: Assessment Reminder');
    assert.ok(names.includes('Platform Maintenance Notice'), 'Missing: Platform Maintenance Notice');
  });

  it('createTemplate inserts and listTemplates returns the new entry', async () => {
    const payload = {
      name: `Test Template ${suffix}`,
      subject: `Test Subject ${suffix}`,
      body: `Test Body ${suffix}`,
    };
    const created = await createTemplate(payload);
    assert.ok(created.id, 'Expected created template to have an id');
    createdTemplateIds.push(created.id);

    const templates = await listTemplates();
    const found = templates.find((t) => t.id === created.id);
    assert.ok(found, 'Newly created template should appear in listTemplates');
    assert.equal(found.subject, payload.subject);
  });

  it('deleteTemplate removes the template from the list', async () => {
    // Create a throwaway template to delete
    const payload = {
      name: `To Delete ${suffix}`,
      subject: `Delete Subject ${suffix}`,
      body: `Delete Body ${suffix}`,
    };
    const created = await createTemplate(payload);
    assert.ok(created.id);

    const deleted = await deleteTemplate(created.id);
    assert.ok(deleted, 'deleteTemplate should return the deleted id');
    assert.equal(deleted.id, created.id);

    const templates = await listTemplates();
    assert.ok(!templates.some((t) => t.id === created.id), 'Deleted template should not appear in list');
  });

  it('deleteTemplate returns null for non-existent id', async () => {
    const result = await deleteTemplate(999999999);
    assert.equal(result, null);
  });
});
