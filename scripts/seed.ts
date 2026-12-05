import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { Base } from "@/models/Base";
import { DataRecord } from "@/models/DataRecord";
import { DataTable, type FieldDocument } from "@/models/DataTable";
import { Workspace } from "@/models/Workspace";
import type { FieldType } from "@/lib/types";

type FieldSeed = { name: string; type: FieldType; options?: string[]; width?: number };
type RecordSeed = { key: string; values: Record<string, unknown> };

function id() {
  return new mongoose.Types.ObjectId().toString();
}

function fields(items: FieldSeed[]): FieldDocument[] {
  return items.map((field) => ({
    id: id(),
    name: field.name,
    type: field.type,
    options: field.options ?? [],
    width: field.width ?? (field.name === "Name" ? 230 : 170),
  }));
}

async function seedTable(
  baseId: mongoose.Types.ObjectId,
  name: string,
  fieldSeeds: FieldSeed[],
  records: RecordSeed[],
) {
  const fieldDefaults = fields(fieldSeeds);
  const table = await DataTable.findOneAndUpdate(
    { baseId, name },
    {
      $setOnInsert: {
        baseId,
        name,
        fields: fieldDefaults,
        views: [{
          id: id(),
          name: "Grid view",
          filters: [],
          sortFieldId: null,
          sortDirection: "asc",
        }],
      },
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );
  const fieldIds = new Map(table.fields.map((field) => [field.name, field.id]));
  for (const record of records) {
    const values: Record<string, unknown> = {};
    for (const [fieldName, value] of Object.entries(record.values)) {
      const fieldId = fieldIds.get(fieldName);
      if (fieldId) values[fieldId] = value;
    }
    await DataRecord.updateOne(
      { seedKey: `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}:${record.key}` },
      {
        $setOnInsert: {
          tableId: table._id,
          seedKey: `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}:${record.key}`,
          values,
        },
      },
      { upsert: true },
    );
  }
  console.log(`  ${name}: ${records.length} idempotent record upserts`);
}

async function main() {
  await connectToDatabase();

  const workspace = await Workspace.findOneAndUpdate(
    { slug: "northstar-studio" },
    { $setOnInsert: { name: "Northstar Studio", slug: "northstar-studio" } },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );

  const productBase = await Base.findOneAndUpdate(
    { workspaceId: workspace._id, name: "Product launch" },
    { $setOnInsert: { workspaceId: workspace._id, name: "Product launch", color: "#8573e8" } },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );
  console.log("Seeded Product launch base:");

  await seedTable(productBase._id, "Projects", [
    { name: "Name", type: "text", width: 250 },
    { name: "Owner", type: "text", width: 155 },
    { name: "Status", type: "singleSelect", options: ["Not started", "In progress", "In review", "Done"], width: 145 },
    { name: "Priority", type: "singleSelect", options: ["High", "Medium", "Low"], width: 125 },
    { name: "Due date", type: "date", width: 150 },
    { name: "Budget", type: "number", width: 130 },
    { name: "Approved", type: "checkbox", width: 105 },
  ], [
    { key: "atlas-refresh", values: { Name: "Atlas website refresh", Owner: "Maya Chen", Status: "In progress", Priority: "High", "Due date": "2027-01-22", Budget: 42000, Approved: true } },
    { key: "onboarding", values: { Name: "Customer onboarding flow", Owner: "Jordan Lee", Status: "In review", Priority: "High", "Due date": "2027-01-16", Budget: 18500, Approved: true } },
    { key: "launch-kit", values: { Name: "Spring launch kit", Owner: "Priya Shah", Status: "Not started", Priority: "Medium", "Due date": "2027-02-08", Budget: 12600, Approved: false } },
    { key: "research", values: { Name: "Audience research sprint", Owner: "Diego Alvarez", Status: "Done", Priority: "Medium", "Due date": "2026-12-18", Budget: 9600, Approved: true } },
    { key: "pricing", values: { Name: "Pricing page experiment", Owner: "Maya Chen", Status: "In progress", Priority: "Low", "Due date": "2027-02-14", Budget: 7400, Approved: false } },
    { key: "press", values: { Name: "Press & partner preview", Owner: "Ava Wilson", Status: "Not started", Priority: "High", "Due date": "2027-01-29", Budget: 15300, Approved: false } },
    { key: "analytics", values: { Name: "Launch analytics dashboard", Owner: "Jordan Lee", Status: "In review", Priority: "Low", "Due date": "2027-01-19", Budget: 11200, Approved: true } },
    { key: "feedback", values: { Name: "Early access feedback loop", Owner: "Priya Shah", Status: "In progress", Priority: "Medium", "Due date": "2027-02-02", Budget: 5800, Approved: false } },
  ]);

  await seedTable(productBase._id, "Campaigns", [
    { name: "Name", type: "text", width: 235 },
    { name: "Channel", type: "singleSelect", options: ["Email", "Social", "Events", "Partnerships"], width: 145 },
    { name: "Status", type: "singleSelect", options: ["Draft", "Planned", "Active", "Complete"], width: 130 },
    { name: "Start date", type: "date", width: 150 },
    { name: "Budget", type: "number", width: 125 },
    { name: "Leads", type: "number", width: 100 },
    { name: "Active", type: "checkbox", width: 95 },
  ], [
    { key: "field-notes", values: { Name: "The Field Notes newsletter", Channel: "Email", Status: "Active", "Start date": "2026-12-01", Budget: 4800, Leads: 284, Active: true } },
    { key: "winter-social", values: { Name: "Winter studio stories", Channel: "Social", Status: "Active", "Start date": "2026-11-18", Budget: 7200, Leads: 196, Active: true } },
    { key: "maker-night", values: { Name: "Maker night open house", Channel: "Events", Status: "Planned", "Start date": "2027-01-28", Budget: 5600, Leads: 0, Active: false } },
    { key: "partner-demo", values: { Name: "Partner product walkthrough", Channel: "Partnerships", Status: "Draft", "Start date": "2027-02-10", Budget: 3500, Leads: 0, Active: false } },
    { key: "welcome-sequence", values: { Name: "A warmer welcome sequence", Channel: "Email", Status: "Complete", "Start date": "2026-10-12", Budget: 2600, Leads: 438, Active: false } },
  ]);

  await seedTable(productBase._id, "Contacts", [
    { name: "Name", type: "text", width: 175 },
    { name: "Company", type: "text", width: 175 },
    { name: "Email", type: "text", width: 225 },
    { name: "Lifecycle", type: "singleSelect", options: ["Lead", "Prospect", "Customer", "Partner"], width: 135 },
    { name: "Last contacted", type: "date", width: 150 },
    { name: "Score", type: "number", width: 90 },
    { name: "VIP", type: "checkbox", width: 80 },
  ], [
    { key: "elena", values: { Name: "Elena Park", Company: "Morrow & Co.", Email: "elena@morrow.co", Lifecycle: "Customer", "Last contacted": "2026-12-02", Score: 94, VIP: true } },
    { key: "marcus", values: { Name: "Marcus Reed", Company: "Common Ground", Email: "marcus@commonground.io", Lifecycle: "Prospect", "Last contacted": "2026-11-29", Score: 82, VIP: false } },
    { key: "noor", values: { Name: "Noor Ibrahim", Company: "Sunday Supply", Email: "noor@sundaysupply.com", Lifecycle: "Partner", "Last contacted": "2026-12-03", Score: 91, VIP: true } },
    { key: "ben", values: { Name: "Ben Fletcher", Company: "Tandem Works", Email: "ben@tandemworks.com", Lifecycle: "Lead", "Last contacted": "2026-11-20", Score: 58, VIP: false } },
    { key: "grace", values: { Name: "Grace Okafor", Company: "Morrow & Co.", Email: "grace@morrow.co", Lifecycle: "Customer", "Last contacted": "2026-12-04", Score: 97, VIP: true } },
  ]);

  const opsBase = await Base.findOneAndUpdate(
    { workspaceId: workspace._id, name: "Team operations" },
    { $setOnInsert: { workspaceId: workspace._id, name: "Team operations", color: "#4c9f8c" } },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );
  console.log("Seeded Team operations base:");
  await seedTable(opsBase._id, "Initiatives", [
    { name: "Name", type: "text", width: 240 },
    { name: "Lead", type: "text", width: 150 },
    { name: "Status", type: "singleSelect", options: ["Planned", "In progress", "Complete"], width: 140 },
    { name: "Quarter", type: "singleSelect", options: ["Q4 2026", "Q1 2027", "Q2 2027"], width: 125 },
    { name: "Due date", type: "date", width: 150 },
    { name: "On track", type: "checkbox", width: 100 },
  ], [
    { key: "handbook", values: { Name: "Refresh the team handbook", Lead: "Ava Wilson", Status: "In progress", Quarter: "Q4 2026", "Due date": "2026-12-19", "On track": true } },
    { key: "studio", values: { Name: "Studio planning day", Lead: "Maya Chen", Status: "Planned", Quarter: "Q1 2027", "Due date": "2027-01-12", "On track": true } },
    { key: "on-call", values: { Name: "Create an on-call rotation", Lead: "Diego Alvarez", Status: "Complete", Quarter: "Q4 2026", "Due date": "2026-12-05", "On track": true } },
  ]);
  await seedTable(opsBase._id, "Team", [
    { name: "Name", type: "text", width: 180 },
    { name: "Role", type: "text", width: 180 },
    { name: "Department", type: "singleSelect", options: ["Design", "Engineering", "Growth", "Operations"], width: 150 },
    { name: "Start date", type: "date", width: 145 },
    { name: "Remote", type: "checkbox", width: 100 },
  ], [
    { key: "maya", values: { Name: "Maya Chen", Role: "Product designer", Department: "Design", "Start date": "2023-04-10", Remote: true } },
    { key: "jordan", values: { Name: "Jordan Lee", Role: "Frontend engineer", Department: "Engineering", "Start date": "2022-08-22", Remote: false } },
    { key: "priya", values: { Name: "Priya Shah", Role: "Growth strategist", Department: "Growth", "Start date": "2024-02-05", Remote: true } },
    { key: "diego", values: { Name: "Diego Alvarez", Role: "Operations lead", Department: "Operations", "Start date": "2021-11-15", Remote: true } },
  ]);

  console.log(`\nSeed complete. Database: ${mongoose.connection.name}. No collections were cleared.`);
}

main()
  .catch((error: unknown) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
