import { MCP_PATH, protectedResourceMetadata, requestOrigin } from "@/lib/mcpOAuth";

export async function GET(request: Request, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  if (path && `/${path.join("/")}` !== MCP_PATH) return new Response(null, { status: 404 });
  return Response.json(protectedResourceMetadata(requestOrigin(request.headers)), {
    headers: { "Cache-Control": "no-store" },
  });
}
