import { createHash, randomBytes } from "crypto";

export const MCP_KEY_NAME_MAX = 64;
const PREFIX_LENGTH = 8;
// 每次调用工具都会校验密钥；最近用时只按这个粒度记录，免得每个请求都写库
const LAST_USED_RESOLUTION_MS = 5 * 60 * 1000;

export function generateMcpApiKey(): string {
  return `pw_${randomBytes(32).toString("base64url")}`;
}

export function hashMcpApiKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export function mcpKeyPrefix(key: string): string {
  return key.slice(0, PREFIX_LENGTH);
}

/** 取出 Authorization: Bearer <token> 里的 token；格式不对时返回 null */
export function bearerToken(header: string | null): string | null {
  return header?.match(/^Bearer\s+(\S+)\s*$/i)?.[1] ?? null;
}

export function parseMcpKeyName(
  input: unknown
): { ok: true; value: string } | { ok: false; error: string } {
  const name = typeof input === "string" ? input.trim() : "";
  if (!name) return { ok: false, error: "名称不能为空" };
  if (name.length > MCP_KEY_NAME_MAX) return { ok: false, error: `名称不能超过 ${MCP_KEY_NAME_MAX} 个字符` };
  return { ok: true, value: name };
}

export function shouldRecordUse(lastUsedAt: Date | null, now: Date): boolean {
  return !lastUsedAt || now.getTime() - lastUsedAt.getTime() >= LAST_USED_RESOLUTION_MS;
}
