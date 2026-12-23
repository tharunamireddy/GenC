import type { NextConfig } from 'next';
import path from 'node:path';
if (process.env.STATIC_EXPORT === '1') throw new Error('Static export has no authenticated API proxy. Use the Node.js deployment described in docs/DEPLOYMENT.md.');
const config: NextConfig = {
  devIndicators: false,
  output: process.env.STANDALONE === '1' ? 'standalone' : undefined,
  outputFileTracingRoot: path.resolve(__dirname, '..'),
  images: { unoptimized: true },
  async headers() {
    const noIndex = [{key:'X-Robots-Tag',value:'noindex, nofollow'}];
    return [
      {source:'/',headers:[
        {key:'Strict-Transport-Security',value:'max-age=31536000'},
        {key:'X-Content-Type-Options',value:'nosniff'},
        {key:'Referrer-Policy',value:'no-referrer'},
        {key:'X-Frame-Options',value:'DENY'},
      ]},
      {source:'/api/:path*',headers:noIndex},
      {source:'/debug-preview/:path*',headers:noIndex},
      {source:'/studio/:path*',headers:noIndex},
      {source:'/samples/:path*',headers:noIndex},
      {source:'/',has:[{type:'query',key:'reset'}],headers:noIndex},
      {
      source: '/studio/java/:path*',
      headers: [
        { key: 'Access-Control-Allow-Origin', value: '*' },
        { key: 'Cross-Origin-Resource-Policy', value: 'cross-origin' },
        { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
      ],
    }];
  },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${process.env.API_ORIGIN || 'http://127.0.0.1:4000'}/api/:path*` }];
  },
};
export default config;
