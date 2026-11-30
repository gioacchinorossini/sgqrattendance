import type { NextConfig } from 'next';

const qrOrigin = process.env.ATTENDANCE_QR_ORIGIN;
const qrHostname = qrOrigin ? URL.parse(qrOrigin)?.hostname : undefined;
const devOrigins = (process.env.ATTENDANCE_DEV_ORIGINS ?? '').split(',').map(host => host.trim()).filter(Boolean);

const config: NextConfig = {
  ...(process.env.ATTENDANCE_HTTPS_DEV === '1' ? { distDir: '.next-https' } : {}),
  allowedDevOrigins: [...new Set(qrHostname ? [qrHostname, ...devOrigins] : devOrigins)],
  async redirects() {
    return [
      { source: '/admin/index.html', destination: '/admin', permanent: false },
      { source: '/admin/dashboard.html', destination: '/admin', permanent: false },
      { source: '/admin/login.html', destination: '/admin/login', permanent: false },
    ];
  },
};


module.exports = {
  allowedDevOrigins: ['[192.168.254.102]'],
}
export default config;
