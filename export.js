// تصدير الحلقة إلى PDF أو PowerPoint بتصميم الشرائح (1920×1080)
(function () {
  const W = 1920, H = 1080, PAD = 128;
  const C = { light: '#FBF7EE', ink: '#3A3448', head: '#8A5E0E', rule: '#E3D3AE', vbg: '#F2E8D2', vink: '#5A3D0A',
    gold: '#D9A441', goldTxt: '#E0B252', dark: '#17182B', night: '#121326', cream: '#F7F1E3', dInk: '#E9E1CF', dV: '#23253F' };
  const F = { kufi: "'Noto Kufi Arabic', Tahoma, sans-serif", body: "'Noto Naskh Arabic', Tahoma, serif", amiri: "'Amiri', 'Times New Roman', serif" };
  const LIBS = {
    pdf: 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js',
    pptx: 'https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js'
  };

  const loadScript = src => new Promise((res, rej) => {
    if (document.querySelector('script[data-lib="' + src + '"]')) return res();
    const s = document.createElement('script'); s.src = src; s.dataset.lib = src;
    s.onload = res; s.onerror = () => rej(new Error('تعذّر تحميل مكتبة التصدير')); document.head.appendChild(s);
  });
  async function fonts() {
    try { await Promise.all(['700 40px "Noto Kufi Arabic"', '400 40px "Noto Naskh Arabic"', '400 40px "Amiri"'].map(f => document.fonts.load(f, 'بسم الله'))); } catch (e) { }
  }
  function svgImg(svg) {
    return new Promise(res => {
      if (!svg) return res(null);
      let s = svg;
      const vb = (s.match(/viewBox="([^"]+)"/) || [])[1];
      const [, , vw, vh] = (vb || '0 0 1600 800').split(/\s+/).map(Number);
      s = s.replace(/^<svg/, '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="' + vw + '" height="' + vh + '"');
      const img = new Image();
      img.onload = () => res(img); img.onerror = () => res(null);
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
    });
  }
  function cover(ctx, img, x, y, w, h) {
    const r = Math.max(w / img.width, h / img.height), iw = img.width * r, ih = img.height * r;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); ctx.restore();
  }
  function wrap(ctx, text, maxW) {
    const words = String(text).split(/\s+/).filter(Boolean), lines = [];
    let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
    }
    if (cur) lines.push(cur);
    return lines;
  }
  function txt(ctx, s, x, y, font, color, align) {
    ctx.font = font; ctx.fillStyle = color; ctx.direction = 'rtl'; ctx.textAlign = align || 'right'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(s, x, y);
  }
  function rrect(ctx, x, y, w, h, r, fill) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); }

  // ---------- بناء قائمة الشرائح ----------
  const P = { font: '400 37px ' + F.body, lh: 66, gap: 22 };
  const V = { font: '400 42px ' + F.amiri, lh: 78, gap: 22, padY: 20, padX: 40 };
  const TOP = 220, BOTTOM = H - 96, CW = W - 2 * PAD;

  function paginate(ctx, title, blocks, theme) {
    const slides = []; let cur = null, y = 0;
    const open = () => { cur = { type: 'text', title, theme, blocks: [], notes: [] }; slides.push(cur); y = TOP; };
    open();
    for (const b of blocks) {
      const isV = b.v, st = isV ? V : P;
      ctx.font = st.font;
      let lines = wrap(ctx, b.t, CW - (isV ? 2 * V.padX + 8 : 0));
      while (lines.length) {
        const extra = isV ? 2 * V.padY : 0, room = BOTTOM - y - extra;
        let n = Math.floor(room / st.lh);
        if (n < 1 || (isV && n < lines.length && cur.blocks.length)) { open(); continue; }
        n = Math.min(n, lines.length);
        const part = lines.slice(0, n); lines = lines.slice(n);
        cur.blocks.push({ v: isV, lines: part, y });
        cur.notes.push(part.join(' '));
        y += part.length * st.lh + extra + st.gap;
        if (lines.length) open();
      }
    }
    slides.forEach((s, i) => { s.k = i + 1; s.n = slides.length; s.notes = s.notes.join(' '); });
    return slides.filter(s => s.blocks.length);
  }

  function widgetPoints(w, ep) {
    if (!w) return null;
    const pts = [];
    const it = w.items || [];
    switch (w.type) {
      case 'reveal': case 'flip': case 'steps': case 'lineage':
        it.forEach(([a, b]) => pts.push(b ? a + ': ' + b : a)); if (w.end) pts.push(w.end); break;
      case 'chain': it.forEach((a, i) => pts.push((i + 1) + '. ' + a)); break;
      case 'toggle': pts.push(w.a[0] + ': ' + w.a[1], w.b[0] + ': ' + w.b[1]); break;
      case 'timeline': it.forEach(([n, a, b]) => pts.push(n + ': من ' + a + ' إلى ' + b + ' ' + (w.unit || ''))); break;
      case 'bars': it.forEach(([n, v]) => pts.push(n + ': ' + v.toLocaleString('ar-EG') + ' ' + (w.unit || ''))); break;
      case 'choice': it.forEach(([q, a, , why]) => pts.push(q + ' ← ' + a + '. ' + why)); break;
      case 'lots': pts.push('قرعةٌ بين عبد الله وبين ' + w.start + ' من الإبل، تزيد ' + w.step + ' كل مرة، حتى وقعت على الإبل عند ' + w.end + '.'); break;
      default: return null;
    }
    return { title: w.title || '', pts };
  }

  function plan(ctx, ep, SC) {
    const out = [{ type: 'cover', scene: (ep.chapters[0] || {}).scene || 'cover', notes: ep.title + '. ' + ep.summary }];
    ep.chapters.forEach((c, ci) => {
      const t = c.title;
      if (c.scene && SC[c.scene] && ci > 0) out.push({ type: 'scene', scene: c.scene, title: t, caption: c.caption || '', notes: t });
      const blocks = c.paras.map(p => p.startsWith('V|') ? { v: true, t: p.slice(2) } : { v: false, t: p });
      out.push(...paginate(ctx, t, blocks, 'light'));
      if (c.lesson) out.push({ type: 'lesson', text: c.lesson, notes: 'الدرس: ' + c.lesson });
      const wp = widgetPoints(c.widget, ep);
      if (wp && wp.pts.length) out.push(...paginate(ctx, wp.title || (c.short + ' · خلاصة'), wp.pts.map(x => ({ v: false, t: '• ' + x })), 'dark'));
    });
    if (ep.quiz && ep.quiz.length) {
      out.push(...paginate(ctx, 'اختبر نفسك · الأسئلة والأجوبة', ep.quiz.map(([q, o, c], i) => ({ v: false, t: (i + 1) + '. ' + q + ' ← ' + o[c] })), 'dark'));
    }
    out.push({ type: 'final', items: ep.lessons || [], notes: (ep.lessons || []).join('. ') });
    return out;
  }

  // ---------- رسم الشرائح ----------
  async function draw(ctx, s, ep, imgs) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
    if (s.type === 'cover') {
      ctx.fillStyle = C.night; ctx.fillRect(0, 0, W, H);
      if (imgs[s.scene]) cover(ctx, imgs[s.scene], 0, 0, W, H);
      const g = ctx.createLinearGradient(W, 0, 0, 0); g.addColorStop(0, 'rgba(18,19,38,.92)'); g.addColorStop(.6, 'rgba(18,19,38,.55)'); g.addColorStop(1, 'rgba(18,19,38,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      txt(ctx, 'الحبيب… كأنك تراه · الحلقة ' + ep.num, W - PAD, 330, '700 36px ' + F.kufi, C.goldTxt);
      ctx.font = '800 104px ' + F.kufi; const tl = wrap(ctx, ep.title, 1100);
      tl.forEach((l, i) => txt(ctx, l, W - PAD, 470 + i * 140, '800 104px ' + F.kufi, '#FBF3E2'));
      ctx.font = '400 38px ' + F.body; const sl = wrap(ctx, ep.summary, 1000).slice(0, 4);
      sl.forEach((l, i) => txt(ctx, l, W - PAD, 470 + tl.length * 140 + 30 + i * 64, '400 38px ' + F.body, '#E9DCC6'));
      return;
    }
    if (s.type === 'scene') {
      ctx.fillStyle = C.night; ctx.fillRect(0, 0, W, H);
      if (imgs[s.scene]) cover(ctx, imgs[s.scene], 0, 0, W, H);
      const g = ctx.createLinearGradient(0, H, 0, H - 340); g.addColorStop(0, 'rgba(23,24,43,.95)'); g.addColorStop(1, 'rgba(23,24,43,0)');
      ctx.fillStyle = g; ctx.fillRect(0, H - 340, W, 340);
      const [a, b] = s.title.split('·').map(x => x.trim());
      if (b) txt(ctx, a, W - PAD, H - 190, '700 34px ' + F.kufi, C.goldTxt);
      txt(ctx, b || a, W - PAD, H - 110, '800 68px ' + F.kufi, '#FBF3E2');
      if (s.caption) txt(ctx, s.caption, PAD, H - 110, '400 30px ' + F.body, '#E9DCC6', 'left');
      return;
    }
    if (s.type === 'lesson') {
      ctx.fillStyle = C.dark; ctx.fillRect(0, 0, W, H);
      rrect(ctx, W - PAD - 12, 300, 12, 480, 6, C.gold);
      txt(ctx, 'الدرس', W - PAD - 48, 360, '700 40px ' + F.kufi, C.goldTxt);
      ctx.font = '800 72px ' + F.kufi; const ls = wrap(ctx, s.text, CW - 60);
      ls.forEach((l, i) => txt(ctx, l, W - PAD - 48, 480 + i * 120, '800 72px ' + F.kufi, C.cream));
      return;
    }
    if (s.type === 'final') {
      ctx.fillStyle = C.gold; ctx.fillRect(0, 0, W, H);
      txt(ctx, 'دروس الحلقة ' + ep.num, W - PAD, 210, '800 72px ' + F.kufi, '#1E1A2C');
      let y = 320; const items = s.items.slice(0, 9);
      const fs = items.length > 6 ? 34 : 40, lh = fs * 1.6;
      items.forEach((l, i) => {
        txt(ctx, (i + 1).toLocaleString('ar-EG'), W - PAD, y, '800 ' + (fs + 6) + 'px ' + F.kufi, '#5A3A0A');
        ctx.font = '700 ' + fs + 'px ' + F.kufi; const ls = wrap(ctx, l, CW - 90);
        ls.forEach((x, j) => txt(ctx, x, W - PAD - 80, y + j * lh, '700 ' + fs + 'px ' + F.kufi, '#1E1A2C'));
        y += ls.length * lh + 18;
      });
      txt(ctx, 'نسأل الله الصدق والقبول والإخلاص', W - PAD, H - 90, '600 36px ' + F.kufi, '#1E1A2C');
      return;
    }
    // نص
    const dark = s.theme === 'dark';
    ctx.fillStyle = dark ? C.dark : C.light; ctx.fillRect(0, 0, W, H);
    txt(ctx, s.title, W - PAD, 150, '700 34px ' + F.kufi, dark ? C.goldTxt : C.head);
    ctx.font = '700 34px ' + F.kufi; const tw = ctx.measureText(s.title).width;
    const counter = s.n > 1 ? s.k + ' / ' + s.n : '';
    ctx.font = '400 24px ' + F.body; const cw = counter ? ctx.measureText(counter).width + 24 : 0;
    ctx.fillStyle = dark ? '#3A3B58' : C.rule; ctx.fillRect(PAD + cw, 138, Math.max(0, CW - tw - 24 - cw), 3);
    if (counter) txt(ctx, counter, PAD, 150, '400 24px ' + F.body, dark ? '#9A93AE' : '#8A7F6A', 'left');
    for (const b of s.blocks) {
      if (b.v) {
        const h = b.lines.length * V.lh + 2 * V.padY;
        rrect(ctx, PAD, b.y, CW, h, 20, dark ? C.dV : C.vbg);
        rrect(ctx, W - PAD - 6, b.y, 6, h, 3, '#C99A3E');
        b.lines.forEach((l, i) => txt(ctx, l, W - PAD - V.padX, b.y + V.padY + (i + 1) * V.lh - 22, V.font, dark ? '#F3E3BE' : C.vink));
      } else {
        b.lines.forEach((l, i) => txt(ctx, l, W - PAD, b.y + (i + 1) * P.lh - 20, P.font, dark ? C.dInk : C.ink));
      }
    }
  }

  async function render(ep, SC, onProgress) {
    await fonts();
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    const slides = plan(ctx, ep, SC);
    const imgs = {};
    for (const k of new Set(slides.filter(s => s.scene).map(s => s.scene))) imgs[k] = await svgImg(SC[k]);
    const out = [];
    for (let i = 0; i < slides.length; i++) {
      await draw(ctx, slides[i], ep, imgs);
      out.push({ jpg: cv.toDataURL('image/jpeg', 0.86), notes: slides[i].notes || '' });
      onProgress && onProgress(i + 1, slides.length);
      if (i % 4 === 3) await new Promise(r => setTimeout(r, 0));
    }
    return out;
  }

  async function toPDF(pages) {
    await loadScript(LIBS.pdf);
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'px', format: [W, H], hotfixes: ['px_scaling'], compress: true });
    pages.forEach((p, i) => { if (i) doc.addPage([W, H], 'landscape'); doc.addImage(p.jpg, 'JPEG', 0, 0, W, H); });
    return doc.output('blob');
  }
  async function toPPTX(pages, ep) {
    await loadScript(LIBS.pptx);
    const pp = new window.PptxGenJS(); pp.layout = 'LAYOUT_WIDE'; pp.title = 'الحبيب كأنك تراه - الحلقة ' + ep.num; pp.rtlMode = true;
    pages.forEach(p => { const s = pp.addSlide(); s.addImage({ data: p.jpg, x: 0, y: 0, w: 13.333, h: 7.5 }); if (p.notes) s.addNotes(p.notes); });
    return pp.write({ outputType: 'blob' });
  }

  let dlP = null;
  function downloads() {
    if (!dlP) dlP = (window.claude && window.claude.use) ? Promise.resolve(window.claude.use('downloads')).catch(() => null) : Promise.resolve(null);
    return Promise.race([dlP, new Promise(r => setTimeout(() => r(null), 4000))]);
  }
  setTimeout(downloads, 0);

  async function save(blob, filename) {
    const d = await downloads();
    if (d) { await d.save({ filename, data: blob }); return 'saved'; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    return 'saved';
  }

  window.HabibExport = {
    async run(kind, ep, SC, onProgress) {
      const pages = await render(ep, SC, onProgress);
      const blob = kind === 'pdf' ? await toPDF(pages) : await toPPTX(pages, ep);
      const name = 'الحبيب كأنك تراه - الحلقة ' + ep.num + ' - ' + ep.title.replace(/[ﷺ]/g, '').replace(/[^\p{L}\p{N} ._-]/gu, '').trim() + (kind === 'pdf' ? '.pdf' : '.pptx');
      return save(blob, name.replace(/\s+/g, ' '));
    }
  };
})();
