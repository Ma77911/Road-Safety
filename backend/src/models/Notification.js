const mongoose = require('mongoose');
const C = require('../config/constants');

const notificationSchema = new mongoose.Schema(
  {
    type: { type: String, enum: C.NOTIFICATION_TYPES, required: true },
    title: { type: String, required: true, trim: true, maxlength: 100 },
    message: { type: String, required: true, trim: true, maxlength: 500 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

module.exports = mongoose.model('Notification', notificationSchema);
