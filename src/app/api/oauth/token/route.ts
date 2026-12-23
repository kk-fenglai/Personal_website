import { ACCESS_TOKEN_TTL_SECONDS, clientCredentials } from "@/lib/mcpOAuth";
import { authenticateMcpClient, redeemMcpCode, refreshMcpGrant } from "@/lib/mcpOAuthStore";

const NO_STORE = { "Cache-Control": "no-store" };

function oauthError(error: string, status = 400) {
  const headers = new Headers(NO_STORE);
  if (status === 401) headers.set("WWW-Authenticate", 'Basic realm="mcp"');
  return Response.json({ error }, { status, headers });
}

export async function POST(request: Request) {
  const form = new URLSearchParams(await request.text());
  const credentials = clientCredentials(request.headers.get("authorization"), form);
  if (!credentials || !(await authenticateMcpClient(credentials.id, credentials.secret))) {
    return oauthError("invalid_client", 401);
  }

  const redeem = () => {
    const code = form.get("code");
    const redirectUri = form.get("redirect_uri");
    const verifier = form.get("code_verifier");
    if (!code || !verifier) return "invalid_request" as const;
    return redeemMcpCode({ code, redirectUri, verifier, clientId: credentials.id });
  };
  const refresh = () => {
    const refreshToken = form.get("refresh_token");
    return refreshToken ? refreshMcpGrant(refreshToken, credentials.id) : ("invalid_request" as const);
  };

  const grantType = form.get("grant_type");
  if (grantType !== "authorization_code" && grantType !== "refresh_token") {
    return oauthError("unsupported_grant_type");
  }
  const tokens = await (grantType === "authorization_code" ? redeem() : refresh());
  if (tokens === "invalid_request") return oauthError(tokens);
  if (!tokens) return oauthError("invalid_grant");
  return Response.json(
    {
      access_token: tokens.accessToken,
      token_type: "Bearer",
      expires_in: ACCESS_TOKEN_TTL_SECONDS,
      refresh_token: tokens.refreshToken,
    },
    { headers: NO_STORE }
  );
}
