import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { authorizeRedirect, requestOrigin } from "@/lib/mcpOAuth";
import { issueMcpCode, loadAuthorizeRequest } from "@/lib/mcpOAuthStore";

const NO_STORE = { "Cache-Control": "no-store" };

/** 管理员在 /admin/connect 上点了允许或拒绝；返回要跳回助手的地址 */
export async function POST(request: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "未授权" }, { status: 401, headers: NO_STORE });
  }
  // 只收 JSON：跨源页面发 JSON 必须先过 CORS 预检，SameSite=Lax 拦不住的同站子域也就无法代点「允许」
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return NextResponse.json({ error: "请求无效" }, { status: 415, headers: NO_STORE });
  }
  const body = (await request.json().catch(() => null)) as { query?: unknown; approve?: unknown } | null;
  if (typeof body?.query !== "string" || typeof body.approve !== "boolean") {
    return NextResponse.json({ error: "请求无效" }, { status: 400, headers: NO_STORE });
  }
  const origin = requestOrigin(request.headers);
  const check = await loadAuthorizeRequest(new URLSearchParams(body.query), origin);
  if (check.kind === "invalid") {
    return NextResponse.json({ error: "请求无效" }, { status: 400, headers: NO_STORE });
  }
  if (check.kind === "rejected") {
    return NextResponse.json({ redirectTo: check.redirectTo }, { headers: NO_STORE });
  }
  const result = body.approve ? { code: await issueMcpCode(check) } : { error: "access_denied" };
  return NextResponse.json(
    { redirectTo: authorizeRedirect(check.redirectUri, origin, check.state, result) },
    { headers: NO_STORE }
  );
}
