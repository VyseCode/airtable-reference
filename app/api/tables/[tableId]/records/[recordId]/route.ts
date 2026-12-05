import { NextResponse } from "next/server";
import { readBody, withApiErrors } from "@/lib/api";
import { deleteRecord, updateRecord } from "@/lib/data-service";
import { updateRecordSchema } from "@/lib/validation";

type RouteContext = { params: Promise<{ tableId: string; recordId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  return withApiErrors(async () => {
    const [{ tableId, recordId }, body] = await Promise.all([
      context.params,
      readBody(request, updateRecordSchema),
    ]);
    return NextResponse.json(await updateRecord(tableId, recordId, body.fieldId, body.value));
  });
}

export async function DELETE(_request: Request, context: RouteContext) {
  return withApiErrors(async () => {
    const { tableId, recordId } = await context.params;
    return NextResponse.json(await deleteRecord(tableId, recordId));
  });
}
