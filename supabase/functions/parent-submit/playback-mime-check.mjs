/**
 * فحص محلي سريع لتطبيع MIME وتشخيص CSP — بدون شبكة.
 * تشغيل: node supabase/functions/parent-submit/playback-mime-check.mjs
 */

const MIME_BY_EXT = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
};

function getFileExtension(filename = '') {
  const m = String(filename).toLowerCase().match(/\.([a-z0-9]+)$/);
  return m ? m[1] : '';
}

function normalizeMediaMime(mime = '', path = '', kind = '') {
  const ext = getFileExtension(path);
  if (ext === 'mov') return 'video/quicktime';
  if (ext === 'm4a') return 'audio/mp4';
  if (ext === 'mp3') return 'audio/mpeg';
  if (ext === 'wav') return 'audio/wav';
  if (ext === 'aac') return 'audio/aac';
  if (ext === 'webm') {
    return kind === 'audio' ? 'audio/webm' : kind === 'video' ? 'video/webm' : (String(mime).startsWith('audio/') ? 'audio/webm' : 'video/webm');
  }
  let m = String(mime || '').split(';')[0].trim().toLowerCase();
  if (m === 'audio/mp3') m = 'audio/mpeg';
  if (m === 'audio/x-m4a' || m === 'audio/m4a') m = 'audio/mp4';
  if (m === 'audio/x-wav' || m === 'audio/wave') m = 'audio/wav';
  if (m === 'audio/x-aac') m = 'audio/aac';
  if (!m || m === 'application/octet-stream' || m === 'binary/octet-stream') {
    const fromExt = MIME_BY_EXT[ext] || '';
    if (fromExt === 'video/webm' && kind === 'audio') return 'audio/webm';
    if (fromExt === 'video/mp4' && kind === 'audio') return 'audio/mp4';
    return fromExt;
  }
  if (kind === 'audio' && m === 'video/webm') return 'audio/webm';
  if (kind === 'audio' && m === 'video/mp4') return 'audio/mp4';
  return m;
}

const cases = [
  ['', 'posts/x/a.m4a', 'audio', 'audio/mp4'],
  ['application/octet-stream', 'posts/x/a.mp3', 'audio', 'audio/mpeg'],
  ['audio/x-m4a', 'posts/x/a.m4a', 'audio', 'audio/mp4'],
  ['audio/webm;codecs=opus', 'posts/x/a.webm', 'audio', 'audio/webm'],
  ['video/mp4', 'posts/x/v.mp4', 'video', 'video/mp4'],
  ['', 'posts/x/v.mov', 'video', 'video/quicktime'],
  ['video/mp4', 'posts/x/v.mov', 'video', 'video/quicktime'],
  ['video/webm', 'posts/x/a.webm', 'audio', 'audio/webm'],
];

let failed = 0;
for (const [mime, path, kind, expect] of cases) {
  const got = normalizeMediaMime(mime, path, kind);
  const ok = got === expect;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${kind} ${path} mime=${JSON.stringify(mime)} → ${got}`);
  if (!ok) {
    console.log(`      expected ${expect}`);
    failed += 1;
  }
}

// محاكاة قرار CSP: media-src يجب أن يسمح بـ blob و supabase
const sampleCsp =
  "default-src 'self'; img-src 'self' blob: data: https://*.supabase.co; media-src 'self' blob: https://*.supabase.co;";
const hasMediaSrc = /media-src[^;]*blob:/.test(sampleCsp) && /media-src[^;]*supabase/.test(sampleCsp);
console.log(`${hasMediaSrc ? 'PASS' : 'FAIL'}  CSP media-src allows blob + supabase`);
if (!hasMediaSrc) failed += 1;

console.log(failed ? `\nFAILED ${failed}` : '\nALL PASS');
process.exit(failed ? 1 : 0);
