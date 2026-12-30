import mongoose, { Schema, type Types } from 'mongoose';
import { PUJA_LISTS, type PujaList } from '../schedule/domain.js';

export interface IPujaItem {
  list: PujaList;
  item: string;
  priestConfirmed: boolean;
  packed: boolean;
  ownerId: Types.ObjectId | null;
  sortOrder: number;
}

const PujaItemSchema = new Schema<IPujaItem>(
  {
    list: { type: String, enum: [...PUJA_LISTS], required: true },
    item: { type: String, required: true, trim: true, maxlength: 300 },
    priestConfirmed: { type: Boolean, default: false },
    packed: { type: Boolean, default: false },
    ownerId: { type: Schema.Types.ObjectId, default: null },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export default mongoose.model<IPujaItem>('PujaItem', PujaItemSchema);
