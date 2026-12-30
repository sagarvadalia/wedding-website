import mongoose, { Schema } from 'mongoose';

interface IScheduleSeedMarker {
  _id: string;
}

const ScheduleSeedMarkerSchema = new Schema<IScheduleSeedMarker>(
  { _id: { type: String, required: true } },
  { timestamps: true },
);

export default mongoose.model<IScheduleSeedMarker>('ScheduleSeedMarker', ScheduleSeedMarkerSchema);
