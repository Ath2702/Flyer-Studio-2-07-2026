"use client"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  void error

  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: "2rem", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0, background: "#fafafa" }}>
        <div style={{ maxWidth: 480, textAlign: "center", padding: "1.5rem", background: "white", border: "1px solid #e5e7eb", borderRadius: 8 }}>
          <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>App is offline</h1>
          <p style={{ marginTop: 12, fontSize: 14, color: "#6b7280" }}>
            Something went wrong. Please try reloading the page. If this keeps happening, contact support.
          </p>
          <div style={{ marginTop: 20, display: "flex", justifyContent: "center", gap: 8 }}>
            <button onClick={() => reset()} style={{ padding: "8px 16px", background: "#ED1648", color: "white", border: 0, borderRadius: 6, fontWeight: 700, cursor: "pointer" }}>Try again</button>
            <button onClick={() => window.location.reload()} style={{ padding: "8px 16px", background: "white", border: "1px solid #d1d5db", borderRadius: 6, fontWeight: 600, cursor: "pointer" }}>Reload</button>
          </div>
        </div>
      </body>
    </html>
  )
}
