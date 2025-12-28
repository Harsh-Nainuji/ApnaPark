const express = require('express');
const ParkingLocation = require('../models/ParkingLocation');
const { auth, roleBased } = require('../middleware/auth');

const router = express.Router();

// Add parking (owner)
router.post('/add', auth, roleBased(['owner']), async (req, res) => {
  const { name, address, latitude, longitude, totalSlots, price } = req.body;
  try {
    const parking = new ParkingLocation({
      name, address, latitude, longitude, totalSlots, availableSlots: totalSlots, price, owner: req.user.id
    });
    await parking.save();
    res.json(parking);
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

// List parking (public)
router.get('/', async (req, res) => {
  try {
    const parkings = await ParkingLocation.find().populate('owner', 'name');
    res.json(parkings);
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

module.exports = router;
