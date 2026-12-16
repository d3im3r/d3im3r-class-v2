import type { NextConfig } from 'next';
const config: NextConfig = {
  devIndicators: false,
  serverExternalPackages: ['node-tikzjax', 'pg'],
  experimental: {
    optimizePackageImports: ['radix-ui'],
    serverActions: {
      bodySizeLimit: '4mb',
    },
  },
};
export default config;
