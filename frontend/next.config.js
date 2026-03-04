/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  // Environment variables exposed to the browser
  env: {
    NEXT_PUBLIC_PILL_TOKEN_ADDRESS: process.env.NEXT_PUBLIC_PILL_TOKEN_ADDRESS || '',
    NEXT_PUBLIC_STAKING_VAULT_ADDRESS: process.env.NEXT_PUBLIC_STAKING_VAULT_ADDRESS || '',
    NEXT_PUBLIC_OPNET_NETWORK: process.env.NEXT_PUBLIC_OPNET_NETWORK || 'testnet',
    NEXT_PUBLIC_OPNET_API_URL: process.env.NEXT_PUBLIC_OPNET_API_URL || 'https://api.opnet.org',
  },

  // Headers for security
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-XSS-Protection', value: '1; mode=block' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
