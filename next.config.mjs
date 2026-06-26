/** @type {import('next').NextConfig} */
const nextConfig = {
  // Enables instrumentation.ts register() so the production env gate (dev-preview
  // auth bypass) is asserted at server startup. Stable in Next 15; experimental in 14.2.
  experimental: {
    instrumentationHook: true,
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "image.pollinations.ai" },
      { protocol: "https", hostname: "cdn.jsdelivr.net" },
      { protocol: "https", hostname: "ktlosjkidtwypppohiuf.supabase.co" },
    ],
  },
  allowedDevOrigins: [
    "localhost:3010",
    "127.0.0.1:3010",
    "localhost:3000",
    "127.0.0.1:3000",
    "localhost",
    "127.0.0.1"
  ],
  async headers() {
    return [
      {
        source: "/templates/hero/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
