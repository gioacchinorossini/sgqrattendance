import type { NextConfig } from 'next';

const devOrigins = [process.env.ATTENDANCE_QR_ORIGIN ?? '', ...(process.env.ATTENDANCE_DEV_ORIGINS ?? '').split(',')]
  .flatMap(entry => {
    const value = entry.trim();
    if (!value) return [];
    const prefix = value.match(/^\*{1,2}\./)?.[0] ?? '';
    const hostOrUrl = value.slice(prefix.length);
    const url = URL.parse(hostOrUrl.includes('://') ? hostOrUrl : `http://${hostOrUrl}`);
    if (!url || !['http:', 'https:'].includes(url.protocol) || url.username || url.password) return [];
    return [prefix + url.hostname];
  });

const config: NextConfig = {
  ...(process.env.ATTENDANCE_HTTPS_DEV === '1' ? { distDir: '.next-https' } : {}),
  allowedDevOrigins: [...new Set(devOrigins)],
  async redirects() {
    return [
      { source: '/admin/index.html', destination: '/admin', permanent: false },
      { source: '/admin/dashboard.html', destination: '/admin', permanent: false },
      { source: '/admin/login.html', destination: '/admin/login', permanent: false },
    ];
  },
};

export default config;
