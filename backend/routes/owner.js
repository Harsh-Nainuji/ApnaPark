const express = require('express');
const ParkingLocation = require('../models/ParkingLocation');
const Booking = require('../models/Booking');
const PaymentTransaction = require('../models/PaymentTransaction');
const { auth, roleBased } = require('../middleware/auth');

const router = express.Router();

// Owner dashboard
// Owner dashboard
router.get('/dashboard', auth, roleBased(['owner']), async (req, res) => {
  try {
    const parkings = await ParkingLocation.find({ owner: req.user.id });
    
    let totalEarningMonth = 0;
    let todayEarnings = 0;
    let remindingSlot = 0;
    let bookedSlot = 0;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    const parkingDetails = [];
    const driverRecords = [];

    // Ideally, we'd query Bookings and Payments separately for strict correctness, 
    // but iterating parkings is fine for small scale.
    // For All-Time earnings we need all payments. For Month, filter by date.

    // 1. Get all bookings for these parkings (to calculate current slot usage)
    // We only care about 'active' bookings for current slot usage.
    // But for earnings, we need ALL bookings that have been paid for.
    
    // Let's get payments directly linked to these parkings via bookings is hard without deep populate or aggregation.
    // Simpler: Find all bookings for these parkings first.
    const parkingIds = parkings.map(p => p._id);
    
    // For Stats: Earnings
    // Find all bookings ever for these parkings
    const allBookings = await Booking.find({ parking: { $in: parkingIds } }).populate('user');
    const allBookingIds = allBookings.map(b => b._id);
    
    const allPayments = await PaymentTransaction.find({ 
        booking: { $in: allBookingIds },
        status: 'success'
    });

    allPayments.forEach(p => {
        const amount = (p.amount || 0) / 100;
        // Today
        if (p.createdAt >= today) {
            todayEarnings += amount;
        }
        // This Month
        if (p.createdAt >= startOfMonth) {
            totalEarningMonth += amount;
        }
    });

    // For Stats: Slots (Current snapshot)
    // We need only ACTIVE bookings
    const activeBookings = await Booking.find({ 
        parking: { $in: parkingIds }, 
        status: 'active' 
    });

    for (const parking of parkings) {
        // Filter active bookings for this specific parking
        const pActiveBookings = activeBookings.filter(b => b.parking.toString() === parking._id.toString());
        
        const pBookedSlots = pActiveBookings.reduce((sum, b) => sum + (b.slots || 1), 0);
        const pAvailableSlots = parking.totalSlots - pBookedSlots;

        bookedSlot += pBookedSlots;
        remindingSlot += pAvailableSlots;

        parkingDetails.push({
            _id: parking._id,
            name: parking.name,
            address: parking.address,
            totalSlots: parking.totalSlots,
            availableSlots: pAvailableSlots,
            bookedSlots: pBookedSlots,
            price: parking.price,
            latitude: parking.latitude,
            longitude: parking.longitude
        });
    }

    // Driver records (optional, keeping existing feature)
    activeBookings.forEach(booking => {
        if (booking.user) {
            driverRecords.push({
                bookingId: booking._id,
                driver: {
                    fullName: booking.user.fullName || booking.user.name,
                    mobile: booking.user.mobile,
                    license: booking.user.license,
                    rc: booking.user.rc,
                    address: booking.user.address,
                    aadhaar: booking.user.aadhaar,
                },
                parkingName: parkings.find(p => p._id.toString() === booking.parking.toString())?.name,
                bookingTime: booking.createdAt,
                slots: booking.slots
            });
        }
    });

    res.json({ 
        parkings: parkingDetails, 
        totalEarningMonth, 
        todayEarnings, 
        remindingSlot, 
        bookedSlot,
        driverRecords 
    });

  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ msg: 'Server error' });
  }
});

module.exports = router;
