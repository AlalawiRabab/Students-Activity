/**
 * parents-ui.js — عناصر عرض مشتركة لـ «بعيون أهالينا»: صور كسولة + عارض صور
 */
import { createEl, clearElement, logDev, getFileExtension } from './utils.js?v=avfix2';
import { icon } from './icons.js?v=avfix2';

/** تطبيع خفيف للـ MIME داخل الواجهة (يتوافق مع parents-service.normalizeMediaMime) */
function uiNormalizeMime(mime = '', path = '', kind = '') {
  const ext = getFileExtension(path || '');
  if (ext === 'mov') return 'video/quicktime';
  if (ext === 'm4a') return 'audio/mp4';
  if (ext === 'mp3') return 'audio/mpeg';
  if (ext === 'wav') return 'audio/wav';
  if (ext === 'aac') return 'audio/aac';
  if (ext === 'webm') return kind === 'audio' || String(mime).startsWith('audio/') ? 'audio/webm' : 'video/webm';
  let m = String(mime || '').split(';')[0].trim().toLowerCase();
  if (m === 'audio/mp3') m = 'audio/mpeg';
  if (m === 'audio/x-m4a' || m === 'audio/m4a') m = 'audio/mp4';
  if (m === 'audio/x-wav' || m === 'audio/wave') m = 'audio/wav';
  if (m === 'audio/x-aac') m = 'audio/aac';
  if (!m || m === 'application/octet-stream') {
    const map = {
      mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav',
      ogg: 'audio/ogg', webm: kind === 'audio' ? 'audio/webm' : 'video/webm',
      mp4: kind === 'audio' ? 'audio/mp4' : 'video/mp4', mov: 'video/quicktime',
    };
    return map[ext] || '';
  }
  if (kind === 'audio' && m === 'video/webm') return 'audio/webm';
  if (kind === 'audio' && m === 'video/mp4') return 'audio/mp4';
  return m;
}

let observer = null;
const starters = new WeakMap();

function runOnce(el) {
  const fn = starters.get(el);
  if (!fn) return;
  starters.delete(el);
  if (observer) observer.unobserve(el);
  fn();
}

function lazy(el, start) {
  if (typeof IntersectionObserver === 'undefined') {
    start();
    return;
  }
  if (!observer) {
    observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          runOnce(e.target);
        });
      },
      { rootMargin: '300px 0px', threshold: 0.01 }
    );
  }
  starters.set(el, start);
  observer.observe(el);
  // عناصر أعلى الصفحة قد لا تُبلَّغ فوراً في بعض البيئات — ابدأ إن كانت ظاهرة
  requestAnimationFrame(() => {
    if (!starters.has(el) || !el.isConnected) return;
    const rect = el.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight || 0;
    if (rect.bottom >= -300 && rect.top <= vh + 300) runOnce(el);
  });
}

/**
 * صورة تُحمَّل عند اقترابها من الشاشة
 * @param {{ getUrl: () => Promise<string>, alt?: string, className?: string, fit?: 'cover'|'contain' }} opts
 */
export function lazyImage({ getUrl, alt = '', className = 'pe-img', fit = 'cover' }) {
  const box = createEl('div', { className: `${className} ${className}--loading`, 'aria-busy': 'true' }, [
    createEl('span', { className: 'spinner spinner--dark', 'aria-hidden': 'true' }),
  ]);
  lazy(box, async () => {
    try {
      const url = await getUrl();
      // لا نضع loading=lazy هنا: الصورة تُنشأ خارج الـ DOM حتى يكتمل التحميل،
      // والتحميل الكسول يتم مسبقاً عبر IntersectionObserver.
      const img = createEl('img', {
        alt,
        decoding: 'async',
        src: url,
        style: `object-fit:${fit}`,
      });
      img.addEventListener('load', () => {
        box.replaceChildren(img);
        box.classList.remove(`${className}--loading`);
        box.removeAttribute('aria-busy');
      });
      img.addEventListener('error', () => markFailed(box, className, 'تعذّر تحميل الصورة'));
      if (img.complete && img.naturalWidth) {
        box.replaceChildren(img);
        box.classList.remove(`${className}--loading`);
        box.removeAttribute('aria-busy');
      }
    } catch (err) {
      logDev('image', err);
      markFailed(box, className, 'تعذّر تحميل الصورة');
    }
  });
  return box;
}

function markFailed(box, className, message = 'تعذّر تحميل المرفق') {
  box.classList.remove(`${className}--loading`);
  box.classList.add(`${className}--failed`);
  box.removeAttribute('aria-busy');
  box.replaceChildren(
    icon('image', { size: 26 }),
    createEl('span', { className: 'muted pe-media-failed', textContent: message })
  );
}

/**
 * عارض صور بملء الشاشة مع التنقل (يدعم الجوال)
 * @param {{ getUrl: () => Promise<string>, alt?: string }[]} items
 * @param {number} start
 * @param {string} [caption]
 */
export function openLightbox(items, start = 0, caption = '') {
  if (!items.length) return;
  let index = start;
  const stage = createEl('div', { className: 'preview-stage' });
  const counter = createEl('span', { className: 'muted' });
  const actions = createEl('div', { className: 'preview-head__actions' });
  const overlay = createEl('div', {
    className: 'preview-overlay pe-lightbox',
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': 'عرض الصورة',
  }, [
    createEl('div', { className: 'preview-box' }, [
      createEl('div', { className: 'preview-head' }, [
        createEl('div', { className: 'preview-head__titles' }, [
          createEl('strong', { dir: 'auto', textContent: caption || 'صورة' }),
          counter,
        ]),
        actions,
      ]),
      stage,
      createEl('div', { className: 'pe-lightbox__nav' }, [
        // تُملأ أدناه إن وُجدت عدة صور
      ]),
    ]),
  ]);

  const navBar = overlay.querySelector('.pe-lightbox__nav');

  const btn = (label, iconName, fn, cls = 'btn btn--ghost btn--sm pe-lightbox__btn') => {
    const b = createEl('button', { type: 'button', className: cls }, [
      icon(iconName, { size: 20 }),
      createEl('span', { className: 'btn__label', textContent: label }),
    ]);
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      fn();
    });
    return b;
  };
  const close = () => {
    document.removeEventListener('keydown', onKey);
    // إزالة المصدر من العرض؛ إبطال blob الجماعي عند مغادرة الصفحة (bindMediaBlobLifecycle)
    clearElement(stage);
    overlay.remove();
  };
  const go = (d) => {
    if (items.length < 2) return;
    index = (index + d + items.length) % items.length;
    render();
  };
  const onKey = (e) => {
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') go(1);
    else if (e.key === 'ArrowRight') go(-1);
  };
  if (items.length > 1) {
    actions.append(
      btn('السابق', 'chevronRight', () => go(-1)),
      btn('التالي', 'chevronLeft', () => go(1))
    );
    navBar.append(
      btn('السابق', 'chevronRight', () => go(-1), 'btn btn--ghost pe-lightbox__fab'),
      btn('التالي', 'chevronLeft', () => go(1), 'btn btn--ghost pe-lightbox__fab')
    );
  } else {
    navBar.remove();
  }
  actions.append(btn('إغلاق', 'close', close, 'btn btn--primary btn--sm pe-lightbox__btn'));

  async function render() {
    const cur = items[index];
    counter.textContent = items.length > 1 ? `${index + 1} / ${items.length}` : '';
    clearElement(stage);
    stage.appendChild(createEl('div', { className: 'preview-loading' }, [
      createEl('span', { className: 'spinner spinner--dark', 'aria-hidden': 'true' }),
      createEl('span', { textContent: 'جارٍ تحميل الصورة...' }),
    ]));
    try {
      const url = await cur.getUrl();
      if (items[index] !== cur || !overlay.isConnected) return;
      clearElement(stage);
      stage.appendChild(createEl('img', {
        className: 'preview-image',
        src: url,
        alt: cur.alt || '',
        decoding: 'async',
      }));
    } catch (err) {
      logDev(err);
      clearElement(stage);
      stage.appendChild(createEl('p', { className: 'muted', textContent: 'تعذّر تحميل الصورة' }));
    }
  }

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(overlay);
  render();
}

/** شبكة صور مصغّرة (لوحة الإدارة) */
export function postGallery(images, { getUrl, caption }) {
  if (!images.length) return null;
  const items = images.map((img, i) => ({ getUrl: () => getUrl(img), alt: `صورة ${i + 1}` }));
  const grid = createEl('div', { className: `pe-gallery pe-gallery--${Math.min(images.length, 5)}` });
  images.forEach((img, i) => {
    const b = createEl('button', { type: 'button', className: 'pe-gallery__item', 'aria-label': `عرض الصورة ${i + 1}` }, [
      lazyImage({ getUrl: () => getUrl(img), className: 'pe-img' }),
    ]);
    b.addEventListener('click', () => openLightbox(items, i, caption));
    grid.appendChild(b);
  });
  return grid;
}

/**
 * عرض كبير للمشاركات المنشورة: صورة بعرض البطاقة دون قص،
 * مع تنقّل ومؤشر عند تعدد الصور، وفتح عارض عند الضغط.
 */
export function postMediaLarge(images, { getUrl, caption }) {
  if (!images.length) return null;
  const items = images.map((img, i) => ({ getUrl: () => getUrl(img), alt: `صورة ${i + 1}` }));
  let index = 0;

  const frame = createEl('div', { className: 'pe-media' });
  const stage = createEl('button', {
    type: 'button',
    className: 'pe-media__stage',
    'aria-label': 'تكبير الصورة',
  });
  const counter = createEl('span', { className: 'pe-media__counter', hidden: images.length < 2 });
  const dots = createEl('div', { className: 'pe-media__dots', hidden: images.length < 2, role: 'tablist', 'aria-label': 'صور المشاركة' });
  const prev = createEl('button', {
    type: 'button',
    className: 'pe-media__nav pe-media__nav--prev',
    'aria-label': 'الصورة السابقة',
    hidden: images.length < 2,
  }, [icon('chevronRight', { size: 22 })]);
  const next = createEl('button', {
    type: 'button',
    className: 'pe-media__nav pe-media__nav--next',
    'aria-label': 'الصورة التالية',
    hidden: images.length < 2,
  }, [icon('chevronLeft', { size: 22 })]);

  if (images.length > 1) {
    images.forEach((_, i) => {
      const dot = createEl('button', {
        type: 'button',
        className: 'pe-media__dot',
        role: 'tab',
        'aria-label': `الصورة ${i + 1}`,
      });
      dot.addEventListener('click', (e) => {
        e.stopPropagation();
        index = i;
        show();
      });
      dots.appendChild(dot);
    });
  }

  function show() {
    clearElement(stage);
    stage.appendChild(
      lazyImage({
        getUrl: () => getUrl(images[index]),
        className: 'pe-media__img',
        alt: `صورة ${index + 1}`,
        fit: 'contain',
      })
    );
    if (images.length > 1) {
      counter.hidden = false;
      counter.textContent = `${index + 1} / ${images.length}`;
      [...dots.children].forEach((d, i) => {
        d.classList.toggle('is-active', i === index);
        d.setAttribute('aria-selected', i === index ? 'true' : 'false');
      });
    }
  }

  prev.addEventListener('click', (e) => {
    e.stopPropagation();
    index = (index - 1 + images.length) % images.length;
    show();
  });
  next.addEventListener('click', (e) => {
    e.stopPropagation();
    index = (index + 1) % images.length;
    show();
  });
  stage.addEventListener('click', () => openLightbox(items, index, caption));

  frame.append(stage, prev, next, counter, dots);
  show();
  return frame;
}

function formatMediaDuration(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '—:—';
  const s = Math.round(sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function mediaErrorMessage(el, mime = '') {
  const code = el?.error?.code;
  const mimeL = String(mime || '').toLowerCase();
  const looksWebm = mimeL.includes('webm') || mimeL.includes('ogg');
  if (code === 2) return 'انقطع التحميل مؤقتاً. يمكنك إعادة المحاولة.';
  if (code === 3) return 'تعذّر فك ترميز هذا المرفق على الجهاز الحالي.';
  if (code === 4 || looksWebm) {
    const probe = document.createElement(el?.tagName?.toLowerCase() === 'video' ? 'video' : 'audio');
    const support = mime ? probe.canPlayType(mime) : '';
    if (!support && looksWebm) {
      return 'هذه الصيغة (WebM/OGG) غير مدعومة على هذا الجهاز. جرّبي Safari/Chrome على جهاز آخر أو ارفعي MP3/M4A.';
    }
    if (code === 4) return 'صيغة المرفق غير مدعومة على هذا المتصفح.';
  }
  return 'تعذّر تشغيل هذا المرفق';
}

function markAvFailed(box, className, message, onRetry) {
  box.classList.remove(`${className}--loading`);
  box.classList.add(`${className}--failed`);
  box.removeAttribute('aria-busy');
  const children = [
    icon('image', { size: 26 }),
    createEl('span', { className: 'muted pe-media-failed', textContent: message }),
  ];
  if (typeof onRetry === 'function') {
    const retry = createEl('button', {
      type: 'button',
      className: 'btn btn--ghost btn--sm pe-av__retry',
    }, [createEl('span', { textContent: 'إعادة المحاولة' })]);
    retry.addEventListener('click', (e) => {
      e.stopPropagation();
      onRetry();
    });
    children.push(retry);
  }
  box.replaceChildren(...children);
}

/**
 * مشغّل فيديو/صوت كسول (بدون تشغيل تلقائي) مع مدة وإعادة محاولة وملء شاشة للفيديو
 * @param {{ getUrl: () => Promise<string>, mime?: string, kind: 'video'|'audio', className?: string }} opts
 */
export function lazyAvPlayer({ getUrl, mime = '', kind, className = 'pe-av' }) {
  const box = createEl('div', {
    className: `${className} ${className}--loading ${className}--${kind}`,
    'aria-busy': 'true',
  }, [createEl('span', { className: 'spinner spinner--dark', 'aria-hidden': 'true' })]);

  let loadGen = 0;

  const mount = async () => {
    const gen = ++loadGen;
    box.className = `${className} ${className}--loading ${className}--${kind}`;
    box.setAttribute('aria-busy', 'true');
    box.replaceChildren(createEl('span', { className: 'spinner spinner--dark', 'aria-hidden': 'true' }));

    try {
      const url = await getUrl();
      if (gen !== loadGen || !box.isConnected) return;

      const useBlob = String(url).startsWith('blob:');
      const el = createEl(kind, {
        className: `${className}__el`,
        controls: true,
        controlsList: 'nodownload',
        // Signed URL يدعم Range؛ Blob يُحمَّل كاملاً — للفيديو عبر Blob نؤجّل حتى التشغيل
        preload: kind === 'video' && useBlob ? 'none' : 'metadata',
        playsInline: true,
      });
      el.setAttribute('playsinline', '');
      el.setAttribute('webkit-playsinline', '');
      if (kind === 'video') {
        el.setAttribute('controlslist', 'nodownload');
        try { el.setAttribute('disablePictureInPicture', ''); } catch { /* ignore */ }
      }

      // <source type> أدق من type على العنصر — يساعد Safari على اختيار المفكّك
      const source = createEl('source', { src: url });
      if (mime) source.setAttribute('type', mime);
      el.appendChild(source);

      const durationEl = createEl('span', {
        className: `${className}__duration`,
        hidden: kind !== 'audio',
        textContent: 'المدة: —:—',
      });

      const showReady = () => {
        if (gen !== loadGen || !box.isConnected) return;
        const shellKids = [el];
        if (kind === 'audio') shellKids.push(durationEl);
        if (kind === 'video') {
          const fsBtn = createEl('button', {
            type: 'button',
            className: `btn btn--ghost btn--sm ${className}__fs`,
            'aria-label': 'ملء الشاشة',
          }, [createEl('span', { textContent: 'ملء الشاشة' })]);
          fsBtn.addEventListener('click', async (e) => {
            e.stopPropagation();
            try {
              if (document.fullscreenElement) await document.exitFullscreen();
              else if (el.requestFullscreen) await el.requestFullscreen();
              else if (el.webkitEnterFullscreen) el.webkitEnterFullscreen();
            } catch (err) {
              logDev('fullscreen', err);
            }
          });
          shellKids.push(fsBtn);
        }
        box.replaceChildren(
          createEl('div', { className: `${className}__shell` }, shellKids)
        );
        box.classList.remove(`${className}--loading`);
        box.classList.remove(`${className}--failed`);
        box.removeAttribute('aria-busy');
      };

      el.addEventListener('loadedmetadata', () => {
        if (kind === 'audio' && Number.isFinite(el.duration)) {
          durationEl.textContent = `المدة: ${formatMediaDuration(el.duration)}`;
          durationEl.hidden = false;
        }
        showReady();
      });

      el.addEventListener('error', () => {
        if (gen !== loadGen) return;
        const msg = mediaErrorMessage(el, mime);
        logDev('av MediaError', { code: el.error?.code, message: el.error?.message, mime });
        markAvFailed(box, className, msg, () => {
          loadGen += 1;
          mount();
        });
      });

      if (kind === 'video' && useBlob) {
        el.addEventListener(
          'play',
          () => {
            if (el.preload === 'none') {
              el.preload = 'metadata';
              try { el.load(); } catch { /* ignore */ }
            }
          },
          { once: true }
        );
        showReady();
      } else {
        try { el.load(); } catch { /* ignore */ }
        setTimeout(() => {
          if (gen !== loadGen) return;
          if (!box.classList.contains(`${className}--loading`)) return;
          showReady();
        }, 1500);
      }
    } catch (err) {
      if (gen !== loadGen) return;
      logDev('av', err);
      markAvFailed(box, className, 'تعذّر تحميل هذا المرفق', () => {
        loadGen += 1;
        mount();
      });
    }
  };

  lazy(box, () => { mount(); });
  return box;
}

/**
 * مرفقات المشاركة: صور كبيرة + فيديو + صوت
 * @param {{ images?: object[], media?: object[], imageItems?: object[], videoItem?: object|null, audioItem?: object|null }} post
 * @param {{ getUrl: (item: object) => Promise<string>, caption?: string, compact?: boolean }} opts
 */
export function postAttachments(post, { getUrl, caption = '', compact = false }) {
  const media = post.media || post.images || [];
  const images = post.imageItems || media.filter((m) => (m.kind || 'image') === 'image');
  const video = post.videoItem || media.find((m) => m.kind === 'video') || null;
  const audio = post.audioItem || media.find((m) => m.kind === 'audio') || null;
  if (!images.length && !video && !audio) return null;

  const wrap = createEl('div', { className: compact ? 'pe-attachments pe-attachments--compact' : 'pe-attachments' });
  if (images.length) {
    wrap.appendChild(
      compact
        ? postGallery(images, { getUrl, caption })
        : postMediaLarge(images, { getUrl, caption })
    );
  }
  if (video) {
    wrap.appendChild(
      createEl('div', { className: 'pe-av-block' }, [
        createEl('span', { className: 'pe-av-block__label', textContent: 'فيديو' }),
        lazyAvPlayer({
          getUrl: () => getUrl(video),
          mime: uiNormalizeMime(video.mime_type, video.storage_path, 'video'),
          kind: 'video',
          className: compact ? 'pe-av pe-av--sm' : 'pe-av',
        }),
      ])
    );
  }
  if (audio) {
    wrap.appendChild(
      createEl('div', { className: 'pe-av-block' }, [
        createEl('span', { className: 'pe-av-block__label', textContent: 'تسجيل صوتي' }),
        lazyAvPlayer({
          getUrl: () => getUrl(audio),
          mime: uiNormalizeMime(audio.mime_type, audio.storage_path, 'audio'),
          kind: 'audio',
          className: compact ? 'pe-av pe-av--sm' : 'pe-av',
        }),
      ])
    );
  }
  return wrap;
}
