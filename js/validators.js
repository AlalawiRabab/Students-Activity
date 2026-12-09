/**
 * validators.js — التحقق من المدخلات والملفات
 */
import {
  MAX_IMAGE_SIZE,
  MAX_PDF_SIZE,
  ALLOWED_IMAGE_TYPES,
  ALLOWED_DOCUMENT_TYPES,
  SECTION_FILE_MAX_SIZE,
  SECTION_FILE_TYPES,
  COMPETITION_FILE_MAX_SIZE,
  COMPETITION_FILE_TYPES,
  PARENT_MAX_IMAGE_SIZE,
  PARENT_MAX_VIDEO_SIZE,
  PARENT_MAX_AUDIO_SIZE,
  PARENT_IMAGE_TYPES,
} from './config.js?v=avfix2';
import { getFileExtension } from './utils.js?v=avfix2';

const EXT_BY_MIME = {
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
  'image/webp': ['webp'],
  'application/pdf': ['pdf'],
};

export function validateRequired(value, label = 'الحقل') {
  if (value == null || String(value).trim() === '') {
    return `${label} مطلوب`;
  }
  return null;
}

export function validateLength(value, label, min, max) {
  const len = String(value ?? '').trim().length;
  if (len < min || len > max) {
    return `${label} يجب أن يكون بين ${min} و ${max} حرفاً`;
  }
  return null;
}

export function validatePassword(password) {
  const p = String(password || '');
  if (p.length < 8) return 'كلمة المرور يجب ألا تقل عن 8 أحرف';
  if (!/[A-Za-z]/.test(p) || !/[0-9]/.test(p)) {
    return 'كلمة المرور يجب أن تحتوي على حروف وأرقام';
  }
  return null;
}

export function validateEmail(email) {
  const e = String(email || '').trim();
  if (!e) return 'البريد الإلكتروني مطلوب';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return 'صيغة البريد غير صحيحة';
  return null;
}

/** اسم مستخدم لتسجيل الدخول: 3–32 حرفاً، أحرف إنجليزية/أرقام/_ . - */
export function validateUsername(username) {
  const u = String(username || '').trim();
  if (!u) return 'اسم المستخدم مطلوب';
  if (u.length < 3 || u.length > 32) {
    return 'اسم المستخدم يجب أن يكون بين 3 و 32 حرفاً';
  }
  if (!/^[A-Za-z0-9._-]+$/.test(u)) {
    return 'اسم المستخدم يقبل أحرفاً إنجليزية وأرقاماً و . _ - فقط';
  }
  return null;
}

/**
 * @param {File} file
 * @param {'image'|'document'} mode
 */
export function validateFile(file, mode = 'document') {
  if (!file) return { ok: false, error: 'لم يتم اختيار ملف' };

  const mime = file.type;
  const ext = getFileExtension(file.name);
  const allowed =
    mode === 'image' ? ALLOWED_IMAGE_TYPES : ALLOWED_DOCUMENT_TYPES;

  if (!allowed.includes(mime)) {
    return {
      ok: false,
      error: 'نوع الملف غير مسموح. المسموح: JPG, PNG, WEBP' + (mode === 'image' ? '' : ', PDF'),
    };
  }

  const expectedExts = EXT_BY_MIME[mime] || [];
  if (!expectedExts.includes(ext)) {
    return {
      ok: false,
      error: 'امتداد الملف لا يطابق نوعه الحقيقي',
    };
  }

  const max = mime === 'application/pdf' ? MAX_PDF_SIZE : MAX_IMAGE_SIZE;
  if (file.size <= 0) return { ok: false, error: 'الملف فارغ' };
  if (file.size > max) {
    const mb = max / (1024 * 1024);
    return {
      ok: false,
      error: `حجم الملف يتجاوز الحد المسموح (${mb} م.ب)`,
    };
  }

  return { ok: true, mime, ext, max };
}

/**
 * ملفات أقسام رائدة النشاط: PDF / Word / Excel / صور
 * @param {File} file
 */
export function validateSectionFile(file) {
  if (!file) return { ok: false, error: 'لم يتم اختيار ملف' };
  const ext = getFileExtension(file.name);
  const spec = SECTION_FILE_TYPES[ext];
  if (!spec) {
    return {
      ok: false,
      error: `«${file.name}»: نوع غير مسموح. المسموح: PDF، Word، Excel، JPG، PNG، WEBP، GIF`,
    };
  }
  if (file.type && !spec.accept.includes(file.type)) {
    return { ok: false, error: `«${file.name}»: امتداد الملف لا يطابق نوعه الحقيقي` };
  }
  if (file.size <= 0) return { ok: false, error: `«${file.name}»: الملف فارغ` };
  if (file.size > SECTION_FILE_MAX_SIZE) {
    const mb = SECTION_FILE_MAX_SIZE / (1024 * 1024);
    return { ok: false, error: `«${file.name}»: الحجم يتجاوز الحد المسموح (${mb} م.ب)` };
  }
  return { ok: true, ext, mime: spec.mime, kind: spec.kind };
}

/**
 * ملفات المسابقات: PDF / صور / Word / PowerPoint
 * @param {File} file
 */
export function validateCompetitionFile(file) {
  if (!file) return { ok: false, error: 'لم يتم اختيار ملف' };
  const ext = getFileExtension(file.name);
  const spec = COMPETITION_FILE_TYPES[ext];
  if (!spec) {
    return {
      ok: false,
      error: `«${file.name}»: نوع غير مسموح. المسموح: PDF، Word، PowerPoint، JPG، PNG، WEBP، GIF`,
    };
  }
  if (file.type && !spec.accept.includes(file.type)) {
    return { ok: false, error: `«${file.name}»: امتداد الملف لا يطابق نوعه الحقيقي` };
  }
  if (file.size <= 0) return { ok: false, error: `«${file.name}»: الملف فارغ` };
  if (file.size > COMPETITION_FILE_MAX_SIZE) {
    const mb = COMPETITION_FILE_MAX_SIZE / (1024 * 1024);
    return { ok: false, error: `«${file.name}»: الحجم يتجاوز الحد المسموح (${mb} م.ب)` };
  }
  return { ok: true, ext, mime: spec.mime, kind: spec.kind };
}

const PARENT_IMAGE_EXTS = { 'image/jpeg': ['jpg', 'jpeg'], 'image/png': ['png'], 'image/webp': ['webp'] };

/** صور «بعيون أهالينا» وأغلفة المناسبات: JPG / PNG / WEBP حتى 5 م.ب */
export function validateParentImage(file) {
  if (!file) return { ok: false, error: 'لم يتم اختيار صورة' };
  const ext = getFileExtension(file.name);
  const mime = PARENT_IMAGE_TYPES.find((m) => PARENT_IMAGE_EXTS[m].includes(ext));
  if (!mime || (file.type && file.type !== mime && !(mime === 'image/jpeg' && file.type === 'image/pjpeg'))) {
    return { ok: false, error: `«${file.name}»: الصور المقبولة JPG أو PNG أو WEBP فقط` };
  }
  if (file.size <= 0) return { ok: false, error: `«${file.name}»: الملف فارغ` };
  if (file.size > PARENT_MAX_IMAGE_SIZE) {
    return { ok: false, error: `«${file.name}»: حجم الصورة يتجاوز 5 ميجابايت` };
  }
  return { ok: true, ext: ext === 'jpeg' ? 'jpg' : ext, mime, kind: 'image' };
}

const PARENT_VIDEO_EXTS = {
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
};

/** فيديو مشاركة الأهالي: MP4 / MOV / WEBM حتى 50 م.ب */
export function validateParentVideo(file) {
  if (!file) return { ok: false, error: 'لم يتم اختيار فيديو' };
  const ext = getFileExtension(file.name);
  const mime = PARENT_VIDEO_EXTS[ext];
  if (!mime) {
    return { ok: false, error: `«${file.name}»: الفيديو المقبول MP4 أو MOV أو WEBM فقط` };
  }
  if (file.type && !file.type.startsWith('video/') && file.type !== 'application/octet-stream') {
    return { ok: false, error: `«${file.name}»: نوع الفيديو غير مدعوم` };
  }
  if (file.size <= 0) return { ok: false, error: `«${file.name}»: الملف فارغ` };
  if (file.size > PARENT_MAX_VIDEO_SIZE) {
    return { ok: false, error: `«${file.name}»: حجم الفيديو يتجاوز 50 ميجابايت` };
  }
  let resolvedMime = file.type?.startsWith('video/') ? file.type.split(';')[0].trim() : mime;
  if (resolvedMime === 'video/x-m4v') resolvedMime = 'video/mp4';
  return { ok: true, ext, mime: resolvedMime, kind: 'video' };
}

const PARENT_AUDIO_EXTS = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  webm: 'audio/webm',
};

/** صوت مشاركة الأهالي: MP3 / M4A / AAC / WAV / OGG / WEBM حتى 15 م.ب */
export function validateParentAudio(file) {
  if (!file) return { ok: false, error: 'لم يتم اختيار ملف صوتي' };
  const ext = getFileExtension(file.name);
  const mime = PARENT_AUDIO_EXTS[ext];
  if (!mime && !(file.type && file.type.startsWith('audio/'))) {
    return { ok: false, error: `«${file.name}»: الصوت المقبول MP3 أو M4A أو AAC أو WAV أو OGG أو WEBM` };
  }
  if (file.size <= 0) return { ok: false, error: `«${file.name}»: الملف فارغ` };
  if (file.size > PARENT_MAX_AUDIO_SIZE) {
    return { ok: false, error: `«${file.name}»: حجم الملف الصوتي يتجاوز 15 ميجابايت` };
  }
  const resolvedExt = ext || (file.type.includes('webm') ? 'webm' : file.type.includes('mp4') || file.type.includes('aac') ? 'm4a' : 'mp3');
  let resolvedMime = file.type?.startsWith('audio/') ? file.type.split(';')[0].trim() : mime || 'audio/mpeg';
  if (resolvedMime === 'audio/mp3') resolvedMime = 'audio/mpeg';
  if (resolvedMime === 'audio/x-m4a' || resolvedMime === 'audio/m4a') resolvedMime = 'audio/mp4';
  if (resolvedMime === 'audio/x-wav' || resolvedMime === 'audio/wave') resolvedMime = 'audio/wav';
  if (resolvedMime === 'audio/x-aac') resolvedMime = 'audio/aac';
  return {
    ok: true,
    ext: resolvedExt,
    mime: resolvedMime,
    kind: 'audio',
  };
}

export function sanitizeBackupDetails(obj) {
  if (!obj || typeof obj !== 'object') return {};
  const forbidden = [
    'password',
    'passwd',
    'token',
    'access_token',
    'refresh_token',
    'secret',
    'service_role',
    'role',
    'authorization',
    'jwt',
  ];
  const out = {};
  Object.keys(obj).forEach((key) => {
    if (forbidden.includes(key.toLowerCase())) return;
    out[key] = obj[key];
  });
  return out;
}
