/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  // Configure Next.js Image Optimization
  images: {
    // Allows Next.js SSR image optimization to request images from local/private IPs
    dangerouslyAllowLocalIP: true,
    remotePatterns: [
      // Production Server Rule
      {
        protocol: "http",
        hostname: "www.turf.onersystems.com",
        port: "8601",
        pathname: "/API/uploads/**",
      },
      {
        protocol: "http",
        hostname: "turf.onersystems.com",
        port: "8601",
        pathname: "/API/uploads/**",
      },
      {
        protocol: "http",
        hostname: "127.0.0.1",
        port: "4000",
        pathname: "/uploads/**",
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
