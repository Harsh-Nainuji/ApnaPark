const express = require('express');
const router = express.Router();

// Get system updates/news
router.get('/', (req, res, next) => {
  try {
    // Static response or fetch from DB if we had a model
    res.json([
      { id: 1, title: 'Version 1.1 Live', message: 'New parking features added.', date: new Date() },
      { id: 2, title: 'System Maintenance', message: 'Scheduled maintenance on Sunday.', date: new Date() }
    ]);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
