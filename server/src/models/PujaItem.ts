import mongoose, { Document, Schema } from 'mongoose';

export interface IPujaItem extends Document {
  list: 'Graha Shanti' | 'Wedding';
  item: string;
  priestConfirmed: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const PujaItemSchema = new Schema<IPujaItem>(
  {
    list: { type: String, enum: ['Graha Shanti', 'Wedding'], required: true, index: true },
    item: { type: String, required: true, trim: true, maxlength: 300 },
    priestConfirmed: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true },
);

const PujaItem = mongoose.model<IPujaItem>('PujaItem', PujaItemSchema);
export default PujaItem;
