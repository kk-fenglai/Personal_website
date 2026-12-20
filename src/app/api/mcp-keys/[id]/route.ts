import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { deleteMcpApiKey } from "@/lib/mcpApiKeyStore";

const NO_STORE = { "Cache-Control": "no-store" };

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "未授权" }, { status: 401, headers: NO_STORE });
  }
  const { id } = await params;
  if (!(await deleteMcpApiKey(id))) {
    return NextResponse.json({ error: "密钥不存在" }, { status: 404, headers: NO_STORE });
  }
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
