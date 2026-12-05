import { NextResponse } from "next/server";
import { readBody, withApiErrors } from "@/lib/api";
import { deleteTable, getTable, renameTable } from "@/lib/data-service";
import { renameSchema } from "@/lib/validation";

type RouteContext = { params: Promise<{ tableId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  return withApiErrors(async () => {
    const { tableId } = await context.params;
    return NextResponse.json(await getTable(tableId));
  });
}

export async function PATCH(request: Request, context: RouteContext) {
  return withApiErrors(async () => {
    const [{ tableId }, body] = await Promise.all([
      context.params,
      readBody(request, renameSchema),
    ]);
    return NextResponse.json(await renameTable(tableId, body.name));
  });
}

export async function DELETE(_request: Request, context: RouteContext) {
  return withApiErrors(async () => {
    const { tableId } = await context.params;
    return NextResponse.json(await deleteTable(tableId));
  });
}
