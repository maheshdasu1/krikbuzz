// Must be imported before any module that reads process.env at load time.
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../');
dotenv.config({ path: path.join(root, '.env'), quiet: true });
dotenv.config({ path: path.join(root, '.env.local'), override: false, quiet: true });

if (/^postgres(ql)?:\/\//.test(process.env.DATABASE_URL || '')) {
  const url = new URL(process.env.DATABASE_URL);
  if (url.hostname.endsWith('.neon.tech') && !url.searchParams.has('sslmode')) url.searchParams.set('sslmode', 'require');
  process.env.DATABASE_URL = url.toString();
}
