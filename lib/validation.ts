import { z } from "zod";

const name = z.string().trim().min(1, "Enter a name").max(80);

export const createWorkspaceSchema = z.object({ name });
export const createBaseSchema = z.object({
  workspaceId: z.string().min(1),
  name,
});
export const renameSchema = z.object({ name });
export const createTableSchema = z.object({ name });

export const fieldTypeSchema = z.enum([
  "text",
  "number",
  "singleSelect",
  "date",
  "checkbox",
]);

export const createFieldSchema = z.object({
  name: z.string().trim().min(1).max(60),
  type: fieldTypeSchema,
  options: z.array(z.string().trim().min(1).max(40)).max(20).optional().default([]),
});

export const updateRecordSchema = z.object({
  fieldId: z.string().min(1),
  value: z.unknown(),
});

const viewFilterSchema = z.object({
  fieldId: z.string().min(1),
  value: z.string().max(200),
});

export const createViewSchema = z.object({
  name: z.string().trim().min(1).max(60),
  filters: z.array(viewFilterSchema).max(10).optional().default([]),
  sortFieldId: z.string().nullable().optional().default(null),
  sortDirection: z.enum(["asc", "desc"]).optional().default("asc"),
});
