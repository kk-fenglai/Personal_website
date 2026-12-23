import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { listMcpConnections } from "@/lib/mcpOAuthStore";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "未授权" }, { status: 401, headers: NO_STORE });
  }
  return NextResponse.json(await listMcpConnections(), { headers: NO_STORE });
}
