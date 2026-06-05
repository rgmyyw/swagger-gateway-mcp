import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerAllTools } from "./tool-generator.js";
import { discoverServices, fetchServiceSpec, filterServices } from "./discovery.js";
import { parseSpec } from "./parser.js";
import { fetchJson } from "./api-client.js";
import type { ParsedOperation, ServerConfig, SpecDocument } from "./types.js";

/** 创建并配置 MCP Server */
export async function createServer(
  config: ServerConfig
): Promise<{ server: McpServer; operations: ParsedOperation[] }> {
  const server = new McpServer({
    name: "swagger-gateway-mcp",
    version: "1.0.0",
  });

  const operations = await loadOperations(config);

  if (operations.length === 0) {
    throw new Error("未发现任何 API 操作，请检查网关地址或规范文件路径");
  }

  // 收集 spec 用于认证自动识别（取第一个服务的 spec）
  const firstSpec = await loadFirstSpec(config);
  await registerAllTools({ server, operations, config, spec: firstSpec });

  return { server, operations };
}

/** 加载所有 API 操作 */
async function loadOperations(
  config: ServerConfig
): Promise<ParsedOperation[]> {
  const operations: ParsedOperation[] = [];

  if (config.gatewayUrl) {
    // 网关模式：自动发现所有服务
    console.error(`[server] 网关模式: ${config.gatewayUrl}`);
    const resources = await discoverServices(config.gatewayUrl);
    const filtered = filterServices(resources, config.include, config.exclude);

    for (const resource of filtered) {
      try {
        const spec = await fetchServiceSpec(config.gatewayUrl, resource);
        const ops = parseSpec(spec, resource.name, config.gatewayUrl);
        operations.push(...ops);
      } catch (err) {
        console.error(
          `[server] 跳过服务 "${resource.name}": ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }
  } else if (config.spec) {
    // 单 API 模式
    console.error(`[server] 单 API 模式: ${config.spec}`);
    const spec = config.spec.startsWith("http")
      ? await fetchJson<SpecDocument>(config.spec)
      : await loadLocalSpec(config.spec);
    const ops = parseSpec(spec, "");
    operations.push(...ops);
  }

  return operations;
}

/** 加载第一个 spec 用于认证自动识别 */
async function loadFirstSpec(
  config: ServerConfig
): Promise<SpecDocument | undefined> {
  try {
    if (config.gatewayUrl) {
      const resources = await discoverServices(config.gatewayUrl);
      const filtered = filterServices(resources, config.include, config.exclude);
      if (filtered.length > 0) {
        return await fetchServiceSpec(config.gatewayUrl, filtered[0]);
      }
    } else if (config.spec) {
      return config.spec.startsWith("http")
        ? await fetchJson<SpecDocument>(config.spec)
        : await loadLocalSpec(config.spec);
    }
  } catch {
    // 忽略错误，认证自动识别是可选功能
  }
  return undefined;
}

/** 加载本地规范文件 */
async function loadLocalSpec(filePath: string): Promise<SpecDocument> {
  const { readFile } = await import("fs/promises");
  const { resolve } = await import("path");
  const content = await readFile(resolve(filePath), "utf-8");
  return JSON.parse(content) as SpecDocument;
}

/** 启动 stdio 模式 */
export async function startStdio(server: McpServer): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("[server] MCP 服务已启动 (stdio 模式)");
}

/** 启动 HTTP 模式 */
export async function startHttp(
  server: McpServer,
  port: number
): Promise<void> {
  const { default: express } = await import("express");
  const { StreamableHTTPServerTransport } = await import(
    "@modelcontextprotocol/sdk/server/streamableHttp.js"
  );

  const app = express();
  app.use(express.json());

  app.post("/mcp", async (req, res) => {
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });
    res.on("close", () => {
      transport.close().catch(() => {});
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  });

  // Health check
  app.get("/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  app.listen(port, () => {
    console.error(
      `[server] MCP 服务已启动 (HTTP 模式): http://localhost:${port}/mcp`
    );
  });
}
