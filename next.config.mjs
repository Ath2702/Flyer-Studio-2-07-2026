import { withSentryConfig } from "@sentry/nextjs";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Enables instrumentation.ts register() so the production env gate (dev-preview
  // auth bypass) is asserted at server startup. Stable in Next 15; experimental in 14.2.
  experimental: {
    instrumentationHook: true,
    serverComponentsExternalPackages: ["onnxruntime-node", "onnxruntime-web", "@imgly/background-removal"],
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "image.pollinations.ai" },
      { protocol: "https", hostname: "cdn.jsdelivr.net" },
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "ktlosjkidtwypppohiuf.supabase.co" },
    ],
    // Template cards render around 280-320px; tight imageSizes lets Next/Image
    // serve a small variant instead of rounding up to 640w/1080w.
    imageSizes: [16, 32, 64, 96, 128, 200, 256, 320, 384],
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 60 * 60 * 24 * 30,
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
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/templates/previews/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      // Background-removal model/wasm chunks are content-hashed filenames (~55 MB total),
      // so cache them hard — otherwise every editor session revalidates ~70 files.
      {
        source: "/imgly/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      // …except the manifest, whose name never changes across model updates.
      {
        source: "/imgly/resources.json",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, must-revalidate",
          },
        ],
      },
    ];
  },
  webpack: (config, { isServer }) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      "onnxruntime-node": false,
    };
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
      };
    }
    config.module.rules.push({
      test: /\.m?js$/,
      type: "javascript/auto",
      resolve: {
        fullySpecified: false,
      },
    });
    config.module.rules.push({
      test: /onnxruntime-web/,
      use: [
        {
          loader: "string-replace-loader",
          options: {
            search: "import.meta.url",
            replace: "window.location.href",
            flags: "g",
          },
        },
      ],
    });
    config.ignoreWarnings = [
      ...(config.ignoreWarnings || []),
      { message: /Critical dependency: require function is used in a way in which dependencies cannot be statically extracted/ },
    ];
    return config;
  },
};

export default withSentryConfig(nextConfig, {
  authToken: process.env.SENTRY_AUTH_TOKEN,
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: true,
  telemetry: false,
  disableLogger: true,
  sourcemaps: {
    disable: !process.env.SENTRY_AUTH_TOKEN,
  },
});
