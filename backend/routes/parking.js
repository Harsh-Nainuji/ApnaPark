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
    const Booking = require('../models/Booking');
    
    // Get all parkings
    const parkings = await ParkingLocation.find().populate('owner', 'name');
    
    // Calculate available slots for each parking
    const parkingWithSlots = await Promise.all(
      parkings.map(async (parking) => {
        const activeBookings = await Booking.find({ 
          parking: parking._id, 
          status: 'active' 
        });
        const bookedSlots = activeBookings.reduce((sum, b) => sum + (b.slots || 1), 0);
        const availableSlots = parking.totalSlots - bookedSlots;
        
        return {
          ...parking.toObject(),
          availableSlots,
          bookedSlots
        };
      })
    );
    
    res.json(parkingWithSlots);
  } catch (err) {
    console.error('Parking list error:', err);
    res.status(500).json({ msg: 'Server error' });
  }
});

module.exports = router;
