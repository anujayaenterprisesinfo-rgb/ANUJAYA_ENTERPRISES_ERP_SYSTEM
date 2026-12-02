const mongoose = require('mongoose');

const AdminAuthSchema = new mongoose.Schema({
  key: { type: String, default: 'admin_auth', unique: true, required: true },
  passwordHash: { type: String, required: true },
  tokenVersion: { type: Number, default: 1, required: true },
  tokenSecret: { type: String, required: true },
  migratedFromLegacyPin: { type: Boolean, default: true },
  initializedAt: { type: Date, default: Date.now },
  passwordChangedAt: { type: Date, default: null }
}, { timestamps: true });

module.exports = mongoose.model('AdminAuth', AdminAuthSchema);
