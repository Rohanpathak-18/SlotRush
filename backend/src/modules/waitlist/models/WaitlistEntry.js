const mongoose = require('mongoose');

const waitlistEntrySchema = new mongoose.Schema(
  {
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    quantity: { type: Number, min: 1, max: 8, default: 1, required: true },
    status: {
      type: String,
      enum: ['waiting', 'offered', 'booked', 'removed'],
      default: 'waiting',
      index: true,
    },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
    offeredAt: { type: Date, default: null },
  },
  { timestamps: true }
);

waitlistEntrySchema.index({ event: 1, user: 1 }, { unique: true });
waitlistEntrySchema.index({ event: 1, status: 1, createdAt: 1 });

module.exports =
  mongoose.models.WaitlistEntry || mongoose.model('WaitlistEntry', waitlistEntrySchema);
