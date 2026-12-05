import { NextResponse } from "next/server";
import { readBody, withApiErrors } from "@/lib/api";
import { addField } from "@/lib/data-service";
import { createFieldSchema } from "@/lib/validation";

type RouteContext = { params: Promise<{ tableId: string }> };

export async function POST(request: Request, context: RouteContext) {
  return withApiErrors(async () => {
    const [{ tableId }, body] = await Promise.all([
      context.params,
      readBody(request, createFieldSchema),
    ]);
    return NextResponse.json(await addField(tableId, body), { status: 201 });
  });
}
