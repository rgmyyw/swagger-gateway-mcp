import { buildAuthHeaders } from "./auth.js";
import type { AuthConfig, SpecDocument } from "./types.js";

interface RequestOptions {
  method: string;
  url: string;
  headers?: Record<string, string>;
  query?: Record<string, string>;
  body?: unknown;
  auth?: AuthConfig;
  spec?: SpecDocument;
  customHeaders?: Record<string, string>;
  timeout?: number;
}

/** 发起 HTTP 请求 */
export async function apiRequest<T = unknown>(opts: RequestOptions): Promise<T> {
  const {
    method,
    url,
    query,
    body,
    auth,
    spec,
    customHeaders,
    timeout = 30000,
  } = opts;

  let finalUrl = url;
  if (query && Object.keys(query).length > 0) {
    const params = new URLSearchParams(
      Object.entries(query).filter(([, v]) => v !== undefined && v !== "")
    );
    finalUrl += (finalUrl.includes("?") ? "&" : "?") + params.toString();
  }

  let headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
    ...opts.headers,
  };

  if (auth && auth.type !== "none") {
    const authHeaders = await buildAuthHeaders(auth, spec);
    headers = { ...headers, ...authHeaders };
  }

  if (customHeaders) {
    headers = { ...headers, ...customHeaders };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  try {
    const res = await fetch(finalUrl, {
      method: method.toUpperCase(),
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new ApiError(res.status, res.statusText, text, finalUrl);
    }

    const contentType = res.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      return (await res.json()) as T;
    }
    return (await res.text()) as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(`Request timeout: ${finalUrl} (${timeout}ms)`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/** JSON GET 请求（用于拉取 spec 等） */
export async function fetchJson<T = unknown>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`);
  }
  return (await res.json()) as T;
}

/** API 错误类 */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly statusText: string,
    public readonly body: string,
    public readonly url: string
  ) {
    super(`API Error ${status} ${statusText}: ${url}\n${body.slice(0, 500)}`);
    this.name = "ApiError";
  }
}

/** 格式化错误消息给 MCP 工具返回 */
export function formatError(error: unknown): string {
  if (error instanceof ApiError) {
    let msg = `❌ API 请求失败: ${error.status} ${error.statusText}\n`;
    msg += `URL: ${error.url}\n`;
    try {
      const json = JSON.parse(error.body);
      msg += `响应: ${JSON.stringify(json, null, 2)}`;
    } catch {
      msg += `响应: ${error.body.slice(0, 1000)}`;
    }
    return msg;
  }
  if (error instanceof Error) {
    return `❌ 错误: ${error.message}`;
  }
  return `❌ 未知错误: ${String(error)}`;
}
