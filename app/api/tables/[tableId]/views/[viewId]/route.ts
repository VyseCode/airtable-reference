import { NextResponse } from "next/server";
import { readBody, withApiErrors } from "@/lib/api";
import { deleteView, renameView } from "@/lib/data-service";
import { renameSchema } from "@/lib/validation";

type RouteContext = { params: Promise<{ tableId: string; viewId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  return withApiErrors(async () => {
    const [{ tableId, viewId }, body] = await Promise.all([
      context.params,
      readBody(request, renameSchema),
    ]);
    return NextResponse.json(await renameView(tableId, viewId, body.name));
  });
}

export async function DELETE(_request: Request, context: RouteContext) {
  return withApiErrors(async () => {
    const { tableId, viewId } = await context.params;
    return NextResponse.json(await deleteView(tableId, viewId));
  });
}
