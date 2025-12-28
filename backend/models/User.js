const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  phone: { type: String },
  role: { type: String, enum: ['driver'], default: 'driver' },
  // Driver details
  fullName: { type: String },
  mobile: { type: String },
  license: { type: String },
  rc: { type: String }, // Vehicle RC
  address: { type: String },
  aadhaar: { type: String },
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
