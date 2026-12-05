export type FieldType = "text" | "number" | "singleSelect" | "date" | "checkbox";

export interface Field {
  id: string;
  name: string;
  type: FieldType;
  options: string[];
  width: number;
}

export interface ViewFilter {
  fieldId: string;
  value: string;
}

export interface SavedView {
  id: string;
  name: string;
  filters: ViewFilter[];
  sortFieldId: string | null;
  sortDirection: "asc" | "desc";
}

export interface BaseSummary {
  id: string;
  workspaceId: string;
  name: string;
  color: string;
  tableCount: number;
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  bases: BaseSummary[];
}

export interface TableSummary {
  id: string;
  baseId: string;
  name: string;
  fields: Field[];
  views: SavedView[];
  recordCount?: number;
}

export interface GridRecord {
  id: string;
  values: Record<string, unknown>;
}

export interface TableData extends TableSummary {
  records: GridRecord[];
}

export interface BaseData extends BaseSummary {
  tables: TableSummary[];
}
