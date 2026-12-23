import { test } from "node:test";
import assert from "node:assert/strict";
import {
  authorizationServerMetadata,
  checkAuthorizeRequest,
  clientCredentials,
  matchesCodeChallenge,
  mcpAuthChallenge,
  parseClientRegistration,
  protectedResourceMetadata,
  requestOrigin,
  rotateTokens,
} from "../mcpOAuth";

const ORIGIN = "https://site.example";
const CALLBACK = "https://chatgpt.com/connector_platform_oauth_redirect";
const client = { id: "c1", name: "ChatGPT", redirectUris: [CALLBACK] };
const authorizeParams = (overrides: Record<string, string> = {}) =>
  new URLSearchParams({
    response_type: "code",
    client_id: "c1",
    redirect_uri: CALLBACK,
    code_challenge: "abc",
    code_challenge_method: "S256",
    state: "s1",
    resource: `${ORIGIN}/api/mcp`,
    ...overrides,
  });

test("requestOrigin prefers the proxy's public host", () => {
  assert.equal(
    requestOrigin(new Headers({ host: "10.0.0.1:3000", "x-forwarded-host": "site.example", "x-forwarded-proto": "http" })),
    ORIGIN
  );
  assert.equal(requestOrigin(new Headers({ host: "localhost:3000" })), "http://localhost:3000");
  assert.equal(requestOrigin(new Headers({ host: "site.example" })), ORIGIN);
});

test("discovery documents agree on the issuer and require S256", () => {
  const server = authorizationServerMetadata(ORIGIN);
  assert.deepEqual(protectedResourceMetadata(ORIGIN).authorization_servers, [server.issuer]);
  assert.equal(protectedResourceMetadata(ORIGIN).resource, `${ORIGIN}/api/mcp`);
  assert.deepEqual(server.code_challenge_methods_supported, ["S256"]);
});

test("the 401 challenge points at the resource metadata", () => {
  assert.match(
    mcpAuthChallenge(ORIGIN, false),
    /resource_metadata="https:\/\/site\.example\/\.well-known\/oauth-protected-resource\/api\/mcp"$/
  );
  assert.match(mcpAuthChallenge(ORIGIN, true), /error="invalid_token"$/);
});

test("PKCE matches the RFC 7636 example and nothing else", () => {
  const challenge = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";
  assert.equal(matchesCodeChallenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk", challenge), true);
  assert.equal(matchesCodeChallenge("wrong", challenge), false);
});

test("a retried rotation yields the same tokens, a new seed yields others", () => {
  assert.deepEqual(rotateTokens("pwr_old", "seed"), rotateTokens("pwr_old", "seed"));
  assert.notDeepEqual(rotateTokens("pwr_old", "seed"), rotateTokens("pwr_old", "other"));
  assert.notDeepEqual(rotateTokens("pwr_old", "seed"), rotateTokens("pwr_other", "seed"));
});

test("registration accepts https and loopback callbacks only", () => {
  const ok = (uri: unknown) => parseClientRegistration({ redirect_uris: [uri] }).ok;
  assert.equal(ok(CALLBACK), true);
  assert.equal(ok("http://127.0.0.1:4000/cb"), true);
  for (const uri of ["http://evil.example/cb", "javascript:alert(1)", "https://a.example/#x", "https://u:p@a.example/", "nope", 1]) {
    assert.equal(ok(uri), false, String(uri));
  }
  assert.equal(parseClientRegistration({ redirect_uris: [] }).ok, false);
  assert.equal(parseClientRegistration(null).ok, false);
});

test("registration falls back to the callback host as name and to a confidential client", () => {
  assert.deepEqual(parseClientRegistration({ redirect_uris: [CALLBACK] }), {
    ok: true,
    value: { name: "chatgpt.com", redirectUris: [CALLBACK], authMethod: "client_secret_basic" },
  });
  assert.equal(
    parseClientRegistration({ redirect_uris: [CALLBACK], token_endpoint_auth_method: "private_key_jwt" }).ok,
    false
  );
});

test("an unknown client or callback is never redirected to", () => {
  assert.equal(checkAuthorizeRequest(authorizeParams(), null, ORIGIN).kind, "invalid");
  const other = authorizeParams({ redirect_uri: `${CALLBACK}/x` });
  assert.equal(checkAuthorizeRequest(other, client, ORIGIN).kind, "invalid");
});

test("a valid authorize request is accepted, with or without a resource", () => {
  assert.equal(checkAuthorizeRequest(authorizeParams(), client, ORIGIN).kind, "ok");
  const params = authorizeParams();
  params.delete("resource");
  assert.equal(checkAuthorizeRequest(params, client, ORIGIN).kind, "ok");
});

test("bad authorize requests return to the client with error, state and iss", () => {
  const cases: [Record<string, string>, string][] = [
    [{ response_type: "token" }, "unsupported_response_type"],
    [{ code_challenge: "" }, "invalid_request"],
    [{ code_challenge_method: "plain" }, "invalid_request"],
    [{ resource: "https://other.example/api/mcp" }, "invalid_target"],
  ];
  for (const [overrides, error] of cases) {
    const check = checkAuthorizeRequest(authorizeParams(overrides), client, ORIGIN);
    assert.ok(check.kind === "rejected");
    const url = new URL(check.redirectTo);
    assert.equal(url.searchParams.get("error"), error);
    assert.equal(url.searchParams.get("state"), "s1");
    assert.equal(url.searchParams.get("iss"), ORIGIN);
  }
});

test("client credentials come from Basic or the form", () => {
  const basic = `Basic ${Buffer.from("c1:s%2B1").toString("base64")}`;
  assert.deepEqual(clientCredentials(basic, new URLSearchParams()), { id: "c1", secret: "s+1" });
  assert.deepEqual(clientCredentials(null, new URLSearchParams({ client_id: "c1" })), { id: "c1", secret: null });
  assert.equal(clientCredentials(null, new URLSearchParams()), null);
  assert.equal(clientCredentials("Basic %%%", new URLSearchParams()), null);
});
