const express = require('express');
const router = express.Router();
const Resume = require('../models/Resume');

// Get all resumes for user
router.get('/:userId', async (req, res) => {
  try {
    const resumes = await Resume.find({ userId: req.params.userId }).sort({ updatedAt: -1 });
    res.json({ ok: true, resumes });
  } catch (error) {
    res.status(500).json({ ok: false, error: 'Failed to fetch resumes.' });
  }
});

// Create new resume
router.post('/', async (req, res) => {
  try {
    const { userId, title, template, data } = req.body;
    const resume = new Resume({ userId, title, template, data });
    await resume.save();
    res.json({ ok: true, resume });
  } catch (error) {
    res.status(500).json({ ok: false, error: 'Failed to create resume.' });
  }
});

// Update resume
router.put('/:id', async (req, res) => {
  try {
    const { title, template, data } = req.body;
    const resume = await Resume.findByIdAndUpdate(
      req.params.id,
      { title, template, data, updatedAt: Date.now() },
      { new: true }
    );
    res.json({ ok: true, resume });
  } catch (error) {
    res.status(500).json({ ok: false, error: 'Failed to update resume.' });
  }
});

// Delete resume
router.delete('/:id', async (req, res) => {
  try {
    await Resume.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ ok: false, error: 'Failed to delete resume.' });
  }
});

module.exports = router;
