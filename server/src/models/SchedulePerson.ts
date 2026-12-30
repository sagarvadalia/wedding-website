import mongoose, { Schema } from 'mongoose';

export interface ISchedulePerson {
  name: string;
  nameKey: string;
  color: number;
  /** Stored retrievably so admins can copy the same private link again. */
  shareToken: string | null;
  role: string;
  phone: string;
  /** Their name, role and phone appear on every helper's private link. */
  keyContact: boolean;
  /** Their private link also shows every event, without admin notes. */
  seesFullSchedule: boolean;
}

const SchedulePersonSchema = new Schema<ISchedulePerson>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    nameKey: { type: String, required: true, unique: true },
    color: { type: Number, default: 0 },
    shareToken: { type: String, default: null },
    role: { type: String, default: '', trim: true, maxlength: 80 },
    phone: { type: String, default: '', trim: true, maxlength: 30 },
    keyContact: { type: Boolean, default: false },
    seesFullSchedule: { type: Boolean, default: false },
  },
  { timestamps: true },
);

SchedulePersonSchema.index(
  { shareToken: 1 },
  { unique: true, partialFilterExpression: { shareToken: { $type: 'string' } } },
);

export default mongoose.model<ISchedulePerson>('SchedulePerson', SchedulePersonSchema);
