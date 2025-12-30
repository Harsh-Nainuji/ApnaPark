const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Owner = require('../models/Owner');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Register
router.post('/register', async (req, res) => {
  const { name, email, password, role } = req.body;
  try {
    let user;
    if (role === 'owner') {
      user = new Owner({ name, email, password: await bcrypt.hash(password, 10), role });
    } else {
      user = new User({ name, email, password: await bcrypt.hash(password, 10), role: 'driver' });
    }
    await user.save();
    const token = jwt.sign({ user: { id: user.id, role: user.role } }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ token });
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

// Login
router.post('/login', async (req, res) => {
  const { email, password, role } = req.body;
  try {
    let user;
    if (role === 'owner') {
      user = await Owner.findOne({ email });
    } else {
      user = await User.findOne({ email });
    }
    if (!user) return res.status(400).json({ msg: 'Invalid credentials' });
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ msg: 'Invalid credentials' });
    const token = jwt.sign({ user: { id: user.id, role: user.role } }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ token });
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

// Get user profile
router.get('/me', auth, async (req, res) => {
  try {
    let user;
    if (req.user.role === 'owner') {
      user = await Owner.findById(req.user.id).select('-password');
    } else {
      user = await User.findById(req.user.id).select('-password');
    }
    if (!user) return res.status(404).json({ msg: 'User not found' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

// Update user profile
router.put('/profile', auth, async (req, res) => {
  const { fullName, mobile, license, rc, address, aadhaar } = req.body;
  try {
    let user;
    if (req.user.role === 'owner') {
      user = await Owner.findById(req.user.id);
    } else {
      user = await User.findById(req.user.id);
    }

    if (!user) return res.status(404).json({ msg: 'User not found' });

    if (fullName) user.fullName = fullName;
    if (mobile) user.mobile = mobile;
    if (license) user.license = license;
    if (rc) user.rc = rc;
    if (address) user.address = address;
    if (aadhaar) user.aadhaar = aadhaar;

    await user.save();
    res.json(user);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Server error' });
  }
});

module.exports = router;
