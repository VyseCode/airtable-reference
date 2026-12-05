import mongoose, { Schema, type Model, type Types } from "mongoose";

export interface BaseDocument {
  workspaceId: Types.ObjectId;
  name: string;
  color: string;
  createdAt: Date;
  updatedAt: Date;
}

const baseSchema = new Schema<BaseDocument>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    color: { type: String, default: "#8573e8" },
  },
  { timestamps: true },
);

export const Base =
  (mongoose.models.Base as Model<BaseDocument>) ??
  mongoose.model<BaseDocument>("Base", baseSchema);
