import { protectedResourceMetadata, requestOrigin } from "@/lib/mcpOAuth";

export function GET(request: Request) {
  return Response.json(protectedResourceMetadata(requestOrigin(request.headers)), {
    headers: { "Cache-Control": "no-store" },
  });
}
