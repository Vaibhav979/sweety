const { spawnSync } = require('node:child_process');

// Migrate only when Vercel builds a production deployment. Preview builds
// must not mutate production data. Prefer the direct, non-pooled DB URL.
if (process.env.VERCEL_ENV === 'production') {
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.POSTGRES_URL_NON_POOLING || process.env.DATABASE_URL;
  if (!url) throw new Error('Production database URL is not configured');
  const result = spawnSync('prisma', ['migrate', 'deploy', '--schema', 'server/schema.prisma'], {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: url },
    shell: process.platform === 'win32'
  });
  if (result.status !== 0) process.exit(result.status || 1);
}
