import { NextResponse } from "next/server";
import { readBody, withApiErrors } from "@/lib/api";
import { addView } from "@/lib/data-service";
import { createViewSchema } from "@/lib/validation";

type RouteContext = { params: Promise<{ tableId: string }> };

export async function POST(request: Request, context: RouteContext) {
  return withApiErrors(async () => {
    const [{ tableId }, body] = await Promise.all([
      context.params,
      readBody(request, createViewSchema),
    ]);
    return NextResponse.json(await addView(tableId, body), { status: 201 });
  });
}
