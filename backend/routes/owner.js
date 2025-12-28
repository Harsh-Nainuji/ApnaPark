const express = require('express');
const ParkingLocation = require('../models/ParkingLocation');
const Booking = require('../models/Booking');
const PaymentTransaction = require('../models/PaymentTransaction');
const { auth, roleBased } = require('../middleware/auth');

const router = express.Router();

// Owner dashboard
router.get('/dashboard', auth, roleBased(['owner']), async (req, res) => {
  try {
    const parkings = await ParkingLocation.find({ owner: req.user.id });
    let totalEarnings = 0;
    let todayEarnings = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const driverRecords = [];
    const parkingDetails = [];

    for (const parking of parkings) {
      // Get all active bookings for this parking
      const bookings = await Booking.find({ parking: parking._id, status: 'active' }).populate('user');
      
      // Calculate booked slots
      const bookedSlots = bookings.reduce((sum, b) => sum + (b.slots || 1), 0);
      const availableSlots = parking.totalSlots - bookedSlots;
      
      // Get payment transactions for earnings
      const payments = await PaymentTransaction.find({ 
        booking: { $in: bookings.map(b => b._id) },
        status: 'success'
      });
      
      // Calculate earnings from payments (convert from paisa to rupees)
      const parkingEarnings = payments.reduce((sum, p) => sum + (p.amount || 0), 0) / 100;
      totalEarnings += parkingEarnings;
      
      // Calculate today's earnings
      const todayPayments = payments.filter(p => p.createdAt >= today);
      const todayParkingEarnings = todayPayments.reduce((sum, p) => sum + (p.amount || 0), 0) / 100;
      todayEarnings += todayParkingEarnings;

      // Add parking details with slot information
      parkingDetails.push({
        _id: parking._id,
        name: parking.name,
        address: parking.address,
        totalSlots: parking.totalSlots,
        availableSlots: availableSlots,
        bookedSlots: bookedSlots,
        price: parking.price
      });

      // Collect driver records
      bookings.forEach(booking => {
        if (booking.user) {
          driverRecords.push({
            bookingId: booking._id,
            driver: {
              fullName: booking.user.fullName,
              mobile: booking.user.mobile,
              license: booking.user.license,
              rc: booking.user.rc,
              address: booking.user.address,
              aadhaar: booking.user.aadhaar,
            },
            parkingName: parking.name,
            bookingTime: booking.createdAt,
            slots: booking.slots
          });
        }
      });
    }

    res.json({ parkings: parkingDetails, totalEarnings, todayEarnings, driverRecords });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ msg: 'Server error' });
  }
});

module.exports = router;
