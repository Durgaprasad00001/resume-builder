const express = require('express');
const router = express.Router();
const User = require('../models/User');

// Register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    
    let user = await User.findOne({ email: email.toLowerCase() });
    if (user) return res.status(400).json({ ok: false, error: 'An account with this email already exists.' });

    // In a real app you'd hash the password with bcrypt here
    user = new User({ name, email: email.toLowerCase(), password });
    await user.save();
    
    res.json({ ok: true, user: { id: user._id, name: user.name, email: user.email } });
  } catch (error) {
    res.status(500).json({ ok: false, error: 'Server error during registration.' });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() });
    
    // In a real app you'd compare hashed passwords here
    if (!user || user.password !== password) {
      return res.status(400).json({ ok: false, error: 'Invalid email or password.' });
    }
    
    res.json({ ok: true, user: { id: user._id, name: user.name, email: user.email } });
  } catch (error) {
    res.status(500).json({ ok: false, error: 'Server error during login.' });
  }
});

// Google Auth
router.post('/google', async (req, res) => {
  try {
    const { payload } = req.body;
    const { name, email, sub: googleId, picture } = payload;
    
    let user = await User.findOne({ email: email.toLowerCase() });
    
    if (!user) {
      user = new User({
        name,
        email: email.toLowerCase(),
        password: 'google-auth-' + Date.now(), // Random unused password
        googleId,
        picture
      });
      await user.save();
    } else if (!user.googleId) {
      user.googleId = googleId;
      if (picture) user.picture = picture;
      await user.save();
    }
    
    res.json({ ok: true, user: { id: user._id, name: user.name, email: user.email, picture: user.picture } });
  } catch (error) {
    res.status(500).json({ ok: false, error: 'Server error during Google login.' });
  }
});

module.exports = router;
