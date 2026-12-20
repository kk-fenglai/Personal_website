import { prisma } from "@/lib/db";
import {
  bearerToken,
  generateMcpApiKey,
  hashMcpApiKey,
  mcpKeyPrefix,
  shouldRecordUse,
} from "@/lib/mcpApiKey";

const SUMMARY = { id: true, name: true, prefix: true, createdAt: true, lastUsedAt: true } as const;

export type McpApiKeySummary = {
  id: string;
  name: string;
  prefix: string;
  createdAt: Date;
  lastUsedAt: Date | null;
};

/** 新建密钥；返回值里的 key 是明文唯一一次出现的地方 */
export async function createMcpApiKey(name: string): Promise<{ key: string; apiKey: McpApiKeySummary }> {
  const key = generateMcpApiKey();
  const apiKey = await prisma.mcpApiKey.create({
    data: { name, prefix: mcpKeyPrefix(key), hash: hashMcpApiKey(key) },
    select: SUMMARY,
  });
  return { key, apiKey };
}

export function listMcpApiKeys(): Promise<McpApiKeySummary[]> {
  return prisma.mcpApiKey.findMany({ orderBy: { createdAt: "desc" }, select: SUMMARY });
}

/** 撤销密钥；不存在时返回 false */
export async function deleteMcpApiKey(id: string): Promise<boolean> {
  const { count } = await prisma.mcpApiKey.deleteMany({ where: { id } });
  return count > 0;
}

export async function authenticateMcpRequest(authorization: string | null): Promise<boolean> {
  const token = bearerToken(authorization);
  if (!token) return false;
  const found = await prisma.mcpApiKey.findUnique({
    where: { hash: hashMcpApiKey(token) },
    select: { id: true, lastUsedAt: true },
  });
  if (!found) return false;
  const now = new Date();
  if (shouldRecordUse(found.lastUsedAt, now)) {
    // 与撤销并发时行可能已删除，updateMany 不会因此抛错
    await prisma.mcpApiKey.updateMany({ where: { id: found.id }, data: { lastUsedAt: now } });
  }
  return true;
}
