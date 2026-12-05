import { NextResponse } from "next/server";
import { readBody, withApiErrors } from "@/lib/api";
import { createTable } from "@/lib/data-service";
import { createTableSchema } from "@/lib/validation";

type RouteContext = { params: Promise<{ baseId: string }> };

export async function POST(request: Request, context: RouteContext) {
  return withApiErrors(async () => {
    const [{ baseId }, body] = await Promise.all([
      context.params,
      readBody(request, createTableSchema),
    ]);
    return NextResponse.json(await createTable(baseId, body.name), { status: 201 });
  });
}
