const mongoose = require('mongoose');

const assetSchema = new mongoose.Schema({
  productId: { type: String, required: true, unique: true, trim: true, uppercase: true },
  itemDescription: { type: String, required: true, trim: true },
  category: { type: String, required: true, trim: true },
  totalQuantity: { type: Number, required: true, min: 0 },
  availableQuantity: { type: Number, required: true, min: 0 },
  damagedQuantity: { type: Number, min: 0, default: 0 },
  unserviceableQuantity: { type: Number, min: 0, default: 0 },
  acquisitionDate: { type: Date, default: Date.now },
  condition: {
    type: String,
    enum: ['Good', 'Low Stock', 'Damaged', 'Unserviceable'],
    default: 'Good',
  },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Asset', assetSchema);
