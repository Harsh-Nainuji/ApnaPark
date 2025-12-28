const express = require('express');
const Razorpay = require('razorpay');
const crypto = require('crypto');
const Booking = require('../models/Booking');
const PaymentTransaction = require('../models/PaymentTransaction');
const ParkingLocation = require('../models/ParkingLocation');
const User = require('../models/User');
const { auth, roleBased } = require('../middleware/auth');

const router = express.Router();

const instance = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET
});

// Create booking
router.post('/create', auth, async (req, res) => {
  const { parkingId, slots, fullName, mobile, license, rc, address, aadhaar } = req.body;
  console.log('Request body:', { parkingId, slots, fullName, mobile, license, rc, address, aadhaar });
  console.log('User ID:', req.user.id);
  try {
    console.log('Step 1: Finding parking...');
    const parking = await ParkingLocation.findById(parkingId);
    if (!parking) {
      console.log('Parking not found');
      return res.status(404).json({ msg: 'Parking not found' });
    }
    console.log('Step 2: Parking found:', parking.name);

    console.log('Step 3: Finding user...');
    const user = await User.findById(req.user.id);
    if (!user) {
      console.log('User not found');
      return res.status(404).json({ msg: 'User not found' });
    }
    console.log('Step 4: User found:', user.email);

    console.log('Step 5: Updating user details...');
    user.fullName = fullName || user.fullName;
    user.mobile = mobile || user.mobile;
    user.license = license || user.license;
    user.rc = rc || user.rc;
    user.address = address || user.address;
    user.aadhaar = aadhaar || user.aadhaar;
    await user.save();
    console.log('Step 6: User updated');

    console.log('Step 7: Checking availability...');
    const activeBookings = await Booking.find({ parking: parkingId, status: 'active' });
    const bookedSlots = activeBookings.reduce((sum, b) => sum + b.slots, 0);
    console.log('Available slots:', parking.totalSlots, 'Booked slots:', bookedSlots, 'Requested slots:', slots);
    if (bookedSlots + slots > parking.totalSlots) {
      console.log('Not enough slots available');
      return res.status(400).json({ msg: 'Not enough slots available' });
    }
    console.log('Step 8: Slots available');

    console.log('Step 9: Creating booking...');
    const booking = new Booking({ parking: parkingId, user: req.user.id, slots });
    await booking.save();
    console.log('Step 10: Booking created:', booking._id);

    console.log('Step 11: Creating Razorpay order...');
    const amount = parking.price * slots * 100; // in paisa
    console.log('Amount:', amount, 'Price:', parking.price, 'Slots:', slots);
    const options = {
      amount,
      currency: 'INR',
      receipt: `receipt_${booking._id}`,
    };
    console.log('Razorpay options:', options);
    const order = await instance.orders.create(options);
    console.log('Step 12: Razorpay order created:', order.id);

    console.log('Step 13: Creating PaymentTransaction...');
    const payment = new PaymentTransaction({
      booking: booking._id,
      razorpayOrderId: order.id,
      amount: order.amount,
      status: 'pending',
    });
    await payment.save();
    console.log('Step 14: PaymentTransaction created');

    console.log('Step 15: Sending response...');
    res.json({ order, bookingId: booking._id });
  } catch (err) {
    console.error('Booking create error:', err);
    res.status(500).json({ msg: 'Server error', error: err.message });
  }
});

// Verify payment
router.post('/verify', auth, async (req, res) => {
  const { razorpay_payment_id, razorpay_order_id, razorpay_signature } = req.body;
  console.log('=== PAYMENT VERIFICATION START ===');
  console.log('Request body:', { razorpay_payment_id, razorpay_order_id, razorpay_signature });
  try {
    // Skip signature verification for mock payments (for testing in Expo Go)
    if (razorpay_signature === 'mock_signature') {
      console.log('Using mock payment verification');
    } else {
      console.log('Verifying real Razorpay signature...');
      const expectedSignature = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(razorpay_order_id + '|' + razorpay_payment_id)
        .digest('hex');
      console.log('Expected signature:', expectedSignature);
      console.log('Received signature:', razorpay_signature);

      if (expectedSignature !== razorpay_signature) {
        console.log('Signature mismatch');
        return res.status(400).json({ msg: 'Invalid signature' });
      }
    }

    console.log('Finding PaymentTransaction with razorpayOrderId:', razorpay_order_id);
    const payment = await PaymentTransaction.findOne({ razorpayOrderId: razorpay_order_id }).populate('booking');
    if (!payment) {
      console.log('PaymentTransaction not found');
      return res.status(404).json({ msg: 'Payment not found' });
    }
    console.log('PaymentTransaction found:', payment._id);

    console.log('Updating payment status...');
    payment.razorpayPaymentId = razorpay_payment_id;
    payment.status = 'success';
    await payment.save();

    console.log('Finding booking:', payment.booking._id);
    const booking = await Booking.findById(payment.booking._id);
    booking.status = 'active';
    await booking.save();
    console.log('Booking updated to active');

    console.log('Updating parking slots...');
    const parking = await ParkingLocation.findById(booking.parking);
    parking.availableSlots -= (booking.slots || 1);
    await parking.save();
    console.log('Parking slots updated');

    console.log('=== PAYMENT VERIFICATION SUCCESS ===');
    res.json({ msg: 'Payment verified' });
  } catch (err) {
    console.error('=== VERIFICATION ERROR ===');
    console.error('Error:', err);
    res.status(500).json({ msg: 'Server error' });
  }
});

// Get user bookings
router.get('/my', auth, async (req, res) => {
  try {
    const bookings = await Booking.find({ user: req.user.id }).populate('parking').populate('payment');
    res.json(bookings);
  } catch (err) {
    res.status(500).json({ msg: 'Server error' });
  }
});

module.exports = router;
