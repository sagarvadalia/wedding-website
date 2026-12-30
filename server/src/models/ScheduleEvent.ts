import mongoose, { Document, Schema } from 'mongoose';
import { SCHEDULE_CATEGORIES, type ScheduleCategory } from '../data/scheduleSeed.js';

export interface IScheduleEvent extends Document {
  date: string; // YYYY-MM-DD, local wedding date
  startMin: number; // minutes from midnight, >1440 = after midnight
  endMin: number;
  title: string;
  category: ScheduleCategory;
  location: string;
  owner: string;
  notes: string;
  guestVisible: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ScheduleEventSchema = new Schema<IScheduleEvent>(
  {
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/, index: true },
    startMin: { type: Number, required: true, min: 0, max: 1560 },
    endMin: { type: Number, required: true, min: 0, max: 1560 },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    category: { type: String, enum: [...SCHEDULE_CATEGORIES], default: 'Logistics' },
    location: { type: String, default: '', trim: true, maxlength: 200 },
    owner: { type: String, default: '', trim: true, maxlength: 100 },
    notes: { type: String, default: '', trim: true, maxlength: 2000 },
    guestVisible: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

ScheduleEventSchema.index({ date: 1, startMin: 1 });

const ScheduleEvent = mongoose.model<IScheduleEvent>('ScheduleEvent', ScheduleEventSchema);
export default ScheduleEvent;
