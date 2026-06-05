# Swagger Gateway MCP

> 🔄 将任何 API 网关或 OpenAPI/Swagger 规范一键转换为 MCP 工具，让 AI 助手直接调用你的 API

[English](#english) | [中文](#中文)

---

<a id="中文"></a>

## ✨ 特性

- 🔍 **网关自动发现** — 自动从 Spring Cloud Gateway / knife4j 等网关发现所有微服务
- 📄 **单 API 支持** — 直接指定 OpenAPI/Swagger 规范 URL 或本地文件
- 🔀 **双格式兼容** — 同时支持 Swagger 2.0 和 OpenAPI 3.0
- 🔐 **全认证支持** — API Key、Bearer Token、Basic Auth、OAuth2 Client Credentials
- 🧠 **智能识别** — 自动读取 spec 中的 `securityDefinitions` 并匹配认证配置
- 📡 **双传输模式** — stdio（本地）+ Streamable HTTP（远程部署）
- 🔄 **动态刷新** — 可选定时刷新规范，自动感知 API 变更
- 🎯 **服务过滤** — 支持 include/exclude 筛选指定服务
- 🐳 **一键部署** — Docker / npm / 单二进制文件（macOS / Windows / Linux）

## 🚀 快速开始

### 网关模式（自动发现所有微服务）

```bash
npx swagger-gateway-mcp --gateway-url http://your-gateway.local
```

### 单 API 模式

```bash
npx swagger-gateway-mcp --spec http://example.com/api-docs
npx swagger-gateway-mcp --spec ./openapi.json
```

## 📋 CLI 参数

```bash
swagger-gateway-mcp [options]

选项:
  --gateway-url <url>           API 网关地址（自动发现所有服务）
  --spec <path>                 OpenAPI/Swagger 规范 URL 或本地文件路径
  --auth-type <type>            认证类型: none|apikey|bearer|basic|oauth2
  --auth-token <token>          认证 Token / API Key
  --auth-header <name>          API Key 使用的 Header 名称
  --username <user>             Basic Auth 用户名
  --password <pass>             Basic Auth 密码
  --oauth-token-url <url>       OAuth2 Token 端点 URL
  --oauth-client-id <id>        OAuth2 Client ID
  --oauth-client-secret <key>   OAuth2 Client Secret
  --include <services>          只加载指定服务（逗号分隔）
  --exclude <services>          排除指定服务（逗号分隔）
  --transport <type>            传输模式: stdio|http (默认: stdio)
  --port <number>               HTTP 模式端口 (默认: 3000)
  --refresh-interval <seconds>  规范刷新间隔秒数 (默认: 0, 不刷新)
  --config <path>               JSON 配置文件路径
  --custom-headers <json>       自定义请求 Headers (JSON 字符串)
  -h, --help                    显示帮助
  -V, --version                 显示版本
```

## 🔐 认证配置

### Bearer Token

```bash
npx swagger-gateway-mcp --gateway-url http://gateway.local \
  --auth-type bearer --auth-token "eyJhbG..."
```

### API Key

```bash
npx swagger-gateway-mcp --gateway-url http://gateway.local \
  --auth-type apikey --auth-header "X-API-Key" --auth-token "abc123"
```

### Basic Auth

```bash
npx swagger-gateway-mcp --gateway-url http://gateway.local \
  --auth-type basic --username admin --password secret
```

### OAuth2 Client Credentials

```bash
npx swagger-gateway-mcp --gateway-url http://gateway.local \
  --auth-type oauth2 \
  --oauth-token-url "https://auth.example.com/token" \
  --oauth-client-id "my-client" \
  --oauth-client-secret "my-secret"
```

## 🔌 AI 客户端配置

### Claude Desktop

编辑配置文件：
- macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- Windows: `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "my-api": {
      "command": "npx",
      "args": [
        "-y",
        "swagger-gateway-mcp@latest",
        "--gateway-url",
        "http://your-gateway.local"
      ]
    }
  }
}
```

带认证：

```json
{
  "mcpServers": {
    "my-api": {
      "command": "npx",
      "args": [
        "-y",
        "swagger-gateway-mcp@latest",
        "--gateway-url",
        "http://your-gateway.local",
        "--auth-type",
        "bearer",
        "--auth-token",
        "your-token"
      ]
    }
  }
}
```

### Claude Code

添加到 `~/.claude.json` 的 `mcpServers` 中：

```json
{
  "mcpServers": {
    "my-api": {
      "type": "stdio",
      "command": "npx",
      "args": [
        "-y",
        "swagger-gateway-mcp@latest",
        "--gateway-url",
        "http://your-gateway.local"
      ]
    }
  }
}
```

### Cursor

项目级 `.cursor/mcp.json` 或全局 `~/.cursor/mcp.json`：

```json
{
  "servers": [
    {
      "name": "My API",
      "command": "npx",
      "args": [
        "-y",
        "swagger-gateway-mcp@latest",
        "--gateway-url",
        "http://your-gateway.local"
      ]
    }
  ]
}
```

## ⚙️ 配置方式

支持三种配置方式，优先级：**CLI > 环境变量 > JSON 文件**

### 环境变量

所有参数均可通过 `SGM_` 前缀环境变量配置：

```bash
export SGM_GATEWAY_URL=http://your-gateway.local
export SGM_AUTH_TYPE=bearer
export SGM_AUTH_TOKEN=your-token
export SGM_INCLUDE=group,user
```

### JSON 配置文件

```bash
swagger-gateway-mcp --config ./config.json
```

```json
{
  "gatewayUrl": "http://your-gateway.local",
  "auth": {
    "type": "bearer",
    "token": "your-token"
  },
  "include": ["group", "user"],
  "exclude": ["admin"],
  "transport": "stdio",
  "port": 3000,
  "refreshInterval": 300,
  "customHeaders": {
    "X-Custom-Header": "value"
  }
}
```

## 🐳 Docker 部署

### 直接运行

```bash
docker run -d \
  --name swagger-gateway-mcp \
  -p 3000:3000 \
  -e SGM_GATEWAY_URL=http://your-gateway.local \
  -e SGM_AUTH_TYPE=bearer \
  -e SGM_AUTH_TOKEN=your-token \
  swagger-gateway-mcp
```

### Docker Compose

```bash
# 创建 .env 文件
echo "SGM_GATEWAY_URL=http://your-gateway.local" > .env
echo "SGM_AUTH_TOKEN=your-token" >> .env

# 启动
docker compose up -d
```

## 🛠 开发

```bash
# 克隆
git clone https://github.com/your-username/swagger-gateway-mcp.git
cd swagger-gateway-mcp

# 安装
npm install

# 开发模式
npm run dev -- --gateway-url http://your-gateway.local

# 构建
npm run build

# 运行
npm start -- --gateway-url http://your-gateway.local
```

## 📄 License

MIT

---

<a id="english"></a>

## ✨ Features

- 🔍 **Gateway Auto-Discovery** — Automatically discover all microservices from Spring Cloud Gateway / knife4j
- 📄 **Single API Support** — Directly specify an OpenAPI/Swagger spec URL or local file
- 🔀 **Dual Format** — Supports both Swagger 2.0 and OpenAPI 3.0
- 🔐 **Full Auth** — API Key, Bearer Token, Basic Auth, OAuth2 Client Credentials
- 🧠 **Smart Detection** — Auto-reads `securityDefinitions` from spec
- 📡 **Dual Transport** — stdio (local) + Streamable HTTP (remote)
- 🔄 **Dynamic Refresh** — Optional periodic spec refresh
- 🎯 **Service Filter** — include/exclude specific services
- 🐳 **One-Click Deploy** — Docker / npm / Binary (macOS / Windows / Linux)

## 🚀 Quick Start

### Gateway Mode (Auto-Discover All Services)

```bash
npx swagger-gateway-mcp --gateway-url http://your-gateway.local
```

### Single API Mode

```bash
npx swagger-gateway-mcp --spec http://example.com/api-docs
npx swagger-gateway-mcp --spec ./openapi.json
```

## 📋 CLI Options

```bash
swagger-gateway-mcp [options]

Options:
  --gateway-url <url>           API gateway URL (auto-discover all services)
  --spec <path>                 OpenAPI/Swagger spec URL or local file
  --auth-type <type>            Auth type: none|apikey|bearer|basic|oauth2
  --auth-token <token>          Auth Token / API Key
  --auth-header <name>          Header name for API Key auth
  --username <user>             Basic Auth username
  --password <pass>             Basic Auth password
  --oauth-token-url <url>       OAuth2 token endpoint URL
  --oauth-client-id <id>        OAuth2 Client ID
  --oauth-client-secret <key>   OAuth2 Client Secret
  --include <services>          Only load specified services (comma-separated)
  --exclude <services>          Exclude specified services (comma-separated)
  --transport <type>            Transport: stdio|http (default: stdio)
  --port <number>               HTTP mode port (default: 3000)
  --refresh-interval <seconds>  Spec refresh interval in seconds (default: 0)
  --config <path>               JSON config file path
  --custom-headers <json>       Custom request headers (JSON string)
  -h, --help                    Display help
  -V, --version                 Display version
```

## 🔌 AI Client Configuration

### Claude Desktop

Edit config file: `~/Library/Application Support/Claude/claude_desktop_config.json`

```json
{
  "mcpServers": {
    "my-api": {
      "command": "npx",
      "args": ["-y", "swagger-gateway-mcp@latest", "--gateway-url", "http://your-gateway.local"]
    }
  }
}
```

### Claude Code

Add to `~/.claude.json`:

```json
{
  "mcpServers": {
    "my-api": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "swagger-gateway-mcp@latest", "--gateway-url", "http://your-gateway.local"]
    }
  }
}
```

### Cursor

Project `.cursor/mcp.json` or global `~/.cursor/mcp.json`:

```json
{
  "servers": [
    {
      "name": "My API",
      "command": "npx",
      "args": ["-y", "swagger-gateway-mcp@latest", "--gateway-url", "http://your-gateway.local"]
    }
  ]
}
```

## 🐳 Docker

```bash
docker run -d -p 3000:3000 \
  -e SGM_GATEWAY_URL=http://your-gateway.local \
  swagger-gateway-mcp
```

## 📄 License

MIT
