import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { authenticateMcpRequest } from "@/lib/mcpApiKeyStore";
import { mcpAuthChallenge, requestOrigin } from "@/lib/mcpOAuth";
import { authenticateMcpAccessToken } from "@/lib/mcpOAuthStore";
import { createMcpServer } from "@/lib/mcpTools";

function unauthorized(request: Request) {
  const challenge = mcpAuthChallenge(
    requestOrigin(request.headers),
    request.headers.has("authorization")
  );
  return Response.json(
    { error: "unauthorized" },
    { status: 401, headers: { "WWW-Authenticate": challenge } }
  );
}

/** Claude 用后台生成的 API 密钥，ChatGPT 和 Muse 用 OAuth 访问令牌 */
async function authorized(request: Request) {
  const authorization = request.headers.get("authorization");
  return (
    (await authenticateMcpRequest(authorization)) || (await authenticateMcpAccessToken(authorization))
  );
}

// 无状态：每个请求新建 server 和 transport，Vercel 的函数实例之间不共享任何会话
export async function POST(request: Request) {
  if (!(await authorized(request))) return unauthorized(request);
  const server = createMcpServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  return transport.handleRequest(request);
}

// 无状态模式没有可推送的 SSE 流，也没有可结束的会话
async function methodNotAllowed(request: Request) {
  if (!(await authorized(request))) return unauthorized(request);
  return Response.json(
    { jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed." }, id: null },
    { status: 405, headers: { Allow: "POST" } }
  );
}

export const GET = methodNotAllowed;
export const DELETE = methodNotAllowed;
