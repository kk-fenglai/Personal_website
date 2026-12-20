import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { parseMcpKeyName } from "@/lib/mcpApiKey";
import { createMcpApiKey, listMcpApiKeys } from "@/lib/mcpApiKeyStore";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "未授权" }, { status: 401, headers: NO_STORE });
  }
  return NextResponse.json(await listMcpApiKeys(), { headers: NO_STORE });
}

export async function POST(request: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "未授权" }, { status: 401, headers: NO_STORE });
  }
  const body = (await request.json().catch(() => ({}))) as { name?: unknown };
  const name = parseMcpKeyName(body.name);
  if (!name.ok) {
    return NextResponse.json({ error: name.error }, { status: 400, headers: NO_STORE });
  }
  return NextResponse.json(await createMcpApiKey(name.value), { headers: NO_STORE });
}
