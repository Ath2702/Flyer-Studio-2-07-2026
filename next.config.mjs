/** @type {import('next').NextConfig} */
const nextConfig = {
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
};

export default nextConfig;
