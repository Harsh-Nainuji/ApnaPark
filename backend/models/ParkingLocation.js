const mongoose = require('mongoose');

const parkingSchema = new mongoose.Schema({
  name: { type: String, required: true },
  address: { type: String, required: true },
  latitude: { type: Number, required: true },
  longitude: { type: Number, required: true },
  totalSlots: { type: Number, required: true },
  availableSlots: { type: Number, required: true },
  price: { type: Number }, // optional
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'Owner', required: true }
}, { timestamps: true });

module.exports = mongoose.model('ParkingLocation', parkingSchema);
