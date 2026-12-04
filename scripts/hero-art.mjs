import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const CROPS_FILE = join(ROOT, 'scripts', 'hero-art-crops.json');
const NAME_RE = /^[A-Za-z0-9_-]+$/;

const USAGE = `Usage:
  node scripts/hero-art.mjs video <slug> <source.mp4|url> [--cx 0.5] [--cy 0.5] [--zoom 1] [--flip] [--name "Hero Name"] [--type "Class Hero"] [--out <dir>]

ffmpeg comes from the FFMPEG environment variable, or from PATH.
--out defaults to public/. The video goes to <out>/heroVideos.`;

const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const parseArgs = (argv) => {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) {
      positional.push(arg);
      continue;
    }
    const key = arg.slice(2);
    if (key === 'flip') {
      flags.flip = true;
      continue;
    }
    if (i + 1 >= argv.length) fail(`Missing value for ${arg}\n\n${USAGE}`);
    flags[key] = argv[++i];
  }
  return { positional, flags };
};

const run = (args) => {
  const result = spawnSync(FFMPEG, args, { encoding: 'utf8' });
  if (result.error) {
    fail(`Could not run ffmpeg (${FFMPEG}): ${result.error.message}`);
  }
  return result;
};

const ffmpeg = (args) => {
  const result = run(['-hide_banner', '-v', 'error', '-y', ...args]);
  if (result.status !== 0) fail(result.stderr || 'ffmpeg failed');
};

const probeSize = (source) => {
  const { stderr } = run(['-hide_banner', '-i', source]);
  const match = /Video:.*?(\d{2,5})x(\d{2,5})/.exec(stderr || '');
  if (!match) fail(`Could not read the video size of ${source}`);
  return { width: Number(match[1]), height: Number(match[2]) };
};

const even = (n) => Math.floor(n / 2) * 2;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

const readCrops = () =>
  existsSync(CROPS_FILE) ? JSON.parse(readFileSync(CROPS_FILE, 'utf8')) : {};

const quote = (text) => `'${String(text).replace(/'/g, "\\'")}'`;

const video = (positional, flags) => {
  const [slug, source] = positional;
  if (!slug || !source) fail(USAGE);
  if (!NAME_RE.test(slug)) fail(`Invalid slug: ${slug}`);

  const saved = readCrops()[slug] ?? {};
  if (saved.note) console.warn(`Note for ${slug}: ${saved.note}`);
  const cx = Number(flags.cx ?? saved.cx ?? 0.5);
  const cy = Number(flags.cy ?? saved.cy ?? 0.5);
  const zoom = Number(flags.zoom ?? saved.zoom ?? 1);
  const flip = !!(flags.flip ?? saved.flip);
  if (![cx, cy, zoom].every(Number.isFinite) || zoom < 1) {
    fail('--cx and --cy must be numbers, --zoom a number of at least 1');
  }

  const { width, height } = probeSize(source);
  const side = even(Math.min(width, height) / zoom);
  const x = even(clamp(cx * width - side / 2, 0, width - side));
  const y = even(clamp(cy * height - side / 2, 0, height - side));
  const filter = [
    `crop=${side}:${side}:${x}:${y}`,
    ...(flip ? ['hflip'] : []),
    'scale=720:720:flags=lanczos',
    'format=yuv420p'
  ].join(',');

  const out = resolve(flags.out ?? join(ROOT, 'public'));
  const videoDir = join(out, 'heroVideos');
  mkdirSync(videoDir, { recursive: true });
  const videoFile = join(videoDir, `${slug}.mp4`);

  ffmpeg([
    '-i',
    source,
    '-vf',
    filter,
    '-an',
    '-sn',
    '-dn',
    '-map_metadata',
    '-1',
    '-map_chapters',
    '-1',
    '-c:v',
    'libx264',
    '-preset',
    'slow',
    '-crf',
    '24',
    '-profile:v',
    'high',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    videoFile
  ]);
  console.log(`Wrote ${videoFile}`);
  console.log(
    `Crop: ${JSON.stringify({ cx, cy, zoom, ...(flip ? { flip } : {}) })}`
  );
  console.log('\nHERO_ART entry for heroArtCatalog.ts:');
  console.log(
    `  ${slug}: { name: ${quote(flags.name ?? 'Hero Name')}, type: ${quote(
      flags.type ?? 'Class Hero'
    )}, video: true },`
  );
};

const [command, ...rest] = process.argv.slice(2);
const { positional, flags } = parseArgs(rest);
if (command === 'video') video(positional, flags);
else fail(USAGE);
