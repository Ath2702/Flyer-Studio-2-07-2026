export type LogLevel = "info" | "warn" | "error"

export type LogLine = {
  level: LogLevel
  msg: string
  route: string
  user_id?: string
  latency_ms?: number
  error_code?: string
}

function emit(line: LogLine) {
  if (process.env.NODE_ENV === "test") return
  console.log(JSON.stringify(line))
}

export function logInfo(line: Omit<LogLine, "level">) {
  emit({ level: "info", ...line })
}

export function logWarn(line: Omit<LogLine, "level">) {
  emit({ level: "warn", ...line })
}

export function logError(line: Omit<LogLine, "level">) {
  emit({ level: "error", ...line })
}

function routeFromArgs(args: unknown[]) {
  const request = args[0]
  if (request instanceof Request) {
    try {
      return new URL(request.url).pathname
    } catch {
      return "unknown"
    }
  }
  return "unknown"
}

function logCompleted(route: string, status: number, latencyMs: number) {
  const base = {
    msg: "api_request_completed",
    route,
    latency_ms: latencyMs,
    ...(status >= 400 ? { error_code: `http_${status}` } : {}),
  }

  if (status >= 500) {
    logError(base)
  } else if (status >= 400) {
    logWarn(base)
  } else {
    logInfo(base)
  }
}

export function withLogging<H extends (...args: never[]) => Response | Promise<Response>>(
  handler: H
): (...args: Parameters<H>) => Promise<Response> {
  return async (...args: Parameters<H>): Promise<Response> => {
    const startedAt = Date.now()
    const route = routeFromArgs(args)
    try {
      const response = await handler(...args)
      logCompleted(route, response.status, Date.now() - startedAt)
      return response
    } catch (error) {
      logError({
        msg: "api_request_failed",
        route,
        latency_ms: Date.now() - startedAt,
        error_code: error instanceof Error ? error.name : "unknown_error",
      })
      throw error
    }
  }
}
