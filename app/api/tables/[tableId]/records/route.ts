import { NextResponse } from "next/server";
import { withApiErrors } from "@/lib/api";
import { createRecord } from "@/lib/data-service";

type RouteContext = { params: Promise<{ tableId: string }> };

export async function POST(_request: Request, context: RouteContext) {
  return withApiErrors(async () => {
    const { tableId } = await context.params;
    return NextResponse.json(await createRecord(tableId), { status: 201 });
  });
}
