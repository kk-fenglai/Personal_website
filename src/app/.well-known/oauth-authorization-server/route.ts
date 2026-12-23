import { authorizationServerMetadata, requestOrigin } from "@/lib/mcpOAuth";

export function GET(request: Request) {
  return Response.json(authorizationServerMetadata(requestOrigin(request.headers)), {
    headers: { "Cache-Control": "no-store" },
  });
}
