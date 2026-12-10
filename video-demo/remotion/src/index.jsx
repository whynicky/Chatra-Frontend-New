import React from 'react';
import { Composition, registerRoot, Sequence, OffthreadVideo, Audio, staticFile, useCurrentFrame, interpolate, Easing, AbsoluteFill } from 'remotion';
import narration from '../../narration.json';

const W = 1920;
const H = 1080;
const FPS = 30;
const duration = 3600;
const siteUrl = (process.env.CHATRA_SITE_URL || 'https://chatra.aican.cloud').replace('https://', '').replace('http://', '').split('/')[0];
const starts = [0, 300, 750, 1200, 1560, 2010, 2460, 2910, 3360];
const lengths = [300, 450, 450, 360, 450, 450, 450, 450, 240];
const captures = ['scene-01.mp4', 'scene-02.mp4', 'scene-03.mp4', 'scene-04.mp4', 'scene-05.mp4', 'scene-06.mp4', 'scene-07a.mp4', 'scene-08a.mp4', null];
const captions = ['Предметы и материалы', 'Календарь и дедлайны', 'Код класса', 'Вход по коду', 'Файл открыт на сайте', 'Ответ по материалам', 'Задание на проверку', 'Оценка + комментарий', ''];
const focus = [
  { origin: '72% 54%', end: '68% 56%', zoom: 1.055 },
  { origin: '75% 55%', end: '75% 55%', zoom: 1.08 },
  { origin: '14% 14%', end: '18% 17%', zoom: 1.38 },
  { origin: '65% 57%', end: '65% 57%', zoom: 1 },
  { origin: '74% 53%', end: '70% 58%', zoom: 1.1 },
  { origin: '100% 63%', end: '100% 60%', zoom: 1.02 },
  { origin: '75% 60%', end: '72% 58%', zoom: 1.1 },
  { origin: '72% 60%', end: '69% 58%', zoom: 1.1 },
];

const fade = (frame, start, end) => interpolate(frame, [start, end], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.22, 1, 0.36, 1) });

function LowerThird({ text, frame }) {
  if (!text) return null;
  const opacity = fade(frame, 16, 32) * (1 - fade(frame, 400, 424));
  const y = interpolate(frame, [16, 32], [30, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.22, 1, 0.36, 1) });
  return <div style={{ position: 'absolute', left: 72, bottom: 58, display: 'flex', alignItems: 'center', gap: 18, padding: '18px 26px 18px 20px', borderRadius: 14, background: 'rgba(29,29,31,.94)', color: '#fff', opacity, transform: 'translateY(' + y + 'px)', fontFamily: 'system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif', fontSize: 40, lineHeight: 1.12, fontWeight: 650, letterSpacing: '-.025em', boxShadow: '0 8px 24px rgba(29,29,31,.12)' }}>
    <span style={{ width: 4, height: 42, borderRadius: 3, background: '#00b1c9' }} />
    <span>{text}</span>
  </div>;
}

function OpeningTitle({ frame }) {
  const alpha = fade(frame, 7, 22) * (1 - fade(frame, 76, 91));
  const y1 = interpolate(frame, [7, 24], [18, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.22, 1, 0.36, 1) });
  const y2 = interpolate(frame, [17, 34], [18, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.22, 1, 0.36, 1) });
  return <div style={{ position: 'absolute', right: 64, top: 56, minWidth: 350, padding: '20px 25px', borderRadius: 16, background: 'rgba(245,245,247,.96)', border: '1px solid rgba(29,29,31,.08)', color: '#1d1d1f', opacity: alpha, fontFamily: 'system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif', boxShadow: '0 4px 18px rgba(29,29,31,.08)' }}>
    <div style={{ opacity: fade(frame, 7, 22), transform: 'translateY(' + y1 + 'px)', display: 'flex', alignItems: 'center', gap: 12, fontSize: 48, lineHeight: 1.05, fontWeight: 740, letterSpacing: '-.055em' }}>
      <span style={{ display: 'inline-block', width: 22, height: 22, borderRadius: 7, background: '#00b1c9' }} />Chatra
    </div>
    <div style={{ marginTop: 9, paddingLeft: 34, opacity: fade(frame, 17, 34), transform: 'translateY(' + y2 + 'px)', color: '#6e6e73', fontSize: 22, lineHeight: 1.25, fontWeight: 520 }}>Предметы, материалы и задания</div>
  </div>;
}

function EndCard({ frame }) {
  const words = [
    { text: 'Chatra', start: 12, size: 100, weight: 760, color: '#1d1d1f', gap: 0 },
    { text: 'Предметы, материалы и задания университета', start: 32, size: 38, weight: 520, color: '#6e6e73', gap: 28 },
    { text: siteUrl, start: 56, size: siteUrl.length > 28 ? 38 : 48, weight: 680, color: '#00899c', gap: 24 },
  ];
  return <AbsoluteFill style={{ background: '#f5f5f7', justifyContent: 'center', alignItems: 'center', fontFamily: 'system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif' }}>
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
      <div style={{ width: 54, height: 54, borderRadius: 16, background: '#00b1c9', marginBottom: 24, opacity: fade(frame, 3, 20), transform: 'translateY(' + interpolate(frame, [3, 20], [14, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) + 'px)' }} />
      {words.map((w, i) => {
        const a = fade(frame, w.start, w.start + 18);
        const y = interpolate(frame, [w.start, w.start + 18], [20, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.22, 1, 0.36, 1) });
        return <div key={i} style={{ marginTop: w.gap, fontSize: w.size, lineHeight: 1.12, fontWeight: w.weight, letterSpacing: i === 0 ? '-.055em' : '-.025em', color: w.color, opacity: a, transform: 'translateY(' + y + 'px)' }}>{w.text}</div>;
      })}
      <div style={{ width: 72, height: 3, marginTop: 48, borderRadius: 2, background: '#00b1c9', opacity: fade(frame, 76, 96) }} />
    </div>
  </AbsoluteFill>;
}

function Scene({ index }) {
  const frame = useCurrentFrame();
  const length = lengths[index];
  const clip = captures[index];
  const cam = focus[index] || { origin: '50% 50%', end: '50% 50%', zoom: 1 };
  const zoomStart = cam.zoom === 1 ? 1 : 1.015;
  const zoom = interpolate(frame, [0, length], [zoomStart, cam.zoom], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.22, 1, 0.36, 1) });
  const originX = interpolate(frame, [0, length], [parseFloat(cam.origin), parseFloat(cam.end)], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const originY = parseFloat(cam.origin.split(' ')[1]);
  const sourceA = index === 2 ? 'captures-60/scene-03a.mp4' : index === 6 ? 'captures-60/scene-07a.mp4' : index === 7 ? 'captures-60/scene-08a.mp4' : clip && 'captures-60/' + clip;
  const sourceB = index === 2 ? 'captures-60/scene-03b.mp4' : index === 6 ? 'captures-60/scene-07b.mp4' : index === 7 ? 'captures-60/scene-08b.mp4' : null;
  const switchAt = index === 2 ? 300 : index === 6 ? 195 : Math.floor(length / 2);
  const v = sourceA ? <OffthreadVideo src={staticFile(sourceA)} startFrom={0} volume={0} style={{ width: W, height: H, objectFit: 'cover', transform: 'scale(' + zoom + ')', transformOrigin: originX + '% ' + originY + '%' }} /> : null;
  const second = sourceB ? <OffthreadVideo src={staticFile(sourceB)} startFrom={0} volume={0} style={{ width: W, height: H, objectFit: 'cover', transform: 'scale(' + zoom + ')', transformOrigin: originX + '% ' + originY + '%' }} /> : null;
  const speech = <Audio src={staticFile('audio/scene-' + narration.scenes[index].id + '.mp3')} />;
  return <AbsoluteFill style={{ background: '#f5f5f7', overflow: 'hidden' }}>
    {index === 8 ? <EndCard frame={frame} /> : <>
      {sourceB ? <><Sequence durationInFrames={switchAt}>{v}</Sequence><Sequence from={switchAt} durationInFrames={length - switchAt}>{second}</Sequence></> : v}
      {index === 0 && <OpeningTitle frame={frame} />}
      <LowerThird text={captions[index]} frame={frame} />
    </>}
    {speech}
  </AbsoluteFill>;
}

function ChatraDemo() {
  return <AbsoluteFill style={{ background: '#f5f5f7' }}>
    {starts.map((start, index) => <Sequence key={index} from={start} durationInFrames={lengths[index]}>
      <Scene index={index} />
    </Sequence>)}
  </AbsoluteFill>;
}

function RemotionRoot() {
  return <Composition id="ChatraDemo" component={ChatraDemo} durationInFrames={duration} fps={FPS} width={W} height={H} />;
}

registerRoot(RemotionRoot);
