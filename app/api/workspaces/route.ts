import { NextResponse } from "next/server";
import { readBody, withApiErrors } from "@/lib/api";
import { createWorkspace, listWorkspaces } from "@/lib/data-service";
import { createWorkspaceSchema } from "@/lib/validation";

export async function GET() {
  return withApiErrors(async () => NextResponse.json(await listWorkspaces()));
}

export async function POST(request: Request) {
  return withApiErrors(async () => {
    const body = await readBody(request, createWorkspaceSchema);
    return NextResponse.json(await createWorkspace(body.name), { status: 201 });
  });
}
