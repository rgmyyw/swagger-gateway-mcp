import { fetchJson } from "./api-client.js";
import type { SpecDocument, SwaggerResource } from "./types.js";

/** 从网关发现所有微服务 */
export async function discoverServices(
  gatewayUrl: string
): Promise<SwaggerResource[]> {
  const baseUrl = gatewayUrl.replace(/\/$/, "");
  const url = `${baseUrl}/swagger-resources`;

  try {
    const resources = await fetchJson<SwaggerResource[]>(url);
    console.error(
      `[discovery] 发现 ${resources.length} 个服务: ${resources.map((r) => r.name).join(", ")}`
    );
    return resources;
  } catch (err) {
    throw new Error(
      `无法从网关发现服务: ${url}\n${err instanceof Error ? err.message : String(err)}`
    );
  }
}

/** 拉取指定服务的 OpenAPI 规范 */
export async function fetchServiceSpec(
  gatewayUrl: string,
  resource: SwaggerResource
): Promise<SpecDocument> {
  const baseUrl = gatewayUrl.replace(/\/$/, "");
  const specUrl = resource.url.startsWith("http")
    ? resource.url
    : `${baseUrl}${resource.url}`;

  try {
    const spec = await fetchJson<SpecDocument>(specUrl);
    console.error(
      `[discovery] 已加载服务 "${resource.name}" 的规范 (${Object.keys(spec.paths ?? {}).length} 个路径)`
    );
    return spec;
  } catch (err) {
    console.error(
      `[discovery] 加载服务 "${resource.name}" 的规范失败: ${err instanceof Error ? err.message : String(err)}`
    );
    throw err;
  }
}

/** 根据配置过滤服务列表 */
export function filterServices(
  resources: SwaggerResource[],
  include?: string[],
  exclude?: string[]
): SwaggerResource[] {
  let filtered = resources;

  if (include && include.length > 0) {
    const includeSet = new Set(include.map((s) => s.toLowerCase()));
    filtered = filtered.filter((r) => includeSet.has(r.name.toLowerCase()));
  }

  if (exclude && exclude.length > 0) {
    const excludeSet = new Set(exclude.map((s) => s.toLowerCase()));
    filtered = filtered.filter((r) => !excludeSet.has(r.name.toLowerCase()));
  }

  return filtered;
}
