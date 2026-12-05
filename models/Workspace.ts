import mongoose, { Schema, type Model } from "mongoose";

export interface WorkspaceDocument {
  name: string;
  slug: string;
  createdAt: Date;
  updatedAt: Date;
}

const workspaceSchema = new Schema<WorkspaceDocument>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    slug: { type: String, required: true, unique: true, trim: true },
  },
  { timestamps: true },
);

export const Workspace =
  (mongoose.models.Workspace as Model<WorkspaceDocument>) ??
  mongoose.model<WorkspaceDocument>("Workspace", workspaceSchema);
