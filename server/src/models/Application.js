import mongoose from 'mongoose';

// The stages an application moves through. The order is used by the client too.
export const STATUSES = ['Wishlist', 'Applied', 'Assessment', 'Interview', 'Offer', 'Rejected'];

const applicationSchema = new mongoose.Schema(
  {
    // Every application belongs to one user. All queries filter on this field,
    // which is what stops one user from seeing another user's applications.
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    company: { type: String, required: true, trim: true, maxlength: 100 },
    role: { type: String, required: true, trim: true, maxlength: 100 },
    location: { type: String, trim: true, maxlength: 100, default: '' },
    status: { type: String, enum: STATUSES, default: 'Applied' },
    appliedOn: { type: Date },
    // Next deadline: an assessment, interview or offer decision.
    deadline: { type: Date },
    link: { type: String, trim: true, maxlength: 500, default: '' },
    stipend: { type: String, trim: true, maxlength: 50, default: '' },
    notes: { type: String, trim: true, maxlength: 2000, default: '' },
  },
  { timestamps: true },
);

// Speeds up the most common query: one user's applications, newest first.
applicationSchema.index({ user: 1, createdAt: -1 });

applicationSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

export const Application = mongoose.model('Application', applicationSchema);
