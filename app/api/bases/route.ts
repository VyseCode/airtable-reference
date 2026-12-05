import { NextResponse } from "next/server";
import { readBody, withApiErrors } from "@/lib/api";
import { createBase } from "@/lib/data-service";
import { createBaseSchema } from "@/lib/validation";

export async function POST(request: Request) {
  return withApiErrors(async () => {
    const body = await readBody(request, createBaseSchema);
    return NextResponse.json(await createBase(body.workspaceId, body.name), { status: 201 });
  });
}
