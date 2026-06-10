"use client"

import Image from "next/image"
import { APP_BRAND } from "@/lib/brand"

interface AuthLoadingOverlayProps {
  visible: boolean
  message?: string
}

export function AuthLoadingOverlay({ visible, message = "Getting your store ready…" }: AuthLoadingOverlayProps) {
  if (!visible) return null

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#080808]">
      {/* Double counter-rotating rings */}
      <div className="relative flex items-center justify-center">
        <div
          className="absolute size-28 rounded-full border-2 border-transparent"
          style={{ borderTopColor: "#ED1648", borderRightColor: "rgba(237,22,72,0.3)", animation: "auth-spin 1.4s linear infinite" }}
        />
        <div
          className="absolute size-20 rounded-full border-2 border-transparent"
          style={{ borderBottomColor: "#ED1648", borderLeftColor: "rgba(237,22,72,0.2)", animation: "auth-spin 0.9s linear infinite reverse" }}
        />
        {/* Logo center — crop the lockup to its left mark so it reads at small size */}
        <div className="relative z-10 flex size-14 items-center justify-center rounded-2xl bg-[#111] shadow-lg">
          <div className="h-9 w-9 overflow-hidden">
            <Image src={APP_BRAND.logoSrc} alt={APP_BRAND.name} width={320} height={108} className="h-full w-[106px] max-w-none object-contain object-left" />
          </div>
        </div>
      </div>

      {/* Message + bouncing dots */}
      <div className="mt-10 flex flex-col items-center gap-3">
        <p className="text-base font-semibold text-white">{message}</p>
        <div className="flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="size-1.5 rounded-full bg-[#ED1648]"
              style={{ animation: `auth-bounce 1.2s ease-in-out ${i * 0.2}s infinite` }}
            />
          ))}
        </div>
      </div>

      <style>{`
        @keyframes auth-spin { to { transform: rotate(360deg); } }
        @keyframes auth-bounce {
          0%, 80%, 100% { transform: translateY(0); opacity: 0.4; }
          40% { transform: translateY(-6px); opacity: 1; }
        }
      `}</style>
    </div>
  )
}
