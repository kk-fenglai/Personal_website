import { randomBytes } from "crypto";
import { prisma } from "@/lib/db";
import { bearerToken, shouldRecordUse } from "@/lib/mcpApiKey";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  CODE_TTL_MS,
  REFRESH_RETRY_MS,
  checkAuthorizeRequest,
  generateOAuthToken,
  hashOAuthToken,
  matchesCodeChallenge,
  rotateTokens,
  type AuthorizeCheck,
  type ClientRegistration,
} from "@/lib/mcpOAuth";

const UNUSED_CLIENT_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export type McpConnectionSummary = {
  id: string;
  name: string;
  createdAt: Date;
  lastUsedAt: Date | null;
};

export type IssuedTokens = { accessToken: string; refreshToken: string };

/** 注册接口无需登录，所以顺便清掉长期没有连接的旧注册，免得表无限增长 */
export async function registerMcpClient(input: ClientRegistration) {
  await prisma.mcpOAuthClient.deleteMany({
    where: {
      createdAt: { lt: new Date(Date.now() - UNUSED_CLIENT_MAX_AGE_MS) },
      grants: { none: {} },
    },
  });
  const secret = input.authMethod === "none" ? null : generateOAuthToken("secret");
  const client = await prisma.mcpOAuthClient.create({
    data: {
      name: input.name,
      redirectUris: input.redirectUris,
      secretHash: secret && hashOAuthToken(secret),
    },
  });
  return { client, secret };
}

export async function loadAuthorizeRequest(params: URLSearchParams, origin: string): Promise<AuthorizeCheck> {
  const id = params.get("client_id");
  const client = id
    ? await prisma.mcpOAuthClient.findUnique({
        where: { id },
        select: { id: true, name: true, redirectUris: true },
      })
    : null;
  return checkAuthorizeRequest(params, client, origin);
}

export async function issueMcpCode(request: Extract<AuthorizeCheck, { kind: "ok" }>): Promise<string> {
  const code = generateOAuthToken("code");
  await prisma.mcpOAuthCode.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  await prisma.mcpOAuthCode.create({
    data: {
      hash: hashOAuthToken(code),
      clientId: request.client.id,
      redirectUri: request.redirectUri,
      codeChallenge: request.codeChallenge,
      expiresAt: new Date(Date.now() + CODE_TTL_MS),
    },
  });
  return code;
}

export async function authenticateMcpClient(id: string, secret: string | null): Promise<boolean> {
  const client = await prisma.mcpOAuthClient.findUnique({ where: { id }, select: { secretHash: true } });
  if (!client) return false;
  return client.secretHash === null || (secret !== null && hashOAuthToken(secret) === client.secretHash);
}

const tokenColumns = (tokens: IssuedTokens) => ({
  accessHash: hashOAuthToken(tokens.accessToken),
  accessExpiresAt: new Date(Date.now() + ACCESS_TOKEN_TTL_SECONDS * 1000),
  refreshHash: hashOAuthToken(tokens.refreshToken),
});

/** 用授权码换令牌；授权码无效、过期或已用过时返回 null */
export async function redeemMcpCode(input: {
  code: string;
  clientId: string;
  redirectUri: string | null;
  verifier: string;
}): Promise<IssuedTokens | null> {
  const hash = hashOAuthToken(input.code);
  const found = await prisma.mcpOAuthCode.findUnique({ where: { hash } });
  if (
    !found ||
    found.clientId !== input.clientId ||
    (input.redirectUri !== null && found.redirectUri !== input.redirectUri) ||
    found.expiresAt <= new Date() ||
    !matchesCodeChallenge(input.verifier, found.codeChallenge)
  ) {
    return null;
  }
  const tokens = {
    accessToken: generateOAuthToken("access"),
    refreshToken: generateOAuthToken("refresh"),
  };
  return prisma.$transaction(async (tx) => {
    // 并发兑换同一个授权码时，只有真正删掉它的那次成功
    const { count } = await tx.mcpOAuthCode.deleteMany({ where: { hash } });
    if (count === 0) return null;
    await tx.mcpOAuthGrant.create({ data: { clientId: input.clientId, ...tokenColumns(tokens) } });
    return tokens;
  });
}

/**
 * 刷新并轮换令牌；刷新令牌无效时返回 null。
 * 助手并发刷新或没收到响应而重试时，返回同一对新令牌；更晚再出现的旧令牌视为泄露，断开连接。
 */
export async function refreshMcpGrant(refreshToken: string, clientId: string): Promise<IssuedTokens | null> {
  const presented = hashOAuthToken(refreshToken);
  const seed = randomBytes(32).toString("base64url");
  const tokens = rotateTokens(refreshToken, seed);
  const { count } = await prisma.mcpOAuthGrant.updateMany({
    where: { refreshHash: presented, clientId },
    data: { ...tokenColumns(tokens), previousHash: presented, rotationSeed: seed, rotatedAt: new Date() },
  });
  if (count > 0) return tokens;

  const rotated = await prisma.mcpOAuthGrant.findUnique({
    where: { previousHash: presented, clientId },
    select: { id: true, rotationSeed: true, rotatedAt: true },
  });
  if (!rotated?.rotationSeed || !rotated.rotatedAt) return null;
  if (Date.now() - rotated.rotatedAt.getTime() <= REFRESH_RETRY_MS) {
    return rotateTokens(refreshToken, rotated.rotationSeed);
  }
  await deleteMcpConnection(rotated.id);
  return null;
}

export async function authenticateMcpAccessToken(authorization: string | null): Promise<boolean> {
  const token = bearerToken(authorization);
  if (!token) return false;
  const now = new Date();
  const grant = await prisma.mcpOAuthGrant.findUnique({
    where: { accessHash: hashOAuthToken(token), accessExpiresAt: { gt: now } },
    select: { id: true, lastUsedAt: true },
  });
  if (!grant) return false;
  if (shouldRecordUse(grant.lastUsedAt, now)) {
    await prisma.mcpOAuthGrant.updateMany({ where: { id: grant.id }, data: { lastUsedAt: now } });
  }
  return true;
}

export async function listMcpConnections(): Promise<McpConnectionSummary[]> {
  const grants = await prisma.mcpOAuthGrant.findMany({
    orderBy: { createdAt: "desc" },
    select: { id: true, createdAt: true, lastUsedAt: true, client: { select: { name: true } } },
  });
  return grants.map(({ client, ...grant }) => ({ ...grant, name: client.name }));
}

/** 断开连接；不存在时返回 false */
export async function deleteMcpConnection(id: string): Promise<boolean> {
  const { count } = await prisma.mcpOAuthGrant.deleteMany({ where: { id } });
  return count > 0;
}
