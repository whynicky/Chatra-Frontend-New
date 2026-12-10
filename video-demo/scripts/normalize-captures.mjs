import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEMO = path.resolve(HERE, '..');
const PUBLIC = path.join(DEMO, 'remotion', 'public');
const SOURCE = path.join(PUBLIC, 'captures');
const OUTPUT = path.join(PUBLIC, 'captures-60');
fs.mkdirSync(OUTPUT, { recursive: true });

const clips = fs.readdirSync(SOURCE).filter((name) => /^scene-.*\.webm$/.test(name)).sort();
if (!clips.length) throw new Error('Playwright-клипы не найдены в remotion/public/captures.');
for (const clip of clips) {
  const input = path.join(SOURCE, clip);
  const output = path.join(OUTPUT, clip.replace(/\.webm$/, '.mp4'));
  const run = spawnSync('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'error', '-i', input,
    '-vf', 'minterpolate=fps=60:mi_mode=blend,format=yuv420p',
    '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-movflags', '+faststart', output,
  ], { encoding: 'utf8' });
  if (run.status !== 0) throw new Error('Не удалось преобразовать ' + clip + ': ' + run.stderr.slice(-1500));
  const probe = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate,width,height', '-of', 'json', output], { encoding: 'utf8' });
  let stream;
  try { stream = JSON.parse(probe.stdout).streams?.[0]; } catch {}
  if (probe.status !== 0 || stream?.r_frame_rate !== '60/1' || stream?.width !== 1920 || stream?.height !== 1080) {
    throw new Error('Нормализованный клип не соответствует 60 fps / 1920×1080: ' + clip + ' (' + (probe.stdout.trim() || probe.stderr.trim()) + ')');
  }
  console.log(clip + ' → 60 fps, 1920×1080');
}
