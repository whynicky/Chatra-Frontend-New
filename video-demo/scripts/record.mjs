import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { chromium } from '@playwright/test';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEMO = path.resolve(HERE, '..');
const FRONT = path.resolve(DEMO, '..');
const BACKEND = path.resolve(FRONT, '..', 'App-Backend-with-avatar');
const CACHE = path.join(DEMO, '.cache');
const CAPTURES = path.join(DEMO, 'remotion', 'public', 'captures');
const BASE = process.env.CHATRA_BASE_URL || 'http://127.0.0.1:3000';
const API = process.env.CHATRA_API_URL || 'http://127.0.0.1:8000';
const CLASS_NAME = 'Информатика 10 класс';
const DEMO_PASSWORD = 'ChatraDemo26!';
const TEACHER = 'marina.sokolova@chatra-demo.net';
const STUDENT_1 = 'alina.morozova@chatra-demo.net';
const STUDENT_2 = 'timur.akhmetov@chatra-demo.net';

fs.mkdirSync(CACHE, { recursive: true });
fs.mkdirSync(CAPTURES, { recursive: true });
const statePath = (name) => path.join(CACHE, name + '.json');
const videoPath = (name) => path.join(CAPTURES, name + '.webm');
const browser = await chromium.launch({ headless: true });
const problems = [];

async function newContext(role, stateFile, recordPath) {
  const options = {
    viewport: { width: 1920, height: 1080 },
    screen: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
    locale: 'ru-RU',
    timezoneId: 'Asia/Almaty',
    colorScheme: 'light',
  };
  if (stateFile && fs.existsSync(stateFile)) options.storageState = stateFile;
  if (recordPath) options.recordVideo = { dir: CAPTURES, size: { width: 1920, height: 1080 } };
  const context = await browser.newContext(options);
  await context.addInitScript(() => {
    try { localStorage.setItem('org_type', 'university'); localStorage.setItem('_lang', 'ru'); } catch {}
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => problems.push(role + ': ' + e.message));
  return { context, page };
}

async function installCursor(page) {
  await page.addStyleTag({ content: 'html,body,*{cursor:none!important} #chatra-demo-cursor{position:fixed;left:0;top:0;width:32px;height:40px;z-index:2147483647;pointer-events:none;transform:translate(-100px,-100px);filter:drop-shadow(0 1px 1px rgba(29,29,31,.22))} #chatra-demo-cursor svg{display:block}' });
  await page.evaluate(() => {
    const el = document.createElement('div'); el.id = 'chatra-demo-cursor';
    el.innerHTML = '<svg viewBox="0 0 26 34" width="28" height="36" aria-hidden="true"><path d="M3 2v25l6.4-6.2 4.4 9 4.2-2-4.7-8.7 9-.3L3 2Z" fill="#ffffff" stroke="#1d1d1f" stroke-width="1.8" stroke-linejoin="round"/><circle cx="4" cy="3" r="2.2" fill="#00b1c9"/></svg>';
    document.body.appendChild(el);
  });
}

function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

async function glide(page, x, y, duration = 300) {
  const from = await page.evaluate(() => {
    const el = document.getElementById('chatra-demo-cursor');
    const s = el ? getComputedStyle(el).transform : '';
    const m = s && s !== 'none' ? new DOMMatrixReadOnly(s) : null;
    return m ? { x: m.m41 + 12, y: m.m42 + 12 } : { x: 140, y: 160 };
  });
  const dx = x - from.x, dy = y - from.y;
  const p1 = { x: from.x + dx * 0.24 + (dy >= 0 ? -22 : 22), y: from.y + dy * 0.1 };
  const p2 = { x: from.x + dx * 0.78 + (dy >= 0 ? 18 : -18), y: from.y + dy * 0.86 };
  const frames = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14, u = 1 - t;
    frames.push({ x: u*u*u*from.x + 3*u*u*t*p1.x + 3*u*t*t*p2.x + t*t*t*x, y: u*u*u*from.y + 3*u*u*t*p1.y + 3*u*t*t*p2.y + t*t*t*y });
  }
  await page.evaluate(({ frames, duration }) => {
    const el = document.getElementById('chatra-demo-cursor');
    if (!el) return;
    el.getAnimations().forEach((animation) => animation.cancel());
    el.animate(frames.map((p, i) => ({ transform: 'translate(' + p.x + 'px,' + p.y + 'px)', offset: i / (frames.length - 1) })), { duration, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' });
  }, { frames, duration });
  await page.mouse.move(x, y, { steps: 14 });
  await page.waitForTimeout(duration);
}

async function point(page, locator, duration = 260) {
  await locator.waitFor({ state: 'visible', timeout: 15000 });
  const box = await locator.boundingBox();
  if (!box) throw new Error('Элемент вне кадра');
  const x = box.x + box.width * 0.52, y = box.y + box.height * 0.52;
  await glide(page, x, y, duration);
  return { x, y };
}

async function tap(page, locator, options = {}) {
  const { x, y } = await point(page, locator, options.duration || 260);
  await page.waitForTimeout(options.pause || 140);
  await page.evaluate(({ x, y }) => {
    const el = document.getElementById('chatra-demo-cursor');
    if (el) { el.style.setProperty('--x', x + 'px'); el.style.setProperty('--y', y + 'px'); el.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(.91)'; }
  }, { x, y });
  await page.mouse.down();
  await page.waitForTimeout(85);
  await page.mouse.up();
  await page.evaluate(({ x, y }) => { const el = document.getElementById('chatra-demo-cursor'); if (el) el.style.transform = 'translate(' + x + 'px,' + y + 'px)'; }, { x, y }).catch(() => {});
  await page.waitForTimeout(130).catch(() => {});
}

async function typeNaturally(page, locator, text, delay = 30) {
  await tap(page, locator, { duration: 210, pause: 100 });
  await locator.pressSequentially(text, { delay });
}

async function record(name, role, action) {
  const { context, page } = await newContext(role, null, videoPath(name));
  const recordStartedAt = Date.now();
  const segments = [];
  let openSegment = null;
  const segmentStart = () => { if (openSegment !== null) throw new Error('Сегмент записи уже открыт.'); openSegment = Date.now() - recordStartedAt; };
  const segmentEnd = () => { if (openSegment !== null) { segments.push([openSegment, Date.now() - recordStartedAt]); openSegment = null; } };
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await installCursor(page);
  await page.waitForTimeout(750);
  await action(page, context, { segmentStart, segmentEnd });
  segmentEnd();
  await page.waitForTimeout(180);
  const video = page.video();
  await page.close();
  const rawVideoPath = video ? await video.path() : null;
  const fullVideoPath = path.join(CACHE, name + '-full.webm');
  if (video) await video.saveAs(fullVideoPath);
  const crops = segments.length ? segments : [[0, Date.now() - recordStartedAt]];
  const outputs = crops.map((_, i) => crops.length === 1 ? videoPath(name) : videoPath(name + String.fromCharCode(97 + i)));
  for (let i = 0; i < crops.length; i++) {
    const [start, end] = crops[i];
    const outPath = outputs[i];
    if (fs.existsSync(outPath)) fs.unlinkSync(outPath);
    const run = spawnSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', fullVideoPath, '-ss', (start / 1000).toFixed(3), '-t', (Math.max(250, end - start) / 1000).toFixed(3), '-an', '-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '5', '-crf', '30', '-b:v', '0', outPath], { encoding: 'utf8' });
    if (run.status !== 0) throw new Error('Не удалось обрезать клип ' + name + ': ' + run.stderr.slice(-1200));
    console.log(name + (crops.length > 1 ? String.fromCharCode(97 + i) : '') + ': ' + path.relative(DEMO, outPath));
  }
  if (rawVideoPath && fs.existsSync(rawVideoPath)) fs.unlinkSync(rawVideoPath);
  await context.close();
  return outputs;
}

async function signIn(page, email) {
  await page.goto(BASE + '/org', { waitUntil: 'domcontentloaded' });
  await tap(page, page.getByRole('button', { name: /Университет/ }));
  await tap(page, page.getByRole('button', { name: 'Продолжить', exact: true }));
  await page.waitForURL('**/login', { timeout: 15000 });
  await typeNaturally(page, page.locator('#login-email'), email, 36);
  await typeNaturally(page, page.locator('#login-password'), DEMO_PASSWORD, 60);
  await tap(page, page.locator('button.auth-submit'), { duration: 460 });
  await page.waitForURL((url) => url.pathname === '/', { timeout: 20000 });
  await page.waitForTimeout(700);
}

async function joinByCode(page, code, dialogIsOpen = false) {
  if (!dialogIsOpen) await tap(page, page.getByRole('button', { name: 'Войти по коду', exact: true }).first());
  const first = page.locator('.code-box').first();
  await tap(page, first, { duration: 380, pause: 100 });
  await first.pressSequentially(code, { delay: 120 });
  await page.locator('.join-found').waitFor({ state: 'visible', timeout: 12000 });
  const joinButton = page.getByRole('button', { name: /Войти в предмет/ });
  await tap(page, joinButton, { duration: 450 });
  await page.locator('.join-modal').waitFor({ state: 'hidden', timeout: 12000 });
  await page.locator('.class-card').filter({ hasText: CLASS_NAME }).first().waitFor({ state: 'visible', timeout: 15000 });
}

async function openClass(page, classId) {
  const card = page.locator('.class-card').filter({ hasText: CLASS_NAME }).first();
  await card.waitFor({ state: 'visible', timeout: 15000 });
  await tap(page, card);
  await page.waitForFunction((id) => window.location.pathname === '/classes/' + id, classId, { timeout: 15000 });
}

async function openAssignmentTab(page) {
  await tap(page, page.locator('.tab-btn').filter({ hasText: 'Задания' }));
  await page.locator('.tab-action-bar').waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});
}

async function getCourseIdAndCode(page) {
  const chip = page.locator('.card-code-chip').last();
  await chip.waitFor({ state: 'visible', timeout: 20000 });
  const codeText = (await chip.innerText()).replace(/\s+/g, '').trim();
  const courseCard = chip.locator('xpath=ancestor::div[contains(@class,"class-card")]');
  const href = await courseCard.getAttribute('data-class-id');
  let classId = href ? Number(href) : null;
  if (!classId) {
    const links = page.locator('.class-card');
    const count = await links.count();
    for (let i = count - 1; i >= 0; i--) {
      const cls = links.nth(i);
      if ((await cls.innerText()).includes(CLASS_NAME)) {
        const match = (await cls.getAttribute('onclick') || '').match(/(\d+)/);
        if (match) classId = Number(match[1]);
        break;
      }
    }
  }
  if (!classId) {
    const response = await page.request.get(API + '/api/classes/');
    const rows = await response.json();
    const row = rows.find((x) => x.name === CLASS_NAME);
    if (row) classId = row.id;
  }
  if (!classId || !codeText) throw new Error('Не удалось прочитать код или id предмета из интерфейса');
  return { classId, inviteCode: codeText };
}

async function attachSeed(classId) {
  const result = spawnSync(path.join(BACKEND, 'venv', 'bin', 'python3'), ['scripts/demo_seed.py', '--attach-to-class', String(classId)], {
    cwd: BACKEND,
    encoding: 'utf8',
    env: { ...process.env, DATABASE_URL: 'postgresql://chatra_demo@127.0.0.1:55432/chatra_demo', APP_ENV: 'development', APP_BASE_URL: API, UPLOAD_DIR: '/private/tmp/chatra-demo-uploads' },
    maxBuffer: 1024 * 1024,
  });
  if (result.status !== 0) throw new Error('Seed данных не завершился: ' + (result.stderr || result.stdout).slice(-1600));
  console.log('Демо-материалы добавлены в предмет.');
  const ids = result.stdout.match(/DEMO_POST_ID=(\d+) DEMO_ASSIGNMENT_ID=(\d+)/);
  if (!ids) throw new Error('Скрипт seed не вернул id demo-записей.');
  return { postId: Number(ids[1]), assignmentId: Number(ids[2]) };
}

async function waitForApiReady() {
  for (let i = 0; i < 30; i++) {
    try {
      const r = await fetch(API + '/health');
      if (r.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error('FastAPI недоступен: ' + API);
}

await waitForApiReady();
if (process.argv.includes('--scene-01-only')) {
  const savedState = JSON.parse(fs.readFileSync(path.join(CACHE, 'demo-state.json'), 'utf8'));
  await record('scene-01', 'teacher', async (page, context, clip) => {
    await signIn(page, TEACHER);
    await page.locator('.class-card').filter({ hasText: CLASS_NAME }).first().waitFor({ state: 'visible', timeout: 15000 });
    await openClass(page, Number(savedState.classId));
    clip.segmentStart();
    await glide(page, 1280, 500, 700);
    clip.segmentEnd();
  });
  await browser.close();
  console.log('Перезаписана сцена 01.');
  process.exit(0);
}
await record('scene-03', 'teacher', async (page, context, clip) => {
  await signIn(page, TEACHER);
  const createSubject = page.getByRole('button', { name: 'Создать предмет', exact: true }).first();
  await createSubject.waitFor({ state: 'visible', timeout: 15000 });
  clip.segmentStart();
  await tap(page, createSubject);
  await typeNaturally(page, page.locator('#create-class-name'), CLASS_NAME, 46);
  await typeNaturally(page, page.locator('#create-class-description'), 'Компьютерные сети, протоколы и устройство интернета.', 30);
  await typeNaturally(page, page.locator('#create-class-period'), '2026/2027', 90);
  const create = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/classes/');
  await tap(page, page.getByRole('button', { name: 'Создать предмет', exact: true }).last());
  clip.segmentEnd();
  const response = await create;
  if (!response.ok()) throw new Error('Создание предмета завершилось HTTP ' + response.status());
  const created = await response.json();
  const info = { classId: created.id, inviteCode: created.invite_code };
  // Класс уже создан; закрываем необязательный экран оформления обложки,
  // который может ждать медленную генерацию изображения.
  const closeCover = page.getByRole('button', { name: 'Закрыть', exact: true }).last();
  await tap(page, closeCover);
  const codeChip = page.locator('.class-card').filter({ hasText: CLASS_NAME }).last().locator('.card-code-chip');
  await codeChip.waitFor({ state: 'visible', timeout: 20000 });
  const chipCode = (await codeChip.innerText()).replace(/\s+/g, '').trim();
  if (chipCode) info.inviteCode = chipCode;
  clip.segmentStart();
  await glide(page, 1470, 745, 480);
  clip.segmentEnd();
  await fs.promises.writeFile(path.join(CACHE, 'demo-state.json'), JSON.stringify(info, null, 2));
});

const demoState = JSON.parse(fs.readFileSync(path.join(CACHE, 'demo-state.json'), 'utf8'));
const classId = Number(demoState.classId);
const code = String(demoState.inviteCode || '');
if (!classId || !code) throw new Error('Нужны classId и 6-значный код из сцены 3.');

// Студент 1 вступает до записи: его ожидающая сдача будет частью исходных данных.
{
  const { context, page } = await newContext('student-seed', null, null);
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await installCursor(page);
  await signIn(page, STUDENT_1);
  await joinByCode(page, code);
  await context.close();
}
const seedIds = await attachSeed(classId);
Object.assign(demoState, seedIds);
fs.writeFileSync(path.join(CACHE, 'demo-state.json'), JSON.stringify(demoState, null, 2));

// Сцена 4 показывает отдельный Chromium-контекст и вход второго студента.
await record('scene-04', 'student', async (page, context, clip) => {
  await signIn(page, STUDENT_2);
  await tap(page, page.getByRole('button', { name: 'Войти по коду', exact: true }).first());
  clip.segmentStart();
  await joinByCode(page, code, true);
  const studentClass = page.locator('.class-card').filter({ hasText: CLASS_NAME }).first();
  await tap(page, studentClass);
  await page.waitForFunction((id) => window.location.pathname === '/classes/' + id, classId, { timeout: 15000 });
  await page.waitForTimeout(2500);
  clip.segmentEnd();
});

await record('scene-01', 'teacher', async (page, context, clip) => {
  await signIn(page, TEACHER);
  await page.locator('.class-card').filter({ hasText: CLASS_NAME }).first().waitFor({ state: 'visible', timeout: 15000 });
  await openClass(page, classId);
  clip.segmentStart();
  await glide(page, 1280, 500, 700);
  clip.segmentEnd();
});

await record('scene-02', 'student', async (page, context, clip) => {
  await signIn(page, STUDENT_1);
  await page.locator('.class-card').filter({ hasText: CLASS_NAME }).first().waitFor({ state: 'visible', timeout: 15000 });
  clip.segmentStart();
  await tap(page, page.getByRole('link', { name: /Открыть календарь/ }));
  const upcomingDay = page.locator('.strip-day').filter({ has: page.locator('.strip-badge') }).first();
  await upcomingDay.waitFor({ state: 'visible', timeout: 15000 });
  await tap(page, upcomingDay);
  await page.locator('.detail-card').first().waitFor({ state: 'visible', timeout: 15000 });
  await glide(page, 1450, 580, 600);
  clip.segmentEnd();
});

await record('scene-05', 'teacher', async (page, context, clip) => {
  await signIn(page, TEACHER);
  await page.locator('.class-card').filter({ hasText: CLASS_NAME }).first().waitFor({ state: 'visible', timeout: 15000 });
  await openClass(page, classId);
  await page.getByText('Как браузер находит сайт', { exact: false }).first().waitFor({ state: 'visible', timeout: 15000 });
  await tap(page, page.getByText('Как браузер находит сайт', { exact: false }).first());
  await page.waitForFunction(({ id, postId }) => window.location.pathname === '/classes/' + id + '/lecture/' + postId, { id: classId, postId: demoState.postId }, { timeout: 15000 });
  await page.getByText('Конспект_по_сетям.docx', { exact: false }).waitFor({ state: 'visible', timeout: 20000 });
  clip.segmentStart();
  await tap(page, page.getByText('Конспект_по_сетям.docx', { exact: false }).first());
  await page.waitForURL('**/file/0', { timeout: 15000 });
  await page.locator('.docx-wrapper, .docx, .file-viewer').first().waitFor({ state: 'visible', timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(900);
  await glide(page, 1230, 590, 500);
  clip.segmentEnd();
});

await record('scene-06', 'teacher', async (page, context, clip) => {
  await signIn(page, TEACHER);
  await page.locator('.class-card').filter({ hasText: CLASS_NAME }).first().waitFor({ state: 'visible', timeout: 15000 });
  clip.segmentStart();
  await openClass(page, classId);
  const aiTab = page.locator('.tab-btn').filter({ hasText: 'ИИ-чат' });
  await tap(page, aiTab);
  const input = page.locator('textarea[placeholder="Спросите Chatra AI"]');
  await page.locator('.welcome').waitFor({ state: 'visible', timeout: 15000 });
  await typeNaturally(page, input, 'Чем DNS отличается от IP? Коротко по конспекту.', 42);
  const send = page.locator('.send-btn');
  const aiResponse = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname.includes('/api/ai/chat'), { timeout: 60000 });
  await tap(page, send, { duration: 300, pause: 100 });
  const response = await aiResponse;
  if (!response.ok()) throw new Error('ИИ-чат вернул HTTP ' + response.status());
  await page.locator('.msg-row.assistant .msg-bubble').last().waitFor({ state: 'visible', timeout: 45000 });
  await page.waitForFunction(() => {
    const nodes = [...document.querySelectorAll('.msg-row.assistant .msg-bubble')];
    return nodes.length && /DNS|адрес/i.test(nodes[nodes.length - 1].innerText) && !document.querySelector('.typing-bbl');
  }, { timeout: 60000 });
  await glide(page, 1170, 680, 450);
  clip.segmentEnd();
});

await record('scene-07a', 'teacher', async (page, context, clip) => {
  await signIn(page, TEACHER);
  await page.locator('.class-card').filter({ hasText: CLASS_NAME }).first().waitFor({ state: 'visible', timeout: 15000 });
  await openClass(page, classId);
  await openAssignmentTab(page);
  await tap(page, page.locator('.quick-action-btn').filter({ hasText: 'задание' }).last());
  await typeNaturally(page, page.locator('textarea[placeholder="Например: Контрольная работа по теме..."]'), 'Маршрут веб-запроса', 42);
  await typeNaturally(page, page.locator('textarea[placeholder="Подробное описание, требования, инструкции..."]'), 'Кратко объясните путь запроса от доменного имени до ответа сервера. Укажите роли DNS, IP и TCP.', 26);
  await typeNaturally(page, page.locator('textarea[placeholder="Название критерия"]'), 'Роли DNS, IP и TCP объяснены', 32);
  clip.segmentStart();
  const deadline = page.locator('input[type="datetime-local"]');
  await tap(page, deadline, { duration: 350, pause: 120 });
  await deadline.fill('2026-11-14T12:00');
  if (await deadline.inputValue() !== '2026-11-14T12:00') throw new Error('Дедлайн не отобразился в форме задания.');
  const create = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname.startsWith('/api/assignments'));
  await tap(page, page.getByRole('button', { name: 'Создать задание', exact: true }));
  const response = await create;
  if (!response.ok()) throw new Error('Создание задания завершилось HTTP ' + response.status());
  const assignment = await response.json();
  if (!assignment.deadline) throw new Error('Задание создалось без дедлайна.');
  demoState.recordingAssignmentId = assignment.id;
  fs.writeFileSync(path.join(CACHE, 'demo-state.json'), JSON.stringify(demoState, null, 2));
  await page.getByText('Маршрут веб-запроса', { exact: true }).first().waitFor({ state: 'visible', timeout: 15000 });
  await glide(page, 1240, 600, 420);
  clip.segmentEnd();
});

await record('scene-07b', 'student', async (page, context, clip) => {
  await signIn(page, STUDENT_2);
  await page.locator('.class-card').filter({ hasText: CLASS_NAME }).first().waitFor({ state: 'visible', timeout: 15000 });
  const assignmentId = demoState.recordingAssignmentId;
  await openClass(page, classId);
  await openAssignmentTab(page);
  const assignmentRow = page.locator('.item-row.assignment-item').filter({ hasText: 'Маршрут веб-запроса' }).first();
  await assignmentRow.waitFor({ state: 'visible', timeout: 15000 });
  await tap(page, assignmentRow);
  await page.waitForFunction(({ id, assignmentId }) => window.location.pathname === '/classes/' + id + '/assignments/' + assignmentId, { id: classId, assignmentId }, { timeout: 15000 });
  const answer = page.locator('textarea[placeholder*="ответ"], textarea[placeholder*="Ответ"], textarea.inp-ta').first();
  await answer.waitFor({ state: 'visible', timeout: 20000 });
  clip.segmentStart();
  await typeNaturally(page, answer, 'DNS находит IP-адрес по имени сайта. IP доставляет пакеты между сетями, а TCP следит за порядком и повторяет потерянные данные.', 30);
  const submitted = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/assignments/' + assignmentId + '/submit', { timeout: 30000 });
  await tap(page, page.getByRole('button', { name: /Отправить на проверку|Сдать работу|Отправить работу/ }));
  const submitResponse = await submitted;
  if (!submitResponse.ok()) throw new Error('Сдача задания завершилась HTTP ' + submitResponse.status());
  await page.locator('.awaiting-card').waitFor({ state: 'visible', timeout: 10000 });
  await glide(page, 1370, 740, 420);
  clip.segmentEnd();
});

await record('scene-08a', 'teacher', async (page, context, clip) => {
  await signIn(page, TEACHER);
  await page.locator('.class-card').filter({ hasText: CLASS_NAME }).first().waitFor({ state: 'visible', timeout: 15000 });
  const assignmentId = demoState.recordingAssignmentId;
  await openClass(page, classId);
  await openAssignmentTab(page);
  const assignmentRow = page.locator('.item-row.assignment-item').filter({ hasText: 'Маршрут веб-запроса' }).first();
  await assignmentRow.waitFor({ state: 'visible', timeout: 15000 });
  await tap(page, assignmentRow);
  await page.waitForFunction(({ id, assignmentId }) => window.location.pathname === '/classes/' + id + '/assignments/' + assignmentId, { id: classId, assignmentId }, { timeout: 15000 });
  await page.waitForTimeout(1200);
  await tap(page, page.getByRole('button', { name: 'Работы', exact: true }));
  await page.getByText('Тимур Ахметов', { exact: false }).waitFor({ state: 'visible', timeout: 15000 });
  clip.segmentStart();
  await tap(page, page.getByText('Тимур Ахметов', { exact: false }).first());
  await tap(page, page.getByRole('button', { name: 'Оценить вручную', exact: true }));
  await page.locator('.mgf-input').waitFor({ state: 'visible', timeout: 10000 });
  await typeNaturally(page, page.locator('.mgf-input'), '92', 160);
  await typeNaturally(page, page.locator('.mgf-textarea'), 'Верно описаны DNS и IP. Добавьте роль TCP в последовательность обмена.', 28);
  const grading = page.waitForResponse((r) => r.request().method() === 'POST' && new URL(r.url()).pathname.includes('/api/submissions/') && new URL(r.url()).pathname.endsWith('/grade'), { timeout: 30000 });
  await tap(page, page.getByRole('button', { name: 'Сохранить оценку', exact: true }));
  const gradeResponse = await grading;
  if (!gradeResponse.ok()) throw new Error('Оценка не сохранилась: HTTP ' + gradeResponse.status());
  await page.waitForTimeout(500);
  await glide(page, 1400, 725, 450);
  clip.segmentEnd();
});

await record('scene-08b', 'student', async (page, context, clip) => {
  await signIn(page, STUDENT_2);
  await page.locator('.class-card').filter({ hasText: CLASS_NAME }).first().waitFor({ state: 'visible', timeout: 15000 });
  await openClass(page, classId);
  await openAssignmentTab(page);
  const assignmentRow = page.locator('.item-row.assignment-item').filter({ hasText: 'Маршрут веб-запроса' }).first();
  await assignmentRow.waitFor({ state: 'visible', timeout: 15000 });
  await tap(page, assignmentRow);
  await page.waitForFunction(({ id, assignmentId }) => window.location.pathname === '/classes/' + id + '/assignments/' + assignmentId, { id: classId, assignmentId: demoState.recordingAssignmentId }, { timeout: 15000 });
  await page.getByText('Верно описаны DNS и IP', { exact: false }).waitFor({ state: 'visible', timeout: 20000 });
  clip.segmentStart();
  await glide(page, 1370, 650, 450);
  clip.segmentEnd();
});

const errors = [...new Set(problems)];
fs.writeFileSync(path.join(CACHE, 'browser-errors.json'), JSON.stringify(errors, null, 2));
if (errors.length) console.warn('Ошибки в страницах: ' + errors.join(' | '));
await browser.close();
console.log('Запись сцен завершена.');
