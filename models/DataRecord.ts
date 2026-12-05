import mongoose, { Schema, type Model, type Types } from "mongoose";

export interface DataRecordDocument {
  tableId: Types.ObjectId;
  seedKey?: string;
  values: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const recordSchema = new Schema<DataRecordDocument>(
  {
    tableId: { type: Schema.Types.ObjectId, ref: "DataTable", required: true, index: true },
    seedKey: { type: String, sparse: true, unique: true },
    values: { type: Schema.Types.Mixed, required: true, default: {} },
  },
  { timestamps: true, minimize: false },
);

export const DataRecord =
  (mongoose.models.DataRecord as Model<DataRecordDocument>) ??
  mongoose.model<DataRecordDocument>("DataRecord", recordSchema);
