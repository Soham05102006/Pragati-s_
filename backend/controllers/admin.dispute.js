import { pool } from '../config/db.js';
import Joi from 'joi';

// @desc    Create/Open a placement dispute
// @route   POST /api/v1/admin/disputes
// @access  Private (Student only)
export const createDispute = async (req, res) => {
  const schema = Joi.object({
    subject: Joi.string().required(),
    description: Joi.string().required(),
    disputeType: Joi.string().default('General'),
    priority: Joi.string().default('medium')
  });

  const { error } = schema.validate(req.body);
  if (error) {
    return res.status(400).json({ success: false, error: error.details[0].message });
  }

  const { subject, description, disputeType, priority } = req.body;

  try {
    const userId = req.user?.id || req.user?.userId || null;
    const result = await pool.query(
      `INSERT INTO disputes (filed_by_id, filed_by_role, dispute_type, description, priority, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, 'open', NOW(), NOW())
       RETURNING *`,
      [typeof userId === 'number' ? userId : null, req.user?.role || 'student', disputeType || subject || 'General', description, priority || 'medium']
    );

    res.status(201).json({
      success: true,
      message: 'Placement dispute raised successfully',
      dispute: result.rows[0]
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// @desc    List disputes
// @route   GET /api/v1/admin/disputes
// @access  Private (Admin or Student)
export const listDisputes = async (req, res) => {
  try {
    let query = `
      SELECT d.*,
             d.dispute_type AS "type",
             COALESCE(u.full_name, 'Student') AS student_name,
             u.email AS student_email,
             json_build_object('name', COALESCE(u.full_name, 'Student'), 'email', u.email) AS "filedBy",
             json_build_object('name', 'Placement Cell') AS "against"
      FROM disputes d
      LEFT JOIN users u ON d.filed_by_id = u.id
    `;
    const values = [];

    if (req.user?.role !== 'admin') {
      const userId = req.user?.id || req.user?.userId;
      values.push(userId);
      query += ` WHERE d.filed_by_id = $1`;
    }

    query += ` ORDER BY d.created_at DESC`;

    const { rows } = await pool.query(query, values);

    res.status(200).json({
      success: true,
      count: rows.length,
      disputes: rows
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// @desc    Get dispute by ID
// @route   GET /api/v1/admin/disputes/:id
// @access  Private (Admin or Student)
export const getDisputeById = async (req, res) => {
  try {
    const { id } = req.params;
    const { rows } = await pool.query(
      `SELECT d.*,
              d.dispute_type AS "type",
              COALESCE(u.full_name, 'Student') AS student_name,
              u.email AS student_email,
              json_build_object('name', COALESCE(u.full_name, 'Student'), 'email', u.email) AS "filedBy",
              json_build_object('name', 'Placement Cell') AS "against"
       FROM disputes d
       LEFT JOIN users u ON d.filed_by_id = u.id
       WHERE d.id = $1`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Dispute record not found' });
    }

    res.status(200).json({
      success: true,
      dispute: rows[0]
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// @desc    Resolve a dispute
// @route   PUT /api/v1/admin/disputes/:id/resolve
// @access  Private (Admin only)
export const resolveDispute = async (req, res) => {
  const schema = Joi.object({
    resolutionNotes: Joi.string().allow('', null),
    resolution: Joi.string().allow('', null)
  });

  const { error } = schema.validate(req.body);
  if (error) {
    return res.status(400).json({ success: false, error: error.details[0].message });
  }

  try {
    const notes = req.body.resolutionNotes || req.body.resolution || 'Resolved by admin';
    const userId = req.user?.id || req.user?.userId;

    const result = await pool.query(
      `UPDATE disputes 
       SET status = 'resolved', 
           resolved_by = $1, 
           resolution = $2, 
           resolved_at = NOW(),
           updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [typeof userId === 'number' ? userId : null, notes, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Dispute record not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Dispute resolved successfully',
      dispute: result.rows[0]
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};
