/** @type {import('next').NextConfig} */
const nextConfig = {
  // Serve the backend at the same origin as the panel. This is what keeps the
  // admin logged in when the panel is opened at 127.0.0.1 or the LAN IP:
  // browsers no longer treat the API as cross-site, so the HttpOnly cookie is
  // sent and the panel does not bounce to /login.
  async rewrites() {
    const apiUrl = (process.env.NEXT_PUBLIC_API_URL || 'https://olx-auction-ym7s.vercel.app/api')
      .replace(/\/$/, '');

    return [
      {
        source: '/api/:path*',
        destination: `${apiUrl}/:path*`,
      },
    ];
  },
};

export default nextConfig;
