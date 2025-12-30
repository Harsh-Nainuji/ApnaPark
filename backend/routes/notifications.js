const express = require('express');
const router = express.Router();
const Notification = require('../models/Notification');
const { auth } = require('../middleware/auth');

// Get all notifications for logged-in user
router.get('/', auth, async (req, res, next) => {
  try {
    const notifications = await Notification.find({ userId: req.user.id }).sort({ createdAt: -1 });
    res.json(notifications);
  } catch (err) {
    console.error(err);
    next(err);
  }
});

// Mark notification as read
router.put('/:id/read', auth, async (req, res, next) => {
  try {
    const notification = await Notification.findById(req.params.id);
    if (!notification) return res.status(404).json({ msg: 'Notification not found' });
    
    // Ensure user owns notification
    if (notification.userId.toString() !== req.user.id) {
      return res.status(401).json({ msg: 'Not authorized' });
    }

    notification.read = true;
    await notification.save();
    res.json(notification);
  } catch (err) {
    console.error(err);
    next(err);
  }
});

// Create a dummy notification (for testing/admin usage)
router.post('/', auth, async (req, res, next) => {
  try {
    const { title, message } = req.body;
    const newNotification = new Notification({
      userId: req.user.id,
      title,
      message
    });
    const saved = await newNotification.save();
    res.json(saved);
  } catch (err) {
    console.error(err);
    next(err);
  }
});

module.exports = router;
