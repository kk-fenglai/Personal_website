import { createHash, createHmac, randomBytes } from "crypto";

export const MCP_PATH = "/api/mcp";
export const ACCESS_TOKEN_TTL_SECONDS = 60 * 60;
export const CODE_TTL_MS = 5 * 60 * 1000;
export const REFRESH_RETRY_MS = 60 * 1000;

const CLIENT_NAME_MAX = 100;
const REDIRECT_URIS_MAX = 10;
const REDIRECT_URI_LENGTH_MAX = 2048;
const AUTH_METHODS = ["none", "client_secret_post", "client_secret_basic"] as const;
type AuthMethod = (typeof AUTH_METHODS)[number];

const TOKEN_PREFIX = { access: "pwo_", refresh: "pwr_", code: "pwc_", secret: "pws_" } as const;

export function generateOAuthToken(kind: keyof typeof TOKEN_PREFIX): string {
  return `${TOKEN_PREFIX[kind]}${randomBytes(32).toString("base64url")}`;
}

/** 同一个旧刷新令牌加同一个种子总是得到同一对新令牌；只拿到其中一样则算不出来 */
export function rotateTokens(refreshToken: string, seed: string) {
  const derive = (kind: "access" | "refresh") =>
    `${TOKEN_PREFIX[kind]}${createHmac("sha256", seed).update(`${kind}:${refreshToken}`).digest("base64url")}`;
  return { accessToken: derive("access"), refreshToken: derive("refresh") };
}

export function hashOAuthToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function matchesCodeChallenge(verifier: string, challenge: string): boolean {
  return createHash("sha256").update(verifier).digest("base64url") === challenge;
}

const isLoopback = (hostname: string) => ["localhost", "127.0.0.1", "[::1]"].includes(hostname);

/** 助手实际访问的站点地址。不看 x-forwarded-proto：代理没带时 Next 会自己填成 http，而助手只接受 https */
export function requestOrigin(headers: Headers): string {
  const first = (name: string) => headers.get(name)?.split(",")[0].trim();
  const host = first("x-forwarded-host") || first("host") || "localhost";
  const proto = isLoopback(host.replace(/:\d+$/, "")) ? "http" : "https";
  return `${proto}://${host}`;
}

export function protectedResourceMetadata(origin: string) {
  return {
    resource: `${origin}${MCP_PATH}`,
    authorization_servers: [origin],
    bearer_methods_supported: ["header"],
  };
}

export function authorizationServerMetadata(origin: string) {
  return {
    issuer: origin,
    authorization_endpoint: `${origin}/admin/connect`,
    token_endpoint: `${origin}/api/oauth/token`,
    registration_endpoint: `${origin}/api/oauth/register`,
    response_types_supported: ["code"],
    response_modes_supported: ["query"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: AUTH_METHODS,
    authorization_response_iss_parameter_supported: true,
  };
}

export function mcpAuthChallenge(origin: string, tokenPresented: boolean): string {
  const metadata = `resource_metadata="${origin}/.well-known/oauth-protected-resource${MCP_PATH}"`;
  return `Bearer realm="mcp", ${metadata}${tokenPresented ? ', error="invalid_token"' : ""}`;
}

function isAllowedRedirectUri(input: unknown): input is string {
  if (typeof input !== "string" || input.length > REDIRECT_URI_LENGTH_MAX) return false;
  if (!URL.canParse(input)) return false;
  const url = new URL(input);
  if (url.hash || url.username || url.password) return false;
  return url.protocol === "https:" || (url.protocol === "http:" && isLoopback(url.hostname));
}

export type ClientRegistration = { name: string; redirectUris: string[]; authMethod: AuthMethod };

export type OAuthError = { error: string; description: string };

export function parseClientRegistration(
  body: unknown
): { ok: true; value: ClientRegistration } | ({ ok: false } & OAuthError) {
  const input = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const uris = input.redirect_uris;
  if (
    !Array.isArray(uris) ||
    uris.length === 0 ||
    uris.length > REDIRECT_URIS_MAX ||
    !uris.every(isAllowedRedirectUri)
  ) {
    return {
      ok: false,
      error: "invalid_redirect_uri",
      description: `redirect_uris must list 1 to ${REDIRECT_URIS_MAX} https or loopback URLs without fragments`,
    };
  }
  // RFC 7591：未指定时默认 client_secret_basic
  const authMethod = AUTH_METHODS.find((m) => m === (input.token_endpoint_auth_method ?? "client_secret_basic"));
  if (!authMethod) {
    return {
      ok: false,
      error: "invalid_client_metadata",
      description: `token_endpoint_auth_method must be one of ${AUTH_METHODS.join(", ")}`,
    };
  }
  const name = typeof input.client_name === "string" ? input.client_name.trim() : "";
  return {
    ok: true,
    value: {
      name: name.slice(0, CLIENT_NAME_MAX) || new URL(uris[0]).host,
      redirectUris: uris,
      authMethod,
    },
  };
}

function isOwnResource(resource: string, origin: string): boolean {
  return URL.canParse(resource) && new URL(resource).origin === new URL(origin).origin;
}

/** 回调地址；iss 让客户端确认响应来自本站（RFC 9207） */
export function authorizeRedirect(
  redirectUri: string,
  origin: string,
  state: string | null,
  result: { code: string } | { error: string }
): string {
  const url = new URL(redirectUri);
  for (const [key, value] of Object.entries(result)) url.searchParams.set(key, value);
  if (state !== null) url.searchParams.set("state", state);
  url.searchParams.set("iss", origin);
  return url.toString();
}

export type RegisteredClient = { id: string; name: string; redirectUris: string[] };

export type AuthorizeCheck =
  /** 回调地址不可信，只能把错误显示在本站 */
  | { kind: "invalid" }
  | { kind: "rejected"; redirectTo: string }
  | { kind: "ok"; client: RegisteredClient; redirectUri: string; codeChallenge: string; state: string | null };

export function checkAuthorizeRequest(
  params: URLSearchParams,
  client: RegisteredClient | null,
  origin: string
): AuthorizeCheck {
  const redirectUri = params.get("redirect_uri");
  if (!client || !redirectUri || !client.redirectUris.includes(redirectUri)) return { kind: "invalid" };

  const state = params.get("state");
  const reject = (error: string): AuthorizeCheck => ({
    kind: "rejected",
    redirectTo: authorizeRedirect(redirectUri, origin, state, { error }),
  });
  if (params.get("response_type") !== "code") return reject("unsupported_response_type");
  const codeChallenge = params.get("code_challenge");
  if (!codeChallenge || params.get("code_challenge_method") !== "S256") return reject("invalid_request");
  if (!params.getAll("resource").every((r) => isOwnResource(r, origin))) return reject("invalid_target");
  return { kind: "ok", client, redirectUri, codeChallenge, state };
}

/** 从 Basic 头或表单里取客户端凭据 */
export function clientCredentials(
  authorization: string | null,
  form: URLSearchParams
): { id: string; secret: string | null } | null {
  const basic = authorization?.match(/^Basic\s+(\S+)\s*$/i)?.[1];
  if (basic) {
    const [id, secret] = Buffer.from(basic, "base64").toString("utf8").split(":");
    try {
      return id && secret ? { id: decodeURIComponent(id), secret: decodeURIComponent(secret) } : null;
    } catch {
      return null;
    }
  }
  const id = form.get("client_id");
  return id ? { id, secret: form.get("client_secret") } : null;
}
