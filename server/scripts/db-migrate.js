import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../');
dotenv.config({ path: path.join(root, '.env') });
dotenv.config({ path: path.join(root, '.env.local'), override: false });
if (!process.env.DIRECT_URL && process.env.DATABASE_URL_UNPOOLED) process.env.DIRECT_URL = process.env.DATABASE_URL_UNPOOLED;
if (!process.env.DIRECT_URL) {
  console.error('Migration stopped: set DIRECT_URL (or Neon DATABASE_URL_UNPOOLED) to your rotated Neon direct connection string in the project-root .env.');
  process.exit(1);
}
// Run the Prisma CLI through Node so this works with or without npm's PATH.
const prismaCli = createRequire(import.meta.url).resolve('prisma/build/index.js');
const result = spawnSync(process.execPath, [prismaCli, 'migrate', 'deploy', '--schema', 'prisma/schema.prisma'], { cwd: path.join(root, 'server'), stdio: 'inherit', env: process.env });
if (result.error) {
  console.error('Migration could not start Prisma CLI. Run npm install from the project root.');
  process.exit(1);
}
process.exit(result.status ?? 1);
