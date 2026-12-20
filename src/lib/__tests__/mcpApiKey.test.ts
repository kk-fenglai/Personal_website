import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MCP_KEY_NAME_MAX,
  bearerToken,
  generateMcpApiKey,
  hashMcpApiKey,
  mcpKeyPrefix,
  parseMcpKeyName,
  shouldRecordUse,
} from "../mcpApiKey";

test("generated keys carry the pw_ marker and are unique", () => {
  const a = generateMcpApiKey();
  const b = generateMcpApiKey();
  assert.match(a, /^pw_[A-Za-z0-9_-]{43}$/);
  assert.notEqual(a, b);
  assert.equal(mcpKeyPrefix(a), a.slice(0, 8));
});

test("the stored hash matches only the exact key", () => {
  const key = generateMcpApiKey();
  assert.equal(hashMcpApiKey(key), hashMcpApiKey(key));
  assert.notEqual(hashMcpApiKey(key), hashMcpApiKey(key.slice(0, -1)));
  assert.match(hashMcpApiKey(key), /^[0-9a-f]{64}$/);
  assert.ok(!hashMcpApiKey(key).includes(key));
});

test("bearerToken reads the token from an Authorization header", () => {
  assert.equal(bearerToken("Bearer pw_abc"), "pw_abc");
  assert.equal(bearerToken("bearer   pw_abc  "), "pw_abc");
});

test("bearerToken rejects missing, empty or malformed headers", () => {
  assert.equal(bearerToken(null), null);
  assert.equal(bearerToken(""), null);
  assert.equal(bearerToken("Bearer "), null);
  assert.equal(bearerToken("pw_abc"), null);
  assert.equal(bearerToken("Basic pw_abc"), null);
  assert.equal(bearerToken("Bearer pw_abc extra"), null);
});

test("parseMcpKeyName trims and bounds the name", () => {
  assert.deepEqual(parseMcpKeyName("  Claude 桌面  "), { ok: true, value: "Claude 桌面" });
  assert.equal(parseMcpKeyName("   ").ok, false);
  assert.equal(parseMcpKeyName(undefined).ok, false);
  assert.equal(parseMcpKeyName(42).ok, false);
  assert.equal(parseMcpKeyName("x".repeat(MCP_KEY_NAME_MAX)).ok, true);
  assert.equal(parseMcpKeyName("x".repeat(MCP_KEY_NAME_MAX + 1)).ok, false);
});

test("last use is recorded at most every five minutes", () => {
  const now = new Date("2026-12-20T12:00:00Z");
  assert.equal(shouldRecordUse(null, now), true);
  assert.equal(shouldRecordUse(new Date("2026-12-20T11:56:00Z"), now), false);
  assert.equal(shouldRecordUse(new Date("2026-12-20T11:55:00Z"), now), true);
});
