import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,

  async rewrites() {
    const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
    if (!apiBaseUrl || apiBaseUrl.startsWith("/")) return [];

    const apiUrl = new URL(apiBaseUrl);
    if (apiUrl.protocol !== "https:" || apiUrl.port || !apiUrl.hostname.startsWith("www.") || apiUrl.pathname === "/") {
      return [];
    }

    const apexHost = apiUrl.hostname.slice(4).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const apiPath = apiUrl.pathname.replace(/\/$/, "");
    return [{
      source: `${apiPath}/:path*`,
      has: [{ type: "host", value: apexHost }],
      destination: `${apiUrl.origin}${apiPath}/:path*`,
    }];
  },

  experimental: {
    agentUpgrade: "security",
    serverActions: {
      bodySizeLimit: "50mb",
    },
  },

  images: {
    dangerouslyAllowSVG: true,
    dangerouslyAllowLocalIP: true,
    remotePatterns: [
      // Development Localhost
      {
        protocol: "http",
        hostname: "localhost",
        port: "4000",
        pathname: "/**",
      },
      {
        protocol: "http",
        hostname: "127.0.0.1",
        port: "4000",
        pathname: "/**",
      },
      // Production Server Rule
      {
        protocol: "https",
        hostname: "https://www.turfbook.com.bd",
        port: "8601",
        pathname: "/api/uploads/**",
      },
      {
        protocol: "https",
        hostname: "https://turfbook.com.bd",
        port: "8601",
        pathname: "/api/uploads/**",
      },
    ],
  },

  webpack(config) {
    config.module.rules.push({
      test: /\.svg$/,
      use: ["@svgr/webpack"],
    });
    return config;
  },
  turbopack: {
    rules: {
      "*.svg": {
        loaders: ["@svgr/webpack"],
        as: "*.js",
      },
    },
  },
};

export default nextConfig;