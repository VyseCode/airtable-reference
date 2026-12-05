# Fieldnote

Fieldnote is a local-first, Airtable-inspired reference app for organizing team work in editable tables. It uses an original wordmark and locally generated UI; there are no external asset or API dependencies.

## What’s included

- Workspace and base pickers, with workspace/base creation and base rename/delete.
- A seeded `Product launch` base with Projects, Campaigns, and Contacts tables, plus a `Team operations` base with Initiatives and Team tables.
- Grid records with inline editing for text, number, single-select, date, and checkbox fields.
- Add, rename, and delete fields and records; create, rename, and delete tables.
- Sort columns, filter multiple fields, search records, and save view snapshots with their current filters and sort.
- Responsive layouts, loading/empty/error feedback, and accessible keyboard controls.
- MongoDB persistence through Mongoose and validated JSON API routes.

## Run locally

Requirements: Node.js 22+, npm, and MongoDB running locally.

```bash
npm install
cp .env.example .env.local
npm run seed
npm run dev
```

The development server binds to `127.0.0.1:4000`. For production:

```bash
npm run build
npm run start
```

`npm run start` also binds to `127.0.0.1:4000`.

## Environment

| Variable | Default | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/airtable_ref` | MongoDB connection string. |

Use a separate database for any integration checks, for example `mongodb://127.0.0.1:27017/airtable_ref_test`.

## Seed data

```bash
npm run seed
```

The seed command uses stable upsert keys and `$setOnInsert`; it does not drop a database, clear a collection, or overwrite existing records. Re-running it is safe. Seeded records use stable `seedKey` values so later runs do not duplicate them. Existing records remain user-editable.

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Workspace landing page and first-base selection. |
| `/base/[baseId]/table/[tableId]` | Editable table, views, filters, and sorting. |
| `GET, POST /api/workspaces` | List or create workspaces. |
| `POST /api/bases` | Create a base in a workspace. |
| `GET, PATCH, DELETE /api/bases/[baseId]` | Read or manage a base. |
| `POST /api/bases/[baseId]/tables` | Add a table. |
| `GET, PATCH, DELETE /api/tables/[tableId]` | Read or manage a table. |
| `POST /api/tables/[tableId]/fields` | Add a field. |
| `PATCH, DELETE /api/tables/[tableId]/fields/[fieldId]` | Edit or remove a field. |
| `POST /api/tables/[tableId]/records` | Add a record. |
| `PATCH, DELETE /api/tables/[tableId]/records/[recordId]` | Edit a cell or remove a record. |
| `POST /api/tables/[tableId]/views` | Save the current view settings. |
| `PATCH, DELETE /api/tables/[tableId]/views/[viewId]` | Rename or remove a saved view. |

## Architecture

- `models/` defines Workspace, Base, DataTable, and DataRecord MongoDB collections.
- `lib/db.ts` caches both the established Mongoose connection and its pending promise across local hot reloads.
- `lib/validation.ts` holds Zod request schemas; `lib/data-service.ts` owns persistence, serialization, and cascade operations.
- `app/api/**/route.ts` handlers remain small and delegate to the service layer through shared error handling.
- `components/WorkspaceApp.tsx` is the client workspace surface; route pages and the root layout remain server-rendered boundaries.
- `scripts/seed.ts` inserts example data without destructive collection operations.

## Limitations

- This is a local reference app, not an Airtable clone: there is no authentication, collaboration, permissions, import/export, or hosted sync.
- Views save a filter/sort snapshot; filter evaluation and sorting currently happen in the browser.
- Record values are stored as flexible document data, so changing a field’s type does not migrate historical values.
- Cascade deletes are sequential operations rather than MongoDB transactions, to support a standalone local MongoDB server.
- Workspace membership and the account chip are illustrative only; the app is intended for a single local user.
