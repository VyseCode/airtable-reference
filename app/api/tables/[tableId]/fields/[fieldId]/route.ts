import { NextResponse } from "next/server";
import { readBody, withApiErrors } from "@/lib/api";
import { deleteField, updateField } from "@/lib/data-service";
import { createFieldSchema } from "@/lib/validation";

type RouteContext = { params: Promise<{ tableId: string; fieldId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  return withApiErrors(async () => {
    const [{ tableId, fieldId }, body] = await Promise.all([
      context.params,
      readBody(request, createFieldSchema),
    ]);
    return NextResponse.json(await updateField(tableId, fieldId, body));
  });
}

export async function DELETE(_request: Request, context: RouteContext) {
  return withApiErrors(async () => {
    const { tableId, fieldId } = await context.params;
    return NextResponse.json(await deleteField(tableId, fieldId));
  });
}
