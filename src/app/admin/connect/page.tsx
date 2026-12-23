import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { requestOrigin } from "@/lib/mcpOAuth";
import { loadAuthorizeRequest } from "@/lib/mcpOAuthStore";
import { ConnectInvalid, ConnectView } from "./ConnectView";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** OAuth 授权页：ChatGPT、Muse 等助手把管理员带到这里确认连接 */
export default async function ConnectPage({ searchParams }: { searchParams: SearchParams }) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    for (const item of [value ?? []].flat()) params.append(key, item);
  }
  const check = await loadAuthorizeRequest(params, requestOrigin(await headers()));
  const admin = await isAdmin();
  // 任何人都能注册回调地址，所以只为管理员自动跳转，免得本站被当成钓鱼链接的跳板
  if (check.kind === "invalid" || (check.kind === "rejected" && !admin)) return <ConnectInvalid />;
  if (check.kind === "rejected") redirect(check.redirectTo);
  return (
    <ConnectView
      clientName={check.client.name}
      redirectHost={new URL(check.redirectUri).host}
      query={params.toString()}
      initialIsAdmin={admin}
    />
  );
}
