const express = require('express');
const { body, validationResult } = require('express-validator');
const { verifyToken, requireRoles } = require('../middleware/auth');
const VolunteerTask = require('../models/VolunteerTask');

const router = express.Router();

// Admin: list all tasks with volunteer info
router.get('/tasks', verifyToken, async (req, res) => {
  const isAdmin = req.user && req.user.role === 'admin';
  if (isAdmin && req.query.all === '1') {
    const tasks = await VolunteerTask.find({}).sort({ createdAt: -1 }).populate('volunteerId', 'name email').lean();
    return res.json({ tasks: tasks.map(t => ({ ...t, volunteer: t.volunteerId })) });
  }
  // Fallback to volunteer personal tasks (protected below)
  return res.status(403).json({ message: 'Forbidden' });
});

// View assigned tasks
router.get('/my-tasks', verifyToken, requireRoles('volunteer'), async (req, res) => {
  const tasks = await VolunteerTask.find({ volunteerId: req.user.id }).sort({ createdAt: -1 });
  res.json(tasks);
});

// Update task status
router.put('/tasks/:id/status', verifyToken, requireRoles('volunteer'),
  body('status').isIn(['pending', 'completed']),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
    const update = { status: req.body.status };
    if (req.body.status === 'completed') update.completedAt = new Date();
    const updated = await VolunteerTask.findOneAndUpdate({ _id: req.params.id, volunteerId: req.user.id }, update, { new: true });
    if (!updated) return res.status(404).json({ message: 'Task not found' });
    res.json(updated);
  }
);

// Complete task (alias)
router.post('/tasks/:id/complete', verifyToken, requireRoles('volunteer'), async (req, res) => {
  const updated = await VolunteerTask.findOneAndUpdate({ _id: req.params.id, volunteerId: req.user.id }, { status: 'completed', completedAt: new Date() }, { new: true });
  if (!updated) return res.status(404).json({ message: 'Task not found' });
  res.json(updated);
});

module.exports = router;
