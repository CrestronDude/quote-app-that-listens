import type { NextConfig } from 'next';

const config: NextConfig = {
  // Nothing on the page and no files in this folder that are not part of the app.
  agentRules: false,
  devIndicators: false,
  experimental: { agentUpgrade: false },
  // These two headers let the speech model use more than one processor core. A browser shares memory between
  // threads only on a page that is cut off from other sites.
  headers: async () => [
    {
      source: '/(.*)',
      headers: [
        { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
        { key: 'Cross-Origin-Embedder-Policy', value: 'require-corp' },
      ],
    },
  ],
};

export default config;
