import type { ZodTypeAny } from "zod";

/** 支持的认证类型 */
export type AuthType = "none" | "apikey" | "bearer" | "basic" | "oauth2";

/** 认证配置 */
export interface AuthConfig {
  type: AuthType;
  token?: string;
  header?: string;
  username?: string;
  password?: string;
  oauthTokenUrl?: string;
  oauthClientId?: string;
  oauthClientSecret?: string;
  oauthScopes?: string[];
}

/** 服务端配置 */
export interface ServerConfig {
  gatewayUrl?: string;
  spec?: string;
  auth: AuthConfig;
  include?: string[];
  exclude?: string[];
  transport: "stdio" | "http";
  port: number;
  refreshInterval: number;
  config?: string;
  customHeaders?: Record<string, string>;
}

/** 从 /swagger-resources 发现的服务 */
export interface SwaggerResource {
  name: string;
  url: string;
  swaggerVersion: string;
  location: string;
}

/** 解析后的 API 操作 */
export interface ParsedOperation {
  servicePrefix: string;
  operationId: string;
  toolName: string;
  method: string;
  path: string;
  fullUrl: string;
  summary: string;
  description: string;
  parameters: ParsedParameter[];
  deprecated: boolean;
  tags: string[];
}

/** 解析后的参数 */
export interface ParsedParameter {
  name: string;
  in: "query" | "path" | "body" | "header" | "formData";
  description: string;
  required: boolean;
  type: string;
  format?: string;
  enum?: string[];
  items?: { type: string };
  schema?: Record<string, unknown>;
  default?: unknown;
}

/** 动态生成的 MCP 工具定义 */
export interface GeneratedTool {
  name: string;
  description: string;
  inputSchema: Record<string, ZodTypeAny>;
  operation: ParsedOperation;
}

/** 规范文件通用结构（兼容 Swagger 2.0 + OpenAPI 3.0） */
export interface SpecDocument {
  swagger?: string;
  openapi?: string;
  info: {
    title: string;
    version: string;
    description?: string;
  };
  host?: string;
  basePath?: string;
  schemes?: string[];
  servers?: Array<{ url: string; description?: string }>;
  paths: Record<string, Record<string, unknown>>;
  definitions?: Record<string, unknown>;
  components?: {
    schemas?: Record<string, unknown>;
    securitySchemes?: Record<string, unknown>;
  };
  securityDefinitions?: Record<string, unknown>;
  security?: Record<string, string[]>[];
  tags?: Array<{ name: string; description?: string }>;
}
