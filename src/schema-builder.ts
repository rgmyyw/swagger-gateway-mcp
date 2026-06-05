import { z, type ZodTypeAny } from "zod";
import type { ParsedParameter } from "./types.js";

/** 将解析后的参数列表转换为 Zod schema 对象 */
export function buildInputSchema(
  params: ParsedParameter[]
): Record<string, ZodTypeAny> {
  const schema: Record<string, ZodTypeAny> = {};

  for (const param of params) {
    const zodType = paramToZod(param);
    schema[param.name] = param.required ? zodType : zodType.optional();
  }

  return schema;
}

/** 单个参数转换为 Zod 类型 */
function paramToZod(param: ParsedParameter): ZodTypeAny {
  let zodType: ZodTypeAny;

  // 处理枚举
  if (param.enum && param.enum.length > 0) {
    zodType = z.enum(param.enum as [string, ...string[]]);
    return wrapDescription(zodType, param);
  }

  // 处理数组
  if (param.type === "array" && param.items) {
    const itemType = primitiveToZod(param.items.type);
    zodType = z.array(itemType);
    return wrapDescription(zodType, param);
  }

  // 处理 body 对象
  if (param.type === "object" || param.in === "body") {
    zodType = z.record(z.unknown());
    return wrapDescription(zodType, param);
  }

  // 基本类型
  zodType = primitiveToZod(param.type);

  // 格式增强
  if (param.format === "int64") {
    zodType = z.number();
  }
  if (param.format === "date" || param.format === "date-time") {
    zodType = z.string().describe(`日期格式: ${param.format}`);
  }

  // 默认值
  if (param.default !== undefined) {
    if (param.type === "integer" || param.type === "number") {
      zodType = z.number().default(param.default as number);
    } else if (param.type === "boolean") {
      zodType = z.boolean().default(param.default as boolean);
    } else {
      zodType = z.string().default(String(param.default));
    }
  }

  return wrapDescription(zodType, param);
}

/** 基本类型映射 */
function primitiveToZod(type: string): ZodTypeAny {
  switch (type) {
    case "integer":
    case "int":
    case "int32":
    case "int64":
      return z.number().int();
    case "number":
    case "float":
    case "double":
      return z.number();
    case "boolean":
    case "bool":
      return z.boolean();
    case "array":
      return z.array(z.unknown());
    case "object":
      return z.record(z.unknown());
    case "string":
    default:
      return z.string();
  }
}

/** 包装参数描述 */
function wrapDescription(
  zodType: ZodTypeAny,
  param: ParsedParameter
): ZodTypeAny {
  const desc = param.description
    ? `${param.description} (${param.in}${param.required ? ", 必填" : ", 选填"})`
    : `${param.name} (${param.in}${param.required ? ", 必填" : ", 选填"})`;
  return zodType.describe(desc);
}

/** 构建工具描述文本 */
export function buildToolDescription(operation: {
  summary: string;
  description: string;
  method: string;
  path: string;
  servicePrefix: string;
  parameters: ParsedParameter[];
  deprecated: boolean;
}): string {
  const lines: string[] = [];

  if (operation.summary) {
    lines.push(
      `${operation.servicePrefix ? `[${operation.servicePrefix}] ` : ""}${operation.summary}`
    );
  } else {
    lines.push(`${operation.method} ${operation.path}`);
  }

  lines.push("");
  lines.push(`HTTP ${operation.method} ${operation.path}`);

  if (operation.description && operation.description !== operation.summary) {
    lines.push(operation.description);
  }

  if (operation.deprecated) {
    lines.push("⚠️ 已弃用");
  }

  if (operation.parameters.length > 0) {
    lines.push("");
    lines.push("参数:");
    for (const p of operation.parameters) {
      const req = p.required ? "必填" : "选填";
      const loc = p.in === "body" ? "请求体" : p.in;
      lines.push(
        `  - ${p.name} (${p.type}, ${loc}, ${req}): ${p.description || "无描述"}`
      );
    }
  }

  lines.push("");
  lines.push("返回: JSON 响应");

  return lines.join("\n");
}
