"use client"

import type { ReactNode } from "react"

// ScreenshotGuard is a deterrent, not DRM. It discourages casual screenshots,
// print-to-PDF, selection/copy, and context-menu saving; determined users can
// still use cameras, screen recorders, or custom capture tooling.
export function ScreenshotGuard({ children }: { children: ReactNode }) {
  return (
    <div
      className="screenshot-guard"
      onContextMenu={(event) => event.preventDefault()}
      style={{
        position: "relative",
        // Inherit parent dimensions so children that rely on h-full / 100%
        // (e.g. CanvasViewport) measure correctly. Without these the wrapper
        // collapses to content height and the canvas renders at scale 1.
        height: "100%",
        width: "100%",
        minHeight: 0,
        isolation: "isolate",
        filter: "none",
        userSelect: "none",
        WebkitUserSelect: "none",
        backdropFilter: "blur(0)",
        WebkitBackdropFilter: "blur(0)",
        willChange: "transform",
        transform: "translateZ(0)",
      }}
    >
      <style jsx global>{`
        @media print {
          .screenshot-guard {
            display: none !important;
          }
        }

        .screenshot-guard::after {
          content: "";
          position: absolute;
          inset: 0;
          z-index: 2147483646;
          pointer-events: none;
          background: rgba(0, 0, 0, 0.015);
          mix-blend-mode: difference;
          transform: translateZ(0);
          will-change: transform;
        }
      `}</style>
      {children}
    </div>
  )
}
