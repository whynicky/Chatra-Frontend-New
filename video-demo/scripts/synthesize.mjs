import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEMO = path.resolve(HERE, '..');
const FRONT = path.resolve(DEMO, '..');
const SOYLE_ENV = process.env.SOYLE_ENV_FILE || path.resolve(FRONT, '..', '..', 'Soyle', '.env.local');
const OUT = path.join(DEMO, 'remotion', 'public', 'audio');
const CACHE = path.join(DEMO, 'audio', '.cache');
const narration = JSON.parse(fs.readFileSync(path.join(DEMO, 'narration.json'), 'utf8'));
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(CACHE, { recursive: true });

const wordCount = narration.scenes.reduce((sum, scene) => sum + (scene.text.match(/[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu) || []).length, 0);
if (wordCount < 230 || wordCount > 260) throw new Error('Текст диктора должен содержать 230–260 слов, сейчас: ' + wordCount + '.');
const sceneDurations = [10, 15, 15, 12, 15, 15, 15, 15, 8];
if (narration.scenes.length !== sceneDurations.length) throw new Error('Для каждой сцены нужен свой целевой тайминг озвучки.');

function dotenvSafe(file) {
  const result = {};
  if (!fs.existsSync(file)) return result;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let value = m[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    result[m[1]] = value;
  }
  return result;
}

const soyle = dotenvSafe(SOYLE_ENV);
const key = process.env.AZURE_SPEECH_KEY || soyle.AZURE_SPEECH_KEY;
const region = process.env.AZURE_SPEECH_REGION || soyle.AZURE_SPEECH_REGION;
if (!key || !region) throw new Error('Azure TTS: установите AZURE_SPEECH_KEY и AZURE_SPEECH_REGION либо укажите SOYLE_ENV_FILE.');

const escapeXml = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
function makeSsml(text, voice) {
  const phrases = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  const content = phrases.map((phrase, i) => escapeXml(phrase) + (i < phrases.length - 1 ? '<break time="300ms"/>' : '')).join(' ');
  return '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="ru-RU"><voice name="' + voice + '"><prosody rate="-3%">' + content + '</prosody></voice></speak>';
}

async function synthesize(ssml, voice) {
  const response = await fetch('https://' + region + '.tts.speech.microsoft.com/cognitiveservices/v1', {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': key,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
      'User-Agent': 'ChatraVideoDemo',
    },
    body: ssml,
  });
  if (!response.ok) {
    const error = new Error('Azure TTS вернул HTTP ' + response.status + '.');
    error.status = response.status;
    throw error;
  }
  return Buffer.from(await response.arrayBuffer());
}

function durationSeconds(file) {
  const result = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', file], { encoding: 'utf8' });
  if (result.status !== 0) throw new Error('ffprobe не смог измерить аудио: ' + result.stderr);
  const value = Number(result.stdout.trim());
  if (!Number.isFinite(value) || value <= 0) throw new Error('Некорректная длительность аудиофайла.');
  return value;
}

const durations = {};
for (const [sceneIndex, scene] of narration.scenes.entries()) {
  let voice = narration.voice;
  let ssml = makeSsml(scene.text, voice);
  let hash = crypto.createHash('sha256').update(scene.text + '\n' + ssml + '\n' + region).digest('hex').slice(0, 20);
  let cacheFile = path.join(CACHE, hash + '.mp3');
  if (!fs.existsSync(cacheFile)) {
    let audio;
    try {
      audio = await synthesize(ssml, voice);
    } catch (e) {
      if (e.status !== 400 && e.status !== 404) throw e;
      voice = narration.backupVoice;
      ssml = makeSsml(scene.text, voice);
      hash = crypto.createHash('sha256').update(scene.text + '\n' + ssml + '\n' + region).digest('hex').slice(0, 20);
      cacheFile = path.join(CACHE, hash + '.mp3');
      if (fs.existsSync(cacheFile)) audio = fs.readFileSync(cacheFile);
      else audio = await synthesize(ssml, voice);
      console.log('Сцена ' + scene.id + ': использован запасной голос ' + voice + '.');
    }
    fs.writeFileSync(cacheFile, audio);
  }
  const sourceSeconds = durationSeconds(cacheFile);
  const output = path.join(OUT, 'scene-' + scene.id + '.mp3');
  const targetSeconds = sceneDurations[sceneIndex];
  const tempo = sourceSeconds / (targetSeconds - 0.12);
  const retimed = spawnSync('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'error', '-i', cacheFile,
    '-filter:a', 'atempo=' + tempo.toFixed(5), '-vn', '-c:a', 'libmp3lame', '-b:a', '64k', output,
  ], { encoding: 'utf8' });
  if (retimed.status !== 0) throw new Error('Не удалось подогнать длительность сцены ' + scene.id + ': ' + retimed.stderr.slice(-1200));
  const outputSeconds = durationSeconds(output);
  if (outputSeconds > targetSeconds) throw new Error('Озвучка сцены ' + scene.id + ' длиннее её тайминга: ' + outputSeconds.toFixed(3) + ' сек.');
  durations[scene.id] = { sourceSeconds: Number(sourceSeconds.toFixed(3)), seconds: Number(outputSeconds.toFixed(3)), tempo: Number(tempo.toFixed(4)), voice, sha256: hash };
  console.log('Сцена ' + scene.id + ': ' + sourceSeconds.toFixed(2) + ' → ' + outputSeconds.toFixed(2) + ' сек, скорость ×' + tempo.toFixed(2) + ', ' + voice + '.');
}

fs.writeFileSync(path.join(DEMO, 'audio', 'durations.json'), JSON.stringify(durations, null, 2) + '\n');

const starts = [0, 10, 25, 40, 52, 67, 82, 97, 112];
const ends = [10, 25, 40, 52, 67, 82, 97, 112, 120];
const toTime = (seconds) => {
  const ms = Math.round(seconds * 1000);
  const h = String(Math.floor(ms / 3600000)).padStart(2, '0');
  const m = String(Math.floor((ms % 3600000) / 60000)).padStart(2, '0');
  const s = String(Math.floor((ms % 60000) / 1000)).padStart(2, '0');
  const f = String(ms % 1000).padStart(3, '0');
  return h + ':' + m + ':' + s + ',' + f;
};
const srt = narration.scenes.map((scene, i) => (i + 1) + '\n' + toTime(starts[i]) + ' --> ' + toTime(ends[i]) + '\n' + scene.text + '\n').join('\n');
fs.writeFileSync(path.join(DEMO, 'chatra-demo.ru.srt'), srt);
console.log('Созданы девять русских озвучек и SRT по таймкодам сцен.');
