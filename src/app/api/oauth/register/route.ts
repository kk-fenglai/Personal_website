import { parseClientRegistration } from "@/lib/mcpOAuth";
import { registerMcpClient } from "@/lib/mcpOAuthStore";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  const registration = parseClientRegistration(await request.json().catch(() => null));
  if (!registration.ok) {
    return Response.json(
      { error: registration.error, error_description: registration.description },
      { status: 400, headers: NO_STORE }
    );
  }
  const { client, secret } = await registerMcpClient(registration.value);
  return Response.json(
    {
      client_id: client.id,
      client_id_issued_at: Math.floor(client.createdAt.getTime() / 1000),
      client_name: client.name,
      redirect_uris: client.redirectUris,
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: registration.value.authMethod,
      ...(secret && { client_secret: secret, client_secret_expires_at: 0 }),
    },
    { status: 201, headers: NO_STORE }
  );
}
