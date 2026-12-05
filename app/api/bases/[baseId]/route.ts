import { NextResponse } from "next/server";
import { readBody, withApiErrors } from "@/lib/api";
import { deleteBase, getBase, renameBase } from "@/lib/data-service";
import { renameSchema } from "@/lib/validation";

type RouteContext = { params: Promise<{ baseId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  return withApiErrors(async () => {
    const { baseId } = await context.params;
    return NextResponse.json(await getBase(baseId));
  });
}

export async function PATCH(request: Request, context: RouteContext) {
  return withApiErrors(async () => {
    const [{ baseId }, body] = await Promise.all([
      context.params,
      readBody(request, renameSchema),
    ]);
    return NextResponse.json(await renameBase(baseId, body.name));
  });
}

export async function DELETE(_request: Request, context: RouteContext) {
  return withApiErrors(async () => {
    const { baseId } = await context.params;
    return NextResponse.json(await deleteBase(baseId));
  });
}
