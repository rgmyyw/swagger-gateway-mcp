#!/usr/bin/env node
import { Command } from "commander";
import { buildConfig } from "./config.js";
import { createServer, startStdio, startHttp } from "./server.js";
import type { AuthType, ServerConfig } from "./types.js";

const program = new Command();

program
  .name("swagger-gateway-mcp")
  .description("将 API 网关或 OpenAPI 规范转换为 MCP 工具")
  .version("1.0.0")
  .option("--gateway-url <url>", "API 网关地址（自动发现所有服务）")
  .option("--spec <path>", "OpenAPI/Swagger 规范文件路径或 URL")
  .option(
    "--auth-type <type>",
    "认证类型: none|apikey|bearer|basic|oauth2",
    "none"
  )
  .option("--auth-token <token>", "认证 Token / API Key")
  .option("--auth-header <name>", "API Key 使用的 Header 名称")
  .option("--username <user>", "Basic Auth 用户名")
  .option("--password <pass>", "Basic Auth 密码")
  .option("--oauth-token-url <url>", "OAuth2 Token 端点 URL")
  .option("--oauth-client-id <id>", "OAuth2 Client ID")
  .option("--oauth-client-secret <secret>", "OAuth2 Client Secret")
  .option("--include <services>", "只加载指定服务（逗号分隔）")
  .option("--exclude <services>", "排除指定服务（逗号分隔）")
  .option("--transport <type>", "传输模式: stdio|http", "stdio")
  .option("--port <number>", "HTTP 模式端口", "3000")
  .option(
    "--refresh-interval <seconds>",
    "规范刷新间隔（秒，0=不刷新）",
    "0"
  )
  .option("--config <path>", "JSON 配置文件路径")
  .option("--custom-headers <json>", "自定义请求 Headers（JSON 字符串）")
  .action(async (opts) => {
    try {
      const cliConfig: Partial<ServerConfig> = {
        gatewayUrl: opts.gatewayUrl,
        spec: opts.spec,
        auth: {
          type: (opts.authType || "none") as AuthType,
          token: opts.authToken,
          header: opts.authHeader,
          username: opts.username,
          password: opts.password,
          oauthTokenUrl: opts.oauthTokenUrl,
          oauthClientId: opts.oauthClientId,
          oauthClientSecret: opts.oauthClientSecret,
        },
        include: opts.include?.split(",").map((s: string) => s.trim()),
        exclude: opts.exclude?.split(",").map((s: string) => s.trim()),
        transport: opts.transport || "stdio",
        port: parseInt(opts.port, 10),
        refreshInterval: parseInt(opts.refreshInterval, 10),
        config: opts.config,
        customHeaders: opts.customHeaders
          ? JSON.parse(opts.customHeaders)
          : undefined,
      };

      const config = buildConfig(cliConfig);

      if (!config.gatewayUrl && !config.spec) {
        console.error("❌ 错误: 必须指定 --gateway-url 或 --spec");
        program.help();
        process.exit(1);
      }

      const { server } = await createServer(config);

      if (config.transport === "http") {
        await startHttp(server, config.port);
      } else {
        await startStdio(server);
      }
    } catch (err) {
      console.error(
        `❌ 启动失败: ${err instanceof Error ? err.message : String(err)}`
      );
      process.exit(1);
    }
  });

program.parse();
