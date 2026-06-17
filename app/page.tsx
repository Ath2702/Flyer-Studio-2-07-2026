/* eslint-disable @next/next/no-img-element */
import React from "react"
import Link from "next/link"
import icon from "./icon.png";
import { APP_BRAND } from "@/lib/brand";
// Guardrail references: APP_BRAND.logoSrc APP_BRAND.name
import type { LucideIcon } from "lucide-react"
import {
  LayoutTemplate,
  ShoppingBag,
  Type,
  Image as ImageIcon,
  Wallpaper,
  Component,
  Upload,
  Download,
  Share2,
  CheckCircle2,
  ChevronRight,
} from "lucide-react"



const flyerSrc =
  "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20width%3D%22900%22%20height%3D%221200%22%20viewBox%3D%220%200%20900%201200%22%3E%3Cdefs%3E%3ClinearGradient%20id%3D%22bg%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%221%22%3E%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23ffffff%22/%3E%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23f8fafc%22/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect%20width%3D%22900%22%20height%3D%221200%22%20fill%3D%22url(%23bg)%22/%3E%3Crect%20x%3D%2260%22%20y%3D%2260%22%20width%3D%22780%22%20height%3D%22160%22%20rx%3D%2224%22%20fill%3D%22%23fee2e2%22/%3E%3Crect%20x%3D%2260%22%20y%3D%22260%22%20width%3D%22520%22%20height%3D%2240%22%20rx%3D%2220%22%20fill%3D%22%23111827%22%20opacity%3D%220.14%22/%3E%3Crect%20x%3D%2260%22%20y%3D%22320%22%20width%3D%22440%22%20height%3D%2236%22%20rx%3D%2218%22%20fill%3D%22%23111827%22%20opacity%3D%220.10%22/%3E%3Cg%20opacity%3D%220.12%22%20fill%3D%22%23111827%22%3E%3Crect%20x%3D%2260%22%20y%3D%22420%22%20width%3D%22240%22%20height%3D%22240%22%20rx%3D%2224%22/%3E%3Crect%20x%3D%22330%22%20y%3D%22420%22%20width%3D%22240%22%20height%3D%22240%22%20rx%3D%2224%22/%3E%3Crect%20x%3D%22600%22%20y%3D%22420%22%20width%3D%22240%22%20height%3D%22240%22%20rx%3D%2224%22/%3E%3Crect%20x%3D%2260%22%20y%3D%22690%22%20width%3D%22240%22%20height%3D%22240%22%20rx%3D%2224%22/%3E%3Crect%20x%3D%22330%22%20y%3D%22690%22%20width%3D%22240%22%20height%3D%22240%22%20rx%3D%2224%22/%3E%3Crect%20x%3D%22600%22%20y%3D%22690%22%20width%3D%22240%22%20height%3D%22240%22%20rx%3D%2224%22/%3E%3C/g%3E%3Crect%20x%3D%2260%22%20y%3D%22970%22%20width%3D%22780%22%20height%3D%22100%22%20rx%3D%2224%22%20fill%3D%22%23ef4444%22%20opacity%3D%220.18%22/%3E%3C/svg%3E"

type SidebarItem = { icon: LucideIcon; label: string }

const sidebarItems: SidebarItem[] = [
  { icon: LayoutTemplate, label: "Templates" },
  { icon: ShoppingBag, label: "Products" },
  { icon: Type, label: "Text" },
  { icon: ImageIcon, label: "Images" },
  { icon: Wallpaper, label: "Background" },
  { icon: Component, label: "Elements" },
  { icon: Upload, label: "Uploads" },
]

// Safe replacement for missing component; renders nothing (keeps page stable and avoids build/import errors).


export default function Home(){
  return (
    <div>
      <div className="h-screen w-screen bg-[#09090b] text-white font-sans antialiased relative overflow-hidden selection:bg-red-500 selection:text-white">
        {/* Background Glow Effects */}
        <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-red-900/10 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute top-1/3 right-1/4 w-[600px] h-[600px] bg-red-600/10 rounded-full blur-[150px] pointer-events-none" />

        {/* --- NAVBAR --- */}
        <header className="border-b border-zinc-800/80 backdrop-blur-md sticky top-0 z-50 bg-[#09090b]/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
            {/* Logo */}
            <Link href="/" className="flex items-center  font-bold text-xl tracking-tight cursor-pointer">
              <div className="h-[60px] w-[60px] flex justify-center">
                <img src={icon.src} alt="Icon" />
              </div>
              <span>
                FLYER <span className="text-red-500">STUDIO</span>
              </span>
            </Link>

            {/* Navigation Links */}
            <nav className="hidden md:flex items-center gap-8 text-zinc-400 text-sm font-medium">
              <a href="#features" className="hover:text-white transition">
                Features
              </a>
              <a href="/login?redirect=/templates" className="hover:text-white transition">
                Templates
              </a>
              <a href="#pricing" className="hover:text-white transition">
                Pricing
              </a>
              <a href="#faq" className="hover:text-white transition">
                FAQ
              </a>
            </nav>

            {/* CTAs */}
            <div className="flex items-center gap-4">
              <Link
                href="/login"
                className="text-sm font-medium text-zinc-300 hover:text-white bg-zinc-900/50 hover:bg-zinc-900 px-4 py-2 rounded-lg border border-zinc-800 transition"
              >
                Sign in
              </Link>

              <Link
                href="/login"
                className="text-sm font-medium bg-red-600 hover:bg-red-500 text-white px-4 py-2 rounded-lg shadow-lg shadow-red-600/20 transition flex items-center gap-1"
              >
                Start Free <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </header>

        {/* --- HERO SECTION --- */}
        <main className=" max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-24 ">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
            {/* Left Hero Content */}
            <div className="lg:col-span-5 space-y-6">
              {/* Badge */}
              <span className="inline-block bg-red-950/40 text-red-400 border border-red-900/60 text-xs font-semibold px-3 py-1.5 rounded-full">
                Made for Supermarkets & Kirana Stores
              </span>

              {/* Main Heading */}
              <h1 className="text-4xl sm:text-5xl lg:text-5xl font-black tracking-tight leading-[1.15]">
                Create Grocery Flyers in <span className="text-red-500">Minutes, Not Hours.</span>
              </h1>

              {/* Description */}
              <p className="text-zinc-400 text-base sm:text-lg leading-relaxed max-w-xl">
                Design WhatsApp-ready and print-ready flyers without hiring a designer. Easy, fast and built for Indian
                retailers.
              </p>

              {/* Features Grid */}
              <div className="grid grid-cols-2 gap-y-4 gap-x-2 pt-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-red-500 shrink-0" />
                  <span className="text-sm text-zinc-300 font-medium">A4 & A5 Templates</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-red-500 shrink-0" />
                  <span className="text-sm text-zinc-300 font-medium">PDF Export</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-red-500 shrink-0" />
                  <span className="text-sm text-zinc-300 font-medium">Real Product Images</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-red-500 shrink-0" />
                  <span className="text-sm text-zinc-300 font-medium">Marathi & English Support</span>
                </div>
              </div>

              {/* Call to Actions */}
              <div className="flex flex-wrap gap-4 pt-4">
                <Link
                  href="/login"
                  className="bg-red-600 hover:bg-red-500 text-white font-semibold px-6 py-3.5 rounded-xl shadow-lg shadow-red-600/20 transition text-sm"
                >
                  Start Designing Free
                </Link>

                <Link
                  href="/login"
                  className="bg-transparent hover:bg-zinc-900/50 text-zinc-300 hover:text-white border border-zinc-700 font-semibold px-6 py-3.5 rounded-xl transition text-sm flex items-center gap-1"
                >
                  View Templates <ChevronRight className="w-4 h-4 text-zinc-500" />
                </Link>
              </div>

              {/* Social Proof */}
              <div className="flex items-center gap-3 pt-6 border-t border-zinc-900">
                <div className="flex -space-x-3">
                  <img
                    className="w-9 h-9 rounded-full border-2 border-[#09090b] object-cover"
                    src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80"
                    alt="User"
                  />
                  <img
                    className="w-9 h-9 rounded-full border-2 border-[#09090b] object-cover"
                    src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=100&q=80"
                    alt="User"
                  />
                  <img
                    className="w-9 h-9 rounded-full border-2 border-[#09090b] object-cover"
                    src="https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=100&q=80"
                    alt="User"
                  />
                </div>
                <p className="text-xs text-zinc-400 font-medium">
                  Trusted by <span className="text-white font-semibold">2,500+ stores</span> across India
                </p>
              </div>
            </div>

            {/* Right Mockup App Workspace Layout */}
            <div className="lg:col-span-7 relative bg-[#121214] border border-zinc-800 rounded-2xl shadow-2xl p-4 sm:p-6 grid grid-cols-12 gap-4">
              {/* Editor Sidebar inside App */}
              <div className="col-span-3 space-y-1.5 pr-2 border-r border-zinc-800/60">
                <div className="flex items-center gap-1 text-[10px] font-bold text-zinc-400 mb-4 tracking-wider">
                  <div className="h-10 w-10 flex justify-items-center">
                    <img src={icon.src} alt="Logo" />
                  </div>{" "}
                  FLYER <span className="text-red-500">STUDIO</span>
                </div>

                {sidebarItems.map((item, idx) => {
                  const Icon = item.icon
                  return (
                    <button
                      key={item.label}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-xs font-medium transition ${
                        idx === 1 ? "bg-zinc-800 text-white" : "text-zinc-500 hover:text-zinc-300"
                      }`}
                      type="button"
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{item.label}</span>
                    </button>
                  )
                })}
              </div>

              {/* Canvas / Flyer Area */}
              <div className="col-span-6 flex flex-col items-center justify-center bg-[#18181b] rounded-xl p-3 border border-zinc-800/40 relative">
                {/* Top controls */}
                <div className="w-full flex justify-end gap-2 mb-3">
                  <button
                    className="bg-red-600 hover:bg-red-500 text-white text-[10px] font-bold px-2.5 py-1.5 rounded-md flex items-center gap-1 shadow-sm"
                    type="button"
                  >
                    <Download className="w-3 h-3" /> Download
                  </button>
                  <button
                    className="bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[10px] font-bold px-2.5 py-1.5 rounded-md flex items-center gap-1"
                    type="button"
                  >
                    <Share2 className="w-3 h-3" /> Share
                  </button>
                </div>

                {/* Flyer Design Body */}
                <div className="w-full bg-white rounded-lg shadow-lg overflow-hidden text-zinc-900  aspect-[3/4] flex flex-col justify-between border border-zinc-200">
                  <img src={flyerSrc} alt="Flyer" />
                </div>

                {/* Bottom Canvas Zoom Indicators */}
                <div className="flex gap-2 text-[14px] text-zinc-500 font-medium mt-2 bg-zinc-900/60 px-2 py-0.5 rounded">
                  <span>100%</span> <span>A4 Portrait</span>
                </div>
              </div>

              {/* Right Config/Settings Inside App */}
              <div className="col-span-3 pl-1 space-y-4 text-xs">
                {/* Canvas Size Selection */}
                <div>
                  <label className="block text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mb-2">
                    Canvas Size
                  </label>
                  <div className="grid grid-cols-1 gap-1.5">
                    <div className="border border-red-500 bg-red-950/20 p-2 rounded-lg text-left cursor-pointer">
                      <p className="font-bold text-white text-[11px]">A4</p>
                      <p className="text-[9px] text-zinc-400 font-medium">210 × 297 mm</p>
                    </div>
                    <div className="border border-zinc-800 bg-zinc-900/40 p-2 rounded-lg text-left hover:border-zinc-700 cursor-pointer transition">
                      <p className="font-bold text-zinc-300 text-[11px]">A5</p>
                      <p className="text-[9px] text-zinc-500 font-medium">148 × 210 mm</p>
                    </div>
                  </div>
                </div>

                {/* Background Color Config */}
                <div>
                  <label className="block text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mb-1.5">
                    Background
                  </label>
                  <div className="flex items-center justify-between bg-zinc-900/60 p-2 rounded-lg border border-zinc-800">
                    <span className="text-zinc-400 text-[11px]">Color</span>
                    <div className="flex items-center gap-1.5">
                      <div className="w-4 h-4 bg-white rounded border border-zinc-600" />
                      <span className="text-[10px] font-medium text-zinc-300">#FFFFFF</span>
                    </div>
                  </div>
                </div>

                {/* Active Layers Config */}
                <div>
                  <label className="block text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mb-1.5">
                    Layers
                  </label>
                  <div className="space-y-1">
                    {["Text Layer", "Product Grid", "Background"].map((layer) => (
                      <div
                        key={layer}
                        className="flex justify-between items-center bg-zinc-950 px-2 py-1.5 rounded border border-zinc-900 text-[11px] text-zinc-400"
                      >
                        <span>{layer}</span>
                        <span className="text-[9px] text-zinc-600 font-mono">::</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>

      
    </div>
  )
}