import mongoose, { Schema, type Types } from 'mongoose';
import { MAX_MINUTE, SCHEDULE_CATEGORIES, type ScheduleCategory } from '../schedule/domain.js';

export interface IScheduleEvent {
  date: string; // YYYY-MM-DD, local wedding date
  startMin: number; // minutes from midnight
  endMin: number; // may exceed 1440 for events that run past midnight
  title: string;
  category: ScheduleCategory;
  location: string;
  notes: string;
  assigneeIds: Types.ObjectId[];
  tentative: boolean;
  revision: number;
  deletedAt: Date | null;
}

const ScheduleEventSchema = new Schema<IScheduleEvent>(
  {
    date: { type: String, required: true },
    startMin: { type: Number, required: true, min: 0, max: MAX_MINUTE },
    endMin: { type: Number, required: true, min: 0, max: MAX_MINUTE },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    category: { type: String, enum: [...SCHEDULE_CATEGORIES], default: 'Logistics' },
    location: { type: String, default: '', trim: true, maxlength: 200 },
    notes: { type: String, default: '', trim: true, maxlength: 2000 },
    assigneeIds: { type: [Schema.Types.ObjectId], default: [] },
    tentative: { type: Boolean, default: false },
    revision: { type: Number, default: 0 },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

ScheduleEventSchema.index({ date: 1, startMin: 1 });

export default mongoose.model<IScheduleEvent>('ScheduleEvent', ScheduleEventSchema);
