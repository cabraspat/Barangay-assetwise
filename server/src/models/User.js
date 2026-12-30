const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  fullName: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, minlength: 8, select: false },
  role: { type: String, enum: ['staff', 'resident'], default: 'resident' },
  contactNumber: { type: String, trim: true, default: '' },
  address: { type: String, trim: true, default: '' },
  fbMessenger: { type: String, trim: true, maxlength: 200, default: '' },
  departmentOrZone: { type: String, trim: true, maxlength: 160, default: '' },
  avatarUrl: { type: String, trim: true, default: '' },
  createdAt: { type: Date, default: Date.now },
});

userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

module.exports = mongoose.model('User', userSchema);
