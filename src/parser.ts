import type { ParsedOperation, ParsedParameter, SpecDocument } from "./types.js";

/** 从规范文档解析出所有 API 操作 */
export function parseSpec(
  spec: SpecDocument,
  servicePrefix: string,
  baseUrl?: string
): ParsedOperation[] {
  const operations: ParsedOperation[] = [];
  const resolvedBase = resolveBaseUrl(spec, baseUrl);
  const isOas3 = !!spec.openapi;

  for (const [path, methods] of Object.entries(spec.paths)) {
    if (!methods || typeof methods !== "object") continue;

    for (const [method, detail] of Object.entries(methods)) {
      if (!["get", "post", "put", "delete", "patch"].includes(method)) continue;
      if (!detail || typeof detail !== "object") continue;

      const op = detail as Record<string, unknown>;
      const operationId =
        (op.operationId as string) || generateOperationId(method, path);
      const cleanId = cleanOperationId(operationId);
      const toolName = servicePrefix
        ? `${servicePrefix}_${cleanId}`
        : cleanId;

      const params = parseParameters(
        op.parameters as Record<string, unknown>[] | undefined,
        isOas3
      );

      // 处理 requestBody (OpenAPI 3.0)
      if (isOas3 && op.requestBody) {
        params.push(
          ...parseRequestBody(op.requestBody as Record<string, unknown>)
        );
      }

      const pathItemSummary =
        (methods as Record<string, unknown>).summary as string | undefined;
      const description = (
        (op.description as string) ||
        (op.summary as string) ||
        pathItemSummary ||
        ""
      ).trim();

      operations.push({
        servicePrefix,
        operationId: cleanId,
        toolName: deduplicateToolName(toolName, operations),
        method: method.toUpperCase(),
        path,
        fullUrl: `${resolvedBase}${path}`,
        summary: (op.summary as string) || "",
        description,
        parameters: params,
        deprecated: (op.deprecated as boolean) ?? false,
        tags: (op.tags as string[]) ?? [],
      });
    }
  }

  return operations;
}

/** 解析 baseUrl */
function resolveBaseUrl(spec: SpecDocument, override?: string): string {
  if (override) return override.replace(/\/$/, "");

  // OpenAPI 3.0 servers
  if (spec.servers?.length) {
    return spec.servers[0].url.replace(/\/$/, "");
  }

  // Swagger 2.0
  const scheme = spec.schemes?.[0] ?? "http";
  const host = spec.host ?? "localhost";
  const basePath = spec.basePath ?? "";
  return `${scheme}://${host}${basePath}`.replace(/\/$/, "");
}

/** 解析参数列表 */
function parseParameters(
  params: Record<string, unknown>[] | undefined,
  isOas3: boolean
): ParsedParameter[] {
  if (!params) return [];

  return params.map((p) => {
    const param: ParsedParameter = {
      name: (p.name as string) ?? "body",
      in: (p.in as ParsedParameter["in"]) ?? "query",
      description: (p.description as string) ?? "",
      required: (p.required as boolean) ?? false,
      type: "string",
    };

    if (isOas3 && p.schema) {
      const schema = p.schema as Record<string, unknown>;
      param.type = (schema.type as string) ?? "string";
      param.format = schema.format as string | undefined;
      param.enum = schema.enum as string[] | undefined;
      param.default = schema.default;
    } else {
      param.type = (p.type as string) ?? "string";
      param.format = p.format as string | undefined;
      param.enum = p.enum as string[] | undefined;
      param.default = p.default;

      if (p.items) {
        param.items = p.items as { type: string };
      }

      if (p.schema) {
        param.schema = p.schema as Record<string, unknown>;
        param.type = "object";
      }
    }

    return param;
  });
}

/** 解析 OpenAPI 3.0 requestBody */
function parseRequestBody(
  requestBody: Record<string, unknown>
): ParsedParameter[] {
  const content = requestBody.content as
    | Record<string, { schema?: Record<string, unknown> }>
    | undefined;
  if (!content) return [];

  const jsonContent = content["application/json"];
  if (!jsonContent?.schema) return [];

  const required = (requestBody.required as boolean) ?? false;
  return [
    {
      name: "body",
      in: "body",
      description:
        (requestBody.description as string) ?? "Request body (JSON)",
      required,
      type: "object",
      schema: jsonContent.schema,
    },
  ];
}

/** 生成 operationId（当 spec 中缺失时） */
function generateOperationId(method: string, path: string): string {
  const segments = path
    .replace(/[{}]/g, "")
    .split("/")
    .filter(Boolean)
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1));
  return `${method}${segments.join("")}`;
}

/** 清理 operationId 中的后缀 */
function cleanOperationId(id: string): string {
  return id
    .replace(/Using(GET|POST|PUT|DELETE|PATCH|HEAD|OPTIONS)$/i, "")
    .replace(/_?\d+$/, "");
}

/** 同名工具自动追加数字后缀 */
function deduplicateToolName(
  name: string,
  existing: ParsedOperation[]
): string {
  const used = new Set(existing.map((op) => op.toolName));
  if (!used.has(name)) return name;

  let i = 1;
  while (used.has(`${name}_${i}`)) i++;
  return `${name}_${i}`;
}
