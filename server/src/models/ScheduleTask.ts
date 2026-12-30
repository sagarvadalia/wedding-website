import mongoose, { Schema, type Types } from 'mongoose';
import { MAX_MINUTE } from '../schedule/domain.js';

export interface IScheduleTask {
  title: string;
  assigneeIds: Types.ObjectId[];
  eventId: Types.ObjectId | null;
  /** Set when the linked event was deleted, so restoring the event re-links the task. */
  detachedFrom: Types.ObjectId | null;
  detachedInheritedTime: boolean;
  detachedDueDate: string | null;
  date: string | null;
  /** Own day for a linked task. When set, the task no longer follows the event's timing. */
  dueDate: string | null;
  waitingOn: string;
  followUpDate: string | null;
  startMin: number | null;
  endMin: number | null;
  location: string;
  notes: string;
  done: boolean;
  completedAt: Date | null;
  completedBy: string;
  revision: number;
  deletedAt: Date | null;
}

const ScheduleTaskSchema = new Schema<IScheduleTask>(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    assigneeIds: { type: [Schema.Types.ObjectId], default: [] },
    eventId: { type: Schema.Types.ObjectId, default: null },
    detachedFrom: { type: Schema.Types.ObjectId, default: null },
    detachedInheritedTime: { type: Boolean, default: false },
    detachedDueDate: { type: String, default: null },
    date: { type: String, default: null },
    dueDate: { type: String, default: null },
    waitingOn: { type: String, default: '', trim: true, maxlength: 80 },
    followUpDate: { type: String, default: null },
    startMin: { type: Number, default: null, min: 0, max: MAX_MINUTE },
    endMin: { type: Number, default: null, min: 0, max: MAX_MINUTE },
    location: { type: String, default: '', trim: true, maxlength: 200 },
    notes: { type: String, default: '', trim: true, maxlength: 2000 },
    done: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
    completedBy: { type: String, default: '' },
    revision: { type: Number, default: 0 },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

ScheduleTaskSchema.index({ assigneeIds: 1 });
ScheduleTaskSchema.index({ eventId: 1 });

export default mongoose.model<IScheduleTask>('ScheduleTask', ScheduleTaskSchema);
