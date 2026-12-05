import mongoose, { Schema, type Model, type Types } from "mongoose";
import type { FieldType } from "@/lib/types";

export interface FieldDocument {
  id: string;
  name: string;
  type: FieldType;
  options: string[];
  width: number;
}

export interface ViewFilterDocument {
  fieldId: string;
  value: string;
}

export interface ViewDocument {
  id: string;
  name: string;
  filters: ViewFilterDocument[];
  sortFieldId: string | null;
  sortDirection: "asc" | "desc";
}

export interface DataTableDocument {
  baseId: Types.ObjectId;
  name: string;
  fields: FieldDocument[];
  views: ViewDocument[];
  createdAt: Date;
  updatedAt: Date;
}

const fieldSchema = new Schema<FieldDocument>(
  {
    id: { type: String, required: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    type: {
      type: String,
      enum: ["text", "number", "singleSelect", "date", "checkbox"],
      required: true,
    },
    options: { type: [String], default: [] },
    width: { type: Number, default: 180, min: 90, max: 420 },
  },
  { _id: false },
);

const filterSchema = new Schema<ViewFilterDocument>(
  {
    fieldId: { type: String, required: true },
    value: { type: String, default: "" },
  },
  { _id: false },
);

const viewSchema = new Schema<ViewDocument>(
  {
    id: { type: String, required: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    filters: { type: [filterSchema], default: [] },
    sortFieldId: { type: String, default: null },
    sortDirection: { type: String, enum: ["asc", "desc"], default: "asc" },
  },
  { _id: false },
);

const tableSchema = new Schema<DataTableDocument>(
  {
    baseId: { type: Schema.Types.ObjectId, ref: "Base", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    fields: { type: [fieldSchema], default: [] },
    views: { type: [viewSchema], default: [] },
  },
  { timestamps: true },
);

export const DataTable =
  (mongoose.models.DataTable as Model<DataTableDocument>) ??
  mongoose.model<DataTableDocument>("DataTable", tableSchema);
