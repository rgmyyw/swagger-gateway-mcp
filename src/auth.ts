import type { AuthConfig, SpecDocument } from "./types.js";

let oauthCache: { token: string; expiresAt: number } | null = null;

/** 为请求构建认证 Headers */
export async function buildAuthHeaders(
  config: AuthConfig,
  spec?: SpecDocument
): Promise<Record<string, string>> {
  const resolved = resolveAuthType(config, spec);
  const headers: Record<string, string> = {};

  switch (resolved.type) {
    case "bearer":
      if (resolved.token) {
        headers["Authorization"] = `Bearer ${resolved.token}`;
      }
      break;

    case "apikey":
      if (resolved.token) {
        const headerName = resolved.header || "Authorization";
        headers[headerName] = resolved.token;
      }
      break;

    case "basic":
      if (resolved.username && resolved.password) {
        const encoded = Buffer.from(
          `${resolved.username}:${resolved.password}`
        ).toString("base64");
        headers["Authorization"] = `Basic ${encoded}`;
      }
      break;

    case "oauth2":
      headers["Authorization"] = `Bearer ${await getOAuthToken(resolved)}`;
      break;

    case "none":
    default:
      break;
  }

  return headers;
}

/** 从 Swagger spec 自动识别认证类型（当用户未指定时） */
function resolveAuthType(
  config: AuthConfig,
  spec?: SpecDocument
): AuthConfig {
  if (config.type !== "none" || !spec) return config;

  const schemes =
    spec.securityDefinitions ?? spec.components?.securitySchemes ?? {};

  for (const [, scheme] of Object.entries(schemes)) {
    const s = scheme as Record<string, string>;
    if (s.type === "basic") {
      return { ...config, type: "basic" };
    }
    if (s.type === "apiKey") {
      return { ...config, type: "apikey", header: s.name || "X-API-Key" };
    }
    if (s.type === "oauth2") {
      return { ...config, type: "oauth2" };
    }
    if (s.scheme === "bearer") {
      return { ...config, type: "bearer" };
    }
  }

  return config;
}

/** OAuth2 Client Credentials 流程 */
async function getOAuthToken(config: AuthConfig): Promise<string> {
  if (oauthCache && Date.now() < oauthCache.expiresAt) {
    return oauthCache.token;
  }

  if (
    !config.oauthTokenUrl ||
    !config.oauthClientId ||
    !config.oauthClientSecret
  ) {
    throw new Error(
      "OAuth2 requires oauthTokenUrl, oauthClientId, and oauthClientSecret"
    );
  }

  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: config.oauthClientId,
    client_secret: config.oauthClientSecret,
  });

  if (config.oauthScopes?.length) {
    body.set("scope", config.oauthScopes.join(" "));
  }

  const res = await fetch(config.oauthTokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`OAuth2 token request failed: ${res.status} ${text}`);
  }

  const data = (await res.json()) as {
    access_token: string;
    expires_in?: number;
  };

  const expiresIn = data.expires_in ?? 3600;
  oauthCache = {
    token: data.access_token,
    expiresAt: Date.now() + (expiresIn - 60) * 1000,
  };

  return data.access_token;
}
