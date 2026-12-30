import { readFileSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

const pkg = JSON.parse(readFileSync(path.join(__dirname, "package.json"), "utf8")) as {
  version: string;
};

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.join(__dirname, "../../"),
  transpilePackages: ["@chowk/shared"],
  devIndicators: false,
  env: {
    NEXT_PUBLIC_APP_VERSION: pkg.version,
  },
};
export default nextConfig;
