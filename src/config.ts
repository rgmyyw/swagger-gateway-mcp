import { readFileSync, existsSync } from "fs";
import { resolve } from "path";
import type { AuthConfig, ServerConfig } from "./types.js";

const defaults: ServerConfig = {
  auth: { type: "none" },
  transport: "stdio",
  port: 3000,
  refreshInterval: 0,
};

function fromEnv(): Partial<ServerConfig> {
  const env = (key: string): string | undefined => process.env[key];
  const auth: AuthConfig = { type: "none" };

  const authType = env("SGM_AUTH_TYPE");
  if (authType) {
    auth.type = authType as AuthConfig["type"];
    auth.token = env("SGM_AUTH_TOKEN");
    auth.header = env("SGM_AUTH_HEADER");
    auth.username = env("SGM_USERNAME");
    auth.password = env("SGM_PASSWORD");
    auth.oauthTokenUrl = env("SGM_OAUTH_TOKEN_URL");
    auth.oauthClientId = env("SGM_OAUTH_CLIENT_ID");
    auth.oauthClientSecret = env("SGM_OAUTH_CLIENT_SECRET");
  }

  return {
    gatewayUrl: env("SGM_GATEWAY_URL"),
    spec: env("SGM_SPEC"),
    auth,
    include: env("SGM_INCLUDE")?.split(",").map((s) => s.trim()),
    exclude: env("SGM_EXCLUDE")?.split(",").map((s) => s.trim()),
    transport: env("SGM_TRANSPORT") as "stdio" | "http" | undefined,
    port: env("SGM_PORT") ? parseInt(env("SGM_PORT")!, 10) : undefined,
    refreshInterval: env("SGM_REFRESH_INTERVAL")
      ? parseInt(env("SGM_REFRESH_INTERVAL")!, 10)
      : undefined,
    customHeaders: env("SGM_CUSTOM_HEADERS")
      ? JSON.parse(env("SGM_CUSTOM_HEADERS")!)
      : undefined,
  };
}

function fromFile(filePath: string): Partial<ServerConfig> {
  const resolved = resolve(filePath);
  if (!existsSync(resolved)) return {};
  const raw = readFileSync(resolved, "utf-8");
  const json = JSON.parse(raw);
  const config: Partial<ServerConfig> = {};
  if (json.gatewayUrl) config.gatewayUrl = json.gatewayUrl;
  if (json.spec) config.spec = json.spec;
  if (json.auth) config.auth = json.auth;
  if (json.include) config.include = json.include;
  if (json.exclude) config.exclude = json.exclude;
  if (json.transport) config.transport = json.transport;
  if (json.port) config.port = json.port;
  if (json.refreshInterval) config.refreshInterval = json.refreshInterval;
  if (json.customHeaders) config.customHeaders = json.customHeaders;
  return config;
}

/** 合并配置：CLI > 环境变量 > JSON 文件 > 默认值 */
export function buildConfig(cli: Partial<ServerConfig>): ServerConfig {
  const configPath = cli.config ?? process.env.SGM_CONFIG;
  const fileConfig = configPath ? fromFile(configPath) : {};
  const envConfig = fromEnv();

  return {
    ...defaults,
    ...fileConfig,
    ...envConfig,
    ...cli,
    auth: {
      ...defaults.auth,
      ...fileConfig.auth,
      ...envConfig.auth,
      ...cli.auth,
    },
  };
}
