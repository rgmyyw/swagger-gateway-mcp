import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { apiRequest, formatError } from "./api-client.js";
import { buildInputSchema, buildToolDescription } from "./schema-builder.js";
import type { AuthConfig, ParsedOperation, ServerConfig, SpecDocument } from "./types.js";

interface RegisterOptions {
  server: McpServer;
  operations: ParsedOperation[];
  config: ServerConfig;
  spec?: SpecDocument;
}

/** 将所有 API 操作注册为 MCP 工具 */
export async function registerAllTools(
  opts: RegisterOptions
): Promise<number> {
  const { server, operations, config, spec } = opts;
  let registered = 0;

  for (const op of operations) {
    try {
      registerTool(server, op, config, spec);
      registered++;
    } catch (err) {
      console.error(
        `[tools] 注册工具 "${op.toolName}" 失败: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  console.error(
    `[tools] 共注册 ${registered}/${operations.length} 个 MCP 工具`
  );
  return registered;
}

/** 注册单个 MCP 工具 */
function registerTool(
  server: McpServer,
  operation: ParsedOperation,
  config: ServerConfig,
  spec?: SpecDocument
): void {
  const inputSchema = buildInputSchema(operation.parameters);
  const description = buildToolDescription(operation);

  const isReadonly = ["GET", "HEAD", "OPTIONS"].includes(operation.method);
  const isDestructive = ["DELETE"].includes(operation.method);

  server.registerTool(
    operation.toolName,
    {
      description,
      inputSchema,
      annotations: {
        readOnlyHint: isReadonly,
        destructiveHint: isDestructive,
        idempotentHint: isReadonly,
        openWorldHint: true,
      },
    },
    async (params: Record<string, unknown>) => {
      return executeToolCall(operation, params, config, spec);
    }
  );
}

/** 执行工具调用：构建并发送 API 请求 */
async function executeToolCall(
  operation: ParsedOperation,
  params: Record<string, unknown>,
  config: ServerConfig,
  spec?: SpecDocument
): Promise<{ content: Array<{ type: "text"; text: string }> }> {
  try {
    // 分离参数
    const pathParams: Record<string, string> = {};
    const queryParams: Record<string, string> = {};
    let body: unknown = undefined;

    for (const param of operation.parameters) {
      const value = params[param.name];
      if (value === undefined || value === null) continue;

      switch (param.in) {
        case "path":
          pathParams[param.name] = String(value);
          break;
        case "query":
          queryParams[param.name] = String(value);
          break;
        case "body":
          body = typeof value === "string" ? JSON.parse(value) : value;
          break;
        case "header":
          break;
        case "formData":
          queryParams[param.name] = String(value);
          break;
      }
    }

    // 替换路径参数
    let url = operation.fullUrl;
    for (const [key, val] of Object.entries(pathParams)) {
      url = url.replace(`{${key}}`, encodeURIComponent(val));
    }

    // 发送请求
    const result = await apiRequest({
      method: operation.method,
      url,
      query: queryParams,
      body,
      auth: config.auth,
      spec,
      customHeaders: config.customHeaders,
    });

    // 格式化响应
    const text =
      typeof result === "string" ? result : JSON.stringify(result, null, 2);

    return {
      content: [{ type: "text" as const, text }],
    };
  } catch (error) {
    return {
      content: [{ type: "text" as const, text: formatError(error) }],
    };
  }
}
