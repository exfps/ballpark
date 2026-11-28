/** @type {import('next').NextConfig} */
const nextConfig = {
  // The engine is plain TypeScript source in the workspace; Next compiles it.
  transpilePackages: ["@valuation-studio/engine"],
  reactStrictMode: true,
};
export default nextConfig;
