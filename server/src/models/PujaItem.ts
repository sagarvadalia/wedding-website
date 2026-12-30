import mongoose, { Schema, type Types } from 'mongoose';
// Holds every packing item. The model keeps its original name so existing data stays put.

export interface IPujaItem {
  list: string;
  bag: string;
  item: string;
  priestConfirmed: boolean;
  packed: boolean;
  ownerId: Types.ObjectId | null;
  sortOrder: number;
}

const PujaItemSchema = new Schema<IPujaItem>(
  {
    list: { type: String, required: true, trim: true, maxlength: 80 },
    bag: { type: String, default: '', trim: true, maxlength: 80 },
    item: { type: String, required: true, trim: true, maxlength: 300 },
    priestConfirmed: { type: Boolean, default: false },
    packed: { type: Boolean, default: false },
    ownerId: { type: Schema.Types.ObjectId, default: null },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export default mongoose.model<IPujaItem>('PujaItem', PujaItemSchema);
