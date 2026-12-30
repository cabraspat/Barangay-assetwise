const mongoose = require('mongoose');

const utilizationLogSchema = new mongoose.Schema({
  assetId: { type: mongoose.Schema.Types.ObjectId, ref: 'Asset', required: true, index: true },
  productId: { type: String, required: true, trim: true, uppercase: true, index: true },
  borrowerOrPurpose: { type: String, required: true, trim: true, maxlength: 240 },
  borrowerContact: { type: String, trim: true, maxlength: 120, default: '' },
  quantityUsed: { type: Number, required: true, min: 1 },
  status: { type: String, enum: ['Borrowed', 'Returned', 'In Use'], default: 'Borrowed', index: true },
  borrowedAt: { type: Date, default: Date.now },
  dueDate: { type: Date, required: true, index: true },
  recordedAt: { type: Date, default: Date.now },
  returnedAt: { type: Date, default: null },
  returnCondition: { type: String, enum: ['Good', 'Damaged', 'Unserviceable'], default: null },
  returnNotes: { type: String, trim: true, maxlength: 1000, default: '' },
});

module.exports = mongoose.model('UtilizationLog', utilizationLogSchema);
