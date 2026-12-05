import mongoose from "mongoose";
import { ApiError } from "@/lib/api";
import { connectToDatabase } from "@/lib/db";
import { Base } from "@/models/Base";
import { DataRecord } from "@/models/DataRecord";
import { DataTable, type FieldDocument, type ViewFilterDocument } from "@/models/DataTable";
import { Workspace } from "@/models/Workspace";
import type {
  BaseData,
  BaseSummary,
  Field,
  GridRecord,
  SavedView,
  TableData,
  TableSummary,
  WorkspaceSummary,
} from "@/lib/types";

function objectId(value: string, label: string): mongoose.Types.ObjectId {
  if (!mongoose.isValidObjectId(value)) throw new ApiError(`Invalid ${label}.`);
  return new mongoose.Types.ObjectId(value);
}

function requireName(value: string): string {
  const result = value.trim();
  if (!result) throw new ApiError("A name is required.");
  return result;
}

function toField(field: FieldDocument): Field {
  return {
    id: field.id,
    name: field.name,
    type: field.type,
    options: field.options ?? [],
    width: field.width ?? 180,
  };
}

function toView(view: {
  id: string;
  name: string;
  filters?: ViewFilterDocument[];
  sortFieldId?: string | null;
  sortDirection?: "asc" | "desc";
}): SavedView {
  return {
    id: view.id,
    name: view.name,
    filters: (view.filters ?? []).map((filter) => ({
      fieldId: filter.fieldId,
      value: filter.value,
    })),
    sortFieldId: view.sortFieldId ?? null,
    sortDirection: view.sortDirection ?? "asc",
  };
}

function toTableSummary(table: {
  _id: unknown;
  baseId: unknown;
  name: string;
  fields: FieldDocument[];
  views: Parameters<typeof toView>[0][];
}): TableSummary {
  return {
    id: String(table._id),
    baseId: String(table.baseId),
    name: table.name,
    fields: table.fields.map(toField),
    views: table.views.map(toView),
  };
}

function toBaseSummary(base: {
  _id: unknown;
  workspaceId: unknown;
  name: string;
  color: string;
}, tableCount: number): BaseSummary {
  return {
    id: String(base._id),
    workspaceId: String(base.workspaceId),
    name: base.name,
    color: base.color,
    tableCount,
  };
}

function serializeRecord(record: {
  _id: unknown;
  values: Record<string, unknown>;
}): GridRecord {
  return { id: String(record._id), values: record.values ?? {} };
}

function makeId(): string {
  return new mongoose.Types.ObjectId().toString();
}

async function createDefaultTable(baseId: mongoose.Types.ObjectId, name = "Table 1") {
  return DataTable.create({
    baseId,
    name,
    fields: [{ id: makeId(), name: "Name", type: "text", options: [], width: 240 }],
    views: [{ id: makeId(), name: "Grid view", filters: [], sortFieldId: null, sortDirection: "asc" }],
  });
}

export async function listWorkspaces(): Promise<WorkspaceSummary[]> {
  await connectToDatabase();
  const workspaces = await Workspace.find().sort({ createdAt: 1 }).lean();
  const bases = await Base.find({ workspaceId: { $in: workspaces.map((item) => item._id) } })
    .sort({ createdAt: 1 })
    .lean();
  const tables = await DataTable.find({ baseId: { $in: bases.map((item) => item._id) } })
    .select("baseId")
    .lean();
  const tableCounts = new Map<string, number>();
  for (const table of tables) {
    const key = String(table.baseId);
    tableCounts.set(key, (tableCounts.get(key) ?? 0) + 1);
  }
  const basesByWorkspace = new Map<string, BaseSummary[]>();
  for (const base of bases) {
    const workspaceId = String(base.workspaceId);
    const list = basesByWorkspace.get(workspaceId) ?? [];
    list.push(toBaseSummary(base, tableCounts.get(String(base._id)) ?? 0));
    basesByWorkspace.set(workspaceId, list);
  }
  return workspaces.map((workspace) => ({
    id: String(workspace._id),
    name: workspace.name,
    bases: basesByWorkspace.get(String(workspace._id)) ?? [],
  }));
}

export async function createWorkspace(name: string) {
  await connectToDatabase();
  const cleanName = requireName(name);
  const workspace = await Workspace.create({
    name: cleanName,
    slug: `${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "workspace"}-${makeId().slice(-5)}`,
  });
  const base = await Base.create({ workspaceId: workspace._id, name: "Getting started", color: "#8573e8" });
  await createDefaultTable(base._id);
  return { id: String(workspace._id), name: workspace.name };
}

export async function getBase(baseId: string): Promise<BaseData> {
  await connectToDatabase();
  const base = await Base.findById(objectId(baseId, "base")).lean();
  if (!base) throw new ApiError("Base not found.", 404);
  const tables = await DataTable.find({ baseId: base._id }).sort({ createdAt: 1 }).lean();
  return {
    ...toBaseSummary(base, tables.length),
    tables: tables.map(toTableSummary),
  };
}

export async function createBase(workspaceId: string, name: string) {
  await connectToDatabase();
  const workspace = await Workspace.findById(objectId(workspaceId, "workspace"));
  if (!workspace) throw new ApiError("Workspace not found.", 404);
  const base = await Base.create({
    workspaceId: workspace._id,
    name: requireName(name),
    color: "#8573e8",
  });
  await createDefaultTable(base._id);
  return getBase(String(base._id));
}

export async function renameBase(baseId: string, name: string) {
  await connectToDatabase();
  const base = await Base.findByIdAndUpdate(
    objectId(baseId, "base"),
    { $set: { name: requireName(name) } },
    { returnDocument: "after", runValidators: true },
  ).lean();
  if (!base) throw new ApiError("Base not found.", 404);
  return { id: String(base._id), name: base.name };
}

export async function deleteBase(baseId: string) {
  await connectToDatabase();
  const id = objectId(baseId, "base");
  const base = await Base.findById(id).lean();
  if (!base) throw new ApiError("Base not found.", 404);
  const tables = await DataTable.find({ baseId: id }).select("_id").lean();
  const tableIds = tables.map((table) => table._id);
  await DataRecord.deleteMany({ tableId: { $in: tableIds } });
  await DataTable.deleteMany({ baseId: id });
  await Base.deleteOne({ _id: id });
  return { id: String(id) };
}

export async function createTable(baseId: string, name: string) {
  await connectToDatabase();
  const base = await Base.findById(objectId(baseId, "base"));
  if (!base) throw new ApiError("Base not found.", 404);
  const table = await createDefaultTable(base._id, requireName(name));
  return getTable(String(table._id));
}

export async function getTable(tableId: string): Promise<TableData> {
  await connectToDatabase();
  const table = await DataTable.findById(objectId(tableId, "table")).lean();
  if (!table) throw new ApiError("Table not found.", 404);
  const records = await DataRecord.find({ tableId: table._id }).sort({ createdAt: 1, _id: 1 }).lean();
  return {
    ...toTableSummary(table),
    records: records.map(serializeRecord),
  };
}

export async function renameTable(tableId: string, name: string) {
  await connectToDatabase();
  const table = await DataTable.findByIdAndUpdate(
    objectId(tableId, "table"),
    { $set: { name: requireName(name) } },
    { returnDocument: "after", runValidators: true },
  ).lean();
  if (!table) throw new ApiError("Table not found.", 404);
  return toTableSummary(table);
}

export async function deleteTable(tableId: string) {
  await connectToDatabase();
  const id = objectId(tableId, "table");
  const table = await DataTable.findById(id).lean();
  if (!table) throw new ApiError("Table not found.", 404);
  await DataRecord.deleteMany({ tableId: id });
  await DataTable.deleteOne({ _id: id });
  return { id: String(id), baseId: String(table.baseId) };
}

export async function addField(tableId: string, input: {
  name: string;
  type: FieldDocument["type"];
  options?: string[];
}) {
  await connectToDatabase();
  const table = await DataTable.findById(objectId(tableId, "table"));
  if (!table) throw new ApiError("Table not found.", 404);
  const options = input.type === "singleSelect"
    ? [...new Set((input.options ?? []).map((option) => option.trim()).filter(Boolean))]
    : [];
  table.fields.push({
    id: makeId(),
    name: requireName(input.name),
    type: input.type,
    options,
    width: input.type === "checkbox" ? 120 : input.type === "date" ? 150 : 180,
  });
  await table.save();
  return getTable(tableId);
}

export async function updateField(tableId: string, fieldId: string, input: {
  name: string;
  type: FieldDocument["type"];
  options?: string[];
}) {
  await connectToDatabase();
  const table = await DataTable.findById(objectId(tableId, "table"));
  if (!table) throw new ApiError("Table not found.", 404);
  const field = table.fields.find((item) => item.id === fieldId);
  if (!field) throw new ApiError("Field not found.", 404);
  field.name = requireName(input.name);
  field.type = input.type;
  field.options = input.type === "singleSelect"
    ? [...new Set((input.options ?? []).map((option) => option.trim()).filter(Boolean))]
    : [];
  await table.save();
  return getTable(tableId);
}

export async function deleteField(tableId: string, fieldId: string) {
  await connectToDatabase();
  const id = objectId(tableId, "table");
  const table = await DataTable.findById(id);
  if (!table) throw new ApiError("Table not found.", 404);
  if (!table.fields.some((item) => item.id === fieldId)) throw new ApiError("Field not found.", 404);
  if (table.fields.length < 2) throw new ApiError("A table must keep at least one field.");
  table.fields = table.fields.filter((item) => item.id !== fieldId) as typeof table.fields;
  table.views.forEach((view) => {
    view.filters = view.filters.filter((filter) => filter.fieldId !== fieldId) as typeof view.filters;
    if (view.sortFieldId === fieldId) view.sortFieldId = null;
  });
  await table.save();
  await DataRecord.updateMany({ tableId: id }, { $unset: { [`values.${fieldId}`]: 1 } });
  return getTable(tableId);
}

function normalizeValue(field: FieldDocument, value: unknown): unknown {
  switch (field.type) {
    case "text":
      if (typeof value !== "string") throw new ApiError("Enter text for this field.");
      return value.slice(0, 2000);
    case "number": {
      if (value === "" || value === null) return null;
      const number = typeof value === "number" ? value : Number(value);
      if (!Number.isFinite(number)) throw new ApiError("Enter a valid number.");
      return number;
    }
    case "singleSelect":
      if (typeof value !== "string" || (value !== "" && !field.options.includes(value))) {
        throw new ApiError("Choose one of the available options.");
      }
      return value;
    case "date":
      if (typeof value !== "string") throw new ApiError("Enter a valid date.");
      if (value && !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new ApiError("Enter a valid date.");
      return value;
    case "checkbox":
      if (typeof value !== "boolean") throw new ApiError("Use a checkbox value.");
      return value;
  }
}

export async function createRecord(tableId: string) {
  await connectToDatabase();
  const table = await DataTable.findById(objectId(tableId, "table")).lean();
  if (!table) throw new ApiError("Table not found.", 404);
  const values: Record<string, unknown> = {};
  for (const field of table.fields) {
    values[field.id] = field.type === "checkbox" ? false : field.type === "number" ? null : "";
  }
  const record = await DataRecord.create({ tableId: table._id, values });
  return serializeRecord(record);
}

export async function updateRecord(tableId: string, recordId: string, fieldId: string, value: unknown) {
  await connectToDatabase();
  const table = await DataTable.findById(objectId(tableId, "table")).lean();
  if (!table) throw new ApiError("Table not found.", 404);
  const field = table.fields.find((item) => item.id === fieldId);
  if (!field) throw new ApiError("Field not found.", 404);
  const record = await DataRecord.findOneAndUpdate(
    { _id: objectId(recordId, "record"), tableId: table._id },
    { $set: { [`values.${fieldId}`]: normalizeValue(field, value) } },
    { returnDocument: "after", runValidators: true },
  ).lean();
  if (!record) throw new ApiError("Record not found.", 404);
  return serializeRecord(record);
}

export async function deleteRecord(tableId: string, recordId: string) {
  await connectToDatabase();
  const result = await DataRecord.deleteOne({
    _id: objectId(recordId, "record"),
    tableId: objectId(tableId, "table"),
  });
  if (!result.deletedCount) throw new ApiError("Record not found.", 404);
  return { id: recordId };
}

function validateViewFields(
  filters: { fieldId: string; value: string }[],
  sortFieldId: string | null,
  fields: FieldDocument[],
) {
  const ids = new Set(fields.map((field) => field.id));
  if (filters.some((filter) => !ids.has(filter.fieldId))) throw new ApiError("A view filter refers to a missing field.");
  if (sortFieldId && !ids.has(sortFieldId)) throw new ApiError("A view sort refers to a missing field.");
}

export async function addView(tableId: string, input: {
  name: string;
  filters?: { fieldId: string; value: string }[];
  sortFieldId?: string | null;
  sortDirection?: "asc" | "desc";
}) {
  await connectToDatabase();
  const table = await DataTable.findById(objectId(tableId, "table"));
  if (!table) throw new ApiError("Table not found.", 404);
  validateViewFields(input.filters ?? [], input.sortFieldId ?? null, table.fields);
  table.views.push({
    id: makeId(),
    name: requireName(input.name),
    filters: input.filters ?? [],
    sortFieldId: input.sortFieldId ?? null,
    sortDirection: input.sortDirection ?? "asc",
  });
  await table.save();
  return getTable(tableId);
}

export async function renameView(tableId: string, viewId: string, name: string) {
  await connectToDatabase();
  const table = await DataTable.findById(objectId(tableId, "table"));
  if (!table) throw new ApiError("Table not found.", 404);
  const view = table.views.find((item) => item.id === viewId);
  if (!view) throw new ApiError("View not found.", 404);
  view.name = requireName(name);
  await table.save();
  return getTable(tableId);
}

export async function deleteView(tableId: string, viewId: string) {
  await connectToDatabase();
  const table = await DataTable.findById(objectId(tableId, "table"));
  if (!table) throw new ApiError("Table not found.", 404);
  if (!table.views.some((item) => item.id === viewId)) throw new ApiError("View not found.", 404);
  if (table.views.length < 2) throw new ApiError("Keep at least one saved view.");
  table.views = table.views.filter((item) => item.id !== viewId) as typeof table.views;
  await table.save();
  return getTable(tableId);
}
