/** @type {import('next').NextConfig} */
const nextConfig = {
  // The site root shows the Metaspins leaderboard (URL stays "/"); /meta keeps working too.
  async rewrites() {
    return { beforeFiles: [{ source: "/", destination: "/meta" }] }
  },
  async redirects() {
    return [
      { source: "/login", destination: "/", permanent: false },
    ]
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
      },
    ],
  },
}

export default nextConfig
