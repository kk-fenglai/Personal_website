import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { approveAccessRequest } from "@/lib/accessRequestStore";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await isAdmin();
  if (!admin) {
    return NextResponse.json({ error: "未授权" }, { status: 401 });
  }

  const { id } = await params;
  const approved = await approveAccessRequest(id);
  if (!approved) {
    return NextResponse.json({ error: "未找到" }, { status: 404 });
  }
  return NextResponse.json({ success: true, token: approved.token, name: approved.name });
}
