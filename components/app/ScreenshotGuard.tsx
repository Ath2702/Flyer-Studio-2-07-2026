"use client"

import { useEffect, type ReactNode } from "react"

// ScreenshotGuard is a deterrent, not DRM.
//
// Reality check: NO web app can truly block OS-level screenshots (Win+Shift+S,
// Cmd+Shift+4, Android volume+power). The browser doesn't expose any API for
// that. Netflix etc. only block screen capture via DRM-protected video streams
// (HDCP), which is not available for HTML canvas. What this guard does:
//
//   - Blocks right-click "Save image as..."
//   - Blocks Ctrl/Cmd + S (Save Page) and Ctrl/Cmd + P (Print) shortcuts
//   - Blocks browser print via @media print (hides the canvas during print)
//   - Blocks image drag-out (so individual product PNGs can't be dragged to
//     desktop or another tab to save)
//   - Blocks text selection (no copy/paste of price/name)
//   - Adds a subtle mix-blend overlay that distorts color in casual phone-camera
//     screenshots without being visible on screen
//
// The REAL protection against unauthorized export is the diagonal
// "CREATED WITH FLYER STUDIYO" watermark in FlyerWatermark.tsx — baked into the
// rendered canvas, present in every screenshot, only removed for paid plans.
export function ScreenshotGuard({ children }: { children: ReactNode }) {
  // Block keyboard shortcuts that map to "save this page" or "print" — both
  // produce clean snapshots of the canvas. The print path is also blocked at
  // the CSS level (`@media print` below) but cancelling the keystroke gives
  // immediate feedback and stops the print dialog from opening at all.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const isMod = event.ctrlKey || event.metaKey
      if (!isMod) return
      const key = event.key.toLowerCase()
      if (key === "s" || key === "p") {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    window.addEventListener("keydown", onKeyDown, { capture: true })
    return () => window.removeEventListener("keydown", onKeyDown, { capture: true })
  }, [])

  return (
    <div
      className="screenshot-guard"
      // Block right-click save / inspect element on the canvas area.
      onContextMenu={(event) => event.preventDefault()}
      // Block native image drag — without this, users can drag an <img> to
      // their desktop or another tab and get a clean PNG of the product photo.
      onDragStart={(event) => event.preventDefault()}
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
        // -webkit-user-drag is the legacy way to block image drag in Safari
        // and older Chromium; onDragStart above covers modern Chrome/Firefox.
        WebkitUserDrag: "none",
        backdropFilter: "blur(0)",
        WebkitBackdropFilter: "blur(0)",
        willChange: "transform",
        transform: "translateZ(0)",
      } as React.CSSProperties}
    >
      <style jsx global>{`
        @media print {
          .screenshot-guard {
            display: none !important;
          }
          .screenshot-guard::before {
            content: "Printing is disabled in Flyer Studiyo. Use Export from the editor.";
            display: block;
            padding: 4rem;
            font-size: 1.5rem;
            text-align: center;
          }
        }

        /* Disable selection on every descendant — extra belt for the parent
           userSelect: none above, since some Tailwind utilities re-enable it. */
        .screenshot-guard,
        .screenshot-guard * {
          -webkit-user-drag: none !important;
        }

        /* The mix-blend overlay. Opacity is intentionally tiny so it's
           imperceptible on screen, but raises the bar slightly for casual
           phone-camera screenshots (the camera averages the blended color
           shift, producing a faint banding). Determined users will still
           defeat this — the watermark is the real protection. */
        .screenshot-guard::after {
          content: "";
          position: absolute;
          inset: 0;
          z-index: 2147483646;
          pointer-events: none;
          background: rgba(0, 0, 0, 0.022);
          mix-blend-mode: difference;
          transform: translateZ(0);
          will-change: transform;
        }
      `}</style>
      {children}
    </div>
  )
}
