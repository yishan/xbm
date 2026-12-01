// Showcase UI inspired by docu.md OpenAPI preview (v6). Re-implemented with a permissive stack.
// Do not vendor GPLv3 engines or Redoc from markdown-viewer.

import yaml from "js-yaml"

type Schema = { type?: string }

type Parameter = {
  name?: string
  in?: string
  required?: boolean
  description?: string
  schema?: Schema
}

type Operation = {
  summary?: string
  operationId?: string
  parameters?: Parameter[]
  requestBody?: { required?: boolean; content?: Record<string, { schema?: unknown }> }
  responses?: Record<string, { description?: string }>
}

type OpenApiDoc = {
  openapi?: string
  swagger?: string
  info?: { title?: string; version?: string; description?: string }
  servers?: { url?: string; description?: string }[]
  paths?: Record<string, Record<string, Operation | unknown>>
}

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const

const methodClass: Record<string, string> = {
  get: "bg-sky-600 text-white",
  post: "bg-emerald-600 text-white",
  put: "bg-amber-600 text-white",
  patch: "bg-orange-600 text-white",
  delete: "bg-rose-600 text-white",
  head: "bg-zinc-600 text-white",
  options: "bg-zinc-500 text-white",
}

function validate(doc: OpenApiDoc): string[] {
  const errors: string[] = []
  const version = doc.openapi ?? doc.swagger
  if (!version) errors.push("缺少 openapi 或 swagger 版本")
  if (!doc.info?.title) errors.push("缺少 info.title")
  if (!doc.info?.version) errors.push("缺少 info.version")
  if (doc.paths == null || typeof doc.paths !== "object" || Array.isArray(doc.paths)) {
    errors.push("缺少 paths")
  }
  return errors
}

function parseSpec(code: string): { doc?: OpenApiDoc; errors: string[] } {
  const trimmed = code.trim()
  if (!trimmed) return { errors: ["空的 OpenAPI 块"] }
  try {
    const raw = trimmed.startsWith("{") ? JSON.parse(trimmed) : yaml.load(trimmed)
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return { errors: ["无法解析为对象"] }
    }
    const doc = raw as OpenApiDoc
    return { doc, errors: validate(doc) }
  } catch (error) {
    return { errors: [error instanceof Error ? error.message : "无法解析"] }
  }
}

function isOperation(value: unknown): value is Operation {
  return !!value && typeof value === "object"
}

export function OpenApiBlock({ code }: { code: string }) {
  const { doc, errors } = parseSpec(code)
  const ok = errors.length === 0 && doc

  return (
    <section
      className="my-4 overflow-hidden rounded-xl border border-border bg-card"
      data-testid="openapi-block"
      data-valid={ok ? "true" : "false"}
    >
      <header className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          OpenAPI
        </span>
        <span
          className={
            ok
              ? "rounded bg-emerald-100 px-1.5 py-0.5 text-xs text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-100"
              : "rounded bg-rose-100 px-1.5 py-0.5 text-xs text-rose-800 dark:bg-rose-950/60 dark:text-rose-100"
          }
        >
          {ok ? "校验通过" : "校验失败"}
        </span>
        {doc?.openapi ?? doc?.swagger ? (
          <span className="font-mono text-xs text-muted-foreground">{doc.openapi ?? doc.swagger}</span>
        ) : null}
      </header>

      {doc?.info ? (
        <div className="space-y-1 px-4 py-3">
          <h4 className="text-base font-semibold tracking-tight">{doc.info.title ?? "Untitled"}</h4>
          {doc.info.version ? (
            <p className="font-mono text-xs text-muted-foreground">{doc.info.version}</p>
          ) : null}
          {doc.info.description ? (
            <p className="text-sm text-muted-foreground">{doc.info.description}</p>
          ) : null}
        </div>
      ) : null}

      {doc?.servers && doc.servers.length > 0 ? (
        <ul className="space-y-1 border-t border-border px-4 py-3 text-sm">
          {doc.servers.map((server, index) => (
            <li key={`${server.url ?? ""}-${index}`} className="font-mono text-xs">
              {server.url}
              {server.description ? (
                <span className="ml-2 font-sans text-muted-foreground">{server.description}</span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {errors.length > 0 ? (
        <ul className="border-t border-border px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      ) : null}

      {ok && doc.paths
        ? Object.entries(doc.paths).map(([path, item]) => {
            if (!item || typeof item !== "object") return null
            return (
              <div key={path} className="border-t border-border">
                {METHODS.map((method) => {
                  const op = (item as Record<string, unknown>)[method]
                  if (!isOperation(op)) return null
                  const params = Array.isArray(op.parameters) ? op.parameters : []
                  const responses = op.responses ?? {}
                  return (
                    <article key={method} className="space-y-3 px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[11px] uppercase ${methodClass[method]}`}
                        >
                          {method}
                        </span>
                        <span className="font-mono text-sm">{path}</span>
                        {op.summary ? (
                          <span className="text-sm text-muted-foreground">{op.summary}</span>
                        ) : null}
                      </div>
                      {params.length > 0 ? (
                        <table className="w-full border-collapse text-sm">
                          <thead>
                            <tr>
                              <th className="border border-border bg-muted/50 px-3 py-1.5 text-left font-semibold">
                                参数
                              </th>
                              <th className="border border-border bg-muted/50 px-3 py-1.5 text-left font-semibold">
                                位置
                              </th>
                              <th className="border border-border bg-muted/50 px-3 py-1.5 text-left font-semibold">
                                说明
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {params.map((param) => (
                              <tr key={`${param.in}-${param.name}`}>
                                <td className="border border-border px-3 py-1.5 font-mono">
                                  {param.name}
                                  {param.required ? " *" : ""}
                                </td>
                                <td className="border border-border px-3 py-1.5 font-mono">
                                  {param.in}
                                </td>
                                <td className="border border-border px-3 py-1.5">
                                  {param.description ?? ""}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      ) : null}
                      {op.requestBody ? (
                        <p className="text-sm text-muted-foreground">
                          请求体{op.requestBody.required ? "（必填）" : ""}{" "}
                          {op.requestBody.content
                            ? Object.keys(op.requestBody.content).join(", ")
                            : ""}
                        </p>
                      ) : null}
                      {Object.keys(responses).length > 0 ? (
                        <ul className="space-y-1 text-sm">
                          {Object.entries(responses).map(([status, response]) => (
                            <li key={status}>
                              <span className="font-mono">{status}</span>
                              {response?.description ? (
                                <span className="ml-2 text-muted-foreground">
                                  {response.description}
                                </span>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </article>
                  )
                })}
              </div>
            )
          })
        : null}
    </section>
  )
}

export function isOpenApiFence(language: string | undefined, code: string): boolean {
  if (language === "openapi" || language === "swagger") return true
  if (language === "yaml" || language === "yml") {
    return /^(openapi|swagger)\s*:/m.test(code)
  }
  return false
}
