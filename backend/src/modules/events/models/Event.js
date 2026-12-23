const mongoose = require('mongoose');
const { EVENT_CATEGORIES, EVENT_STATUSES } = require('../../../constants');

const locationSchema = new mongoose.Schema(
  {
    venue: { type: String, required: true, trim: true, maxlength: 160 },
    city: { type: String, required: true, trim: true, maxlength: 120 },
    address: { type: String, trim: true, maxlength: 240, default: '' },
  },
  { _id: false }
);

const eventSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 5000 },
    category: { type: String, required: true, enum: EVENT_CATEGORIES, index: true },
    location: { type: locationSchema, required: true },
    startsAt: { type: Date, required: true, index: true },
    endsAt: { type: Date, default: null },
    imageUrls: {
      type: [{ type: String, trim: true, maxlength: 2048 }],
      default: [],
      validate: {
        validator: (urls) => urls.length <= 10,
        message: 'An event can have at most 10 images',
      },
    },
    totalSlots: { type: Number, required: true, min: 1, max: 1000000 },
    availableSlots: { type: Number, required: true, min: 0, max: 1000000 },
    priceAmount: { type: Number, required: true, min: 0, max: 100000000 },
    currency: {
      type: String,
      required: true,
      minlength: 3,
      maxlength: 3,
      uppercase: true,
      default: 'INR',
    },
    status: { type: String, required: true, enum: EVENT_STATUSES, default: 'draft', index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

eventSchema.index({ title: 'text', description: 'text', 'location.city': 'text' });
eventSchema.index({ status: 1, startsAt: 1 });

module.exports = mongoose.models.Event || mongoose.model('Event', eventSchema);
