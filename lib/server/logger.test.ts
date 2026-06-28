import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { logInfo, withLogging } from "@/lib/server/logger"

describe("structured logger", () => {
  let logSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "production")
    logSpy = vi.spyOn(console, "log").mockImplementation(() => undefined)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    logSpy.mockRestore()
  })

  it("emits a compact JSON line", () => {
    logInfo({ msg: "api_request_completed", route: "/api/test", latency_ms: 12 })

    expect(logSpy).toHaveBeenCalledTimes(1)
    expect(JSON.parse(logSpy.mock.calls[0][0])).toEqual({
      level: "info",
      msg: "api_request_completed",
      route: "/api/test",
      latency_ms: 12,
    })
  })

  it("times a handler and marks client errors as warnings", async () => {
    const handler = withLogging(async (request: Request) => {
      expect(request.url).toBe("https://example.test/api/demo")
      return Response.json({ error: "nope" }, { status: 429 })
    })

    const response = await handler(new Request("https://example.test/api/demo"))

    expect(response.status).toBe(429)
    const line = JSON.parse(logSpy.mock.calls[0][0])
    expect(line.level).toBe("warn")
    expect(line.msg).toBe("api_request_completed")
    expect(line.route).toBe("/api/demo")
    expect(line.error_code).toBe("http_429")
    expect(typeof line.latency_ms).toBe("number")
  })
})
