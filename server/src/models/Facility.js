const mongoose = require('mongoose');

const facilitySchema = new mongoose.Schema({
  facilityCode: { type: String, required: true, unique: true, trim: true, uppercase: true },
  name: { type: String, required: true, trim: true, maxlength: 160 },
  locationOrZone: { type: String, trim: true, maxlength: 160, default: '' },
  capacity: { type: Number, min: 1, default: null },
  status: { type: String, enum: ['Available', 'Under Maintenance', 'Unavailable'], default: 'Available' },
  // Incremented during reservation transactions to serialize bookings per facility.
  reservationVersion: { type: Number, default: 0, select: false },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Facility', facilitySchema);
