import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
dotenv.config({ path: path.join(rootDir, 'backend/.env') });

const email = (process.env.UPSTASH_EMAIL || '').trim();
const apiKey = (process.env.REDIS_API_KEY || process.env.UPSTASH_API_KEY || '').trim();
const dbName = process.env.UPSTASH_REDIS_NAME || 'hipeeps-redis';
const primaryRegion = process.env.UPSTASH_PRIMARY_REGION || 'ap-southeast-1';

if (!email || !apiKey) {
  console.error('Usage: UPSTASH_EMAIL=you@example.com node scripts/provision-upstash-redis.mjs');
  console.error('Requires UPSTASH_EMAIL and REDIS_API_KEY (loaded from backend/.env).');
  process.exit(1);
}

const authHeader = `Basic ${Buffer.from(`${email}:${apiKey}`).toString('base64')}`;

async function main() {
  const listRes = await fetch('https://api.upstash.com/v2/redis/databases', {
    headers: { Authorization: authHeader, Accept: 'application/json' },
  });
  if (!listRes.ok) {
    throw new Error(`Upstash auth failed (HTTP ${listRes.status}): ${await listRes.text()}`);
  }
  const existingList = await listRes.json();
  let db = existingList.find((item) => item.database_name === dbName);

  if (!db) {
    const createRes = await fetch('https://api.upstash.com/v2/redis/database', {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        name: dbName,
        region: 'global',
        primary_region: primaryRegion,
        tls: true,
      }),
    });
    if (!createRes.ok) {
      throw new Error(`Upstash create failed (HTTP ${createRes.status}): ${await createRes.text()}`);
    }
    db = await createRes.json();
    console.log(`[Upstash] Created new Redis database: ${db.database_name} (${db.endpoint})`);
  } else {
    console.log(`[Upstash] Reusing existing Redis database: ${db.database_name} (${db.endpoint})`);
  }

  const redisUrl = `rediss://default:${db.password}@${db.endpoint}:${db.port || 6379}`;
  const restUrl = `https://${db.endpoint}`;
  const restToken = db.rest_token || '';

  for (const rel of ['.env', 'backend/.env']) {
    const fp = path.join(rootDir, rel);
    if (!fs.existsSync(fp)) continue;
    let content = fs.readFileSync(fp, 'utf8');
    const updates = {
      REDIS_URL: redisUrl,
      UPSTASH_REDIS_REST_URL: restUrl,
      UPSTASH_REDIS_REST_TOKEN: restToken,
    };
    for (const [k, v] of Object.entries(updates)) {
      const re = new RegExp(`^${k}=.*$`, 'm');
      if (re.test(content)) {
        content = content.replace(re, `${k}=${v}`);
      } else {
        content += `\n${k}=${v}`;
      }
    }
    fs.writeFileSync(fp, content, 'utf8');
    console.log(`[Updated] ${rel}`);
  }
}

main().catch((err) => {
  console.error('[provision-upstash-redis] ERROR:', err.message);
  process.exit(1);
});
