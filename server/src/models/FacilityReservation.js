const mongoose = require('mongoose');

const facilityReservationSchema = new mongoose.Schema({
  facility: { type: mongoose.Schema.Types.ObjectId, ref: 'Facility', required: true, index: true },
  reservedBy: { type: String, required: true, trim: true, maxlength: 160 },
  contactNumber: { type: String, required: true, trim: true, maxlength: 80 },
  purposeOrEvent: { type: String, required: true, trim: true, maxlength: 240 },
  reservationDate: { type: Date, required: true, index: true },
  startTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  endTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  status: { type: String, enum: ['Reserved', 'Completed', 'Cancelled'], default: 'Reserved', index: true },
  notes: { type: String, trim: true, maxlength: 1000, default: '' },
  createdAt: { type: Date, default: Date.now },
});

facilityReservationSchema.index({ facility: 1, reservationDate: 1, status: 1, startTime: 1, endTime: 1 });

module.exports = mongoose.model('FacilityReservation', facilityReservationSchema);
