import mongoose from 'mongoose';

const arenaSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, default: '', trim: true },
    price: { type: String, required: true, trim: true },
    rate: { type: Number, required: true },
    isAvailable: { type: Boolean, default: true },
    availability: { type: String, default: '12 slots available', trim: true },
    icon: { type: String, default: '⚽', trim: true },
  },
  { timestamps: true }
);

export default mongoose.models.Arena || mongoose.model('Arena', arenaSchema);

