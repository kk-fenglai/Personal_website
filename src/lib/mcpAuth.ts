import { createHash, timingSafeEqual } from "crypto";

const digest = (value: string) => createHash("sha256").update(value).digest();

/** 校验 Authorization: Bearer <key>；未配置密钥时一律拒绝 */
export function isAuthorizedBearer(header: string | null, expectedKey: string | undefined): boolean {
  const expected = expectedKey?.trim();
  if (!expected) return false;
  const match = header?.match(/^Bearer\s+(.+)$/i);
  if (!match) return false;
  // 先取摘要再比较：长度相同才能用 timingSafeEqual，也不泄露密钥长度
  return timingSafeEqual(digest(match[1].trim()), digest(expected));
}
