// Set BALLPARK_BASE_PATH when the app is served from a sub-path, for example
// "/software/ballpark". Leave it unset to serve from the root of a host.
const basePath = process.env.BALLPARK_BASE_PATH ?? "";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // The engine is plain TypeScript source in the workspace; Next compiles it.
  transpilePackages: ["@ballpark/engine", "@ballpark/excel"],
  reactStrictMode: true,
  // The app has no server code, so it can be exported as plain static files.
  ...(process.env.BALLPARK_STATIC === "1" ? { output: "export", trailingSlash: true } : {}),
  ...(basePath ? { basePath } : {}),
};
export default nextConfig;
