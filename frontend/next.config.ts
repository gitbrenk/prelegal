import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static HTML/JS in out/, served by the FastAPI backend (see ../backend).
  output: "export",
  // Emit login/index.html rather than login.html: the backend's static file
  // server finds pages by directory (and redirects /login to /login/).
  trailingSlash: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
