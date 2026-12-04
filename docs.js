/* Documents + Templates + the top-right view switcher.
   app.js calls CalDocs.init(api) once the person is signed in. Comments on documents reuse the normal comments table:
   node_id = "doc:<document id>:<page>"  (page 0 = the whole document), so both teams see them in the same activity feed. */
(function () {
  'use strict';
  const BUILTIN = [
    { id: 'dashboard', title: 'Dashboard Redesign', desc: 'Super Admin and Admin: dashboard, campaigns, reports and users, laptop and mobile, with confirmations and findings.', url: 'documents/Calybrate-Dashboard-Redesign.pdf', pages: 87, size: 29206078, tag: 'Super Admin + Admin' },
    { id: 'landing', title: 'Landing Page Redesign', desc: 'Home, Solutions, FAQ, Request a Demo and the mobile menu: current and suggested, with scroll flows.', url: 'documents/Calybrate-Landing-Page-Redesign.pdf', pages: 31, size: 10454368, tag: 'Public site' },
    { id: 'sysadmin', title: 'System Admin Redesign', desc: 'Dashboard, organizations, requests, consultants and reports, plus the 8-item sidebar plan with tabs.', url: 'documents/Calybrate-System-Admin-Redesign.pdf', pages: 17, size: 8442380, tag: 'System Admin' }
  ];
  const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  let api = null, view = 'roadmap', uploaded = [], pdfjs = null, cur = null, up = null, kind = 'comment', tab = 'page';
  const nodeId = (id, p) => `doc:${id}:${p}`;
  const parseNode = (nid) => { const m = /^doc:(.+):(\d+)$/.exec(nid || ''); return m ? { id: m[1], page: +m[2] } : null; };
  const allDocs = () => [...BUILTIN.map((d) => ({ ...d, builtin: true })), ...uploaded];
  const find = (id) => allDocs().find((d) => d.id === id);
  /* A document can hold several files. The first is the document itself; each extra one is a row of its own
     that points at it with parentId. Every file keeps its own comments. */
  const parentOf = (d) => (d && d.parentId ? uploaded.find((x) => x.id === d.parentId && !x.parentId) : null);
  const rootOf = (d) => parentOf(d) || d;
  const topDocs = () => allDocs().filter((d) => !parentOf(d));
  const filesOf = (r) => [r, ...uploaded.filter((x) => x.parentId === r.id).sort((a, b) => a.ts - b.ts)];
  const isMine = (d) => !d.builtin && !!api.profile() && d.uploaderId === api.profile().id;
  const fileLabel = (d) => d.fileName || d.title;
  const titleFrom = (name) => name.replace(/\.[A-Za-z0-9]{1,12}$/, '').replace(/[-_]+/g, ' ').trim().slice(0, 200) || name.slice(0, 200);
  const MAX_UPLOAD = 50 * 1024 * 1024;
  const mb = (n) => (n >= 1048576 ? (n / 1048576).toFixed(n >= 10485760 ? 0 : 1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
  /* file types: PDFs get the page viewer, everything else gets a single preview (shared with Meetings) */
  const extIn = (n) => ((/\.([A-Za-z0-9]{1,12})$/.exec(n || '') || [])[1] || '').toLowerCase();
  const extOf = (d) => (d.builtin ? 'pdf' : extIn(d.fileName || d.path) || (d.fileName || d.path ? '' : 'pdf'));
  const fileOf = (d) => ({ fileName: d.fileName || (extOf(d) ? 'file.' + extOf(d) : 'file'), mime: d.mime || '', size: d.size });
  const isPdf = (d) => extOf(d) === 'pdf' || (!extOf(d) && d.mime === 'application/pdf');
  const kindOf = (d) => (isPdf(d) ? 'pdf' : CalMeet.files.kind(fileOf(d)));
  const extLabel = (d) => (isPdf(d) ? 'pdf' : extOf(d) || 'file').slice(0, 5).toUpperCase();
  const extClass = (d) => (isPdf(d) ? 'pdf' : CalMeet.files.cls(fileOf(d)));
  function dlName(d) {
    if (d.builtin) return d.url.split('/').pop();
    const e = extOf(d), base = (d.title || '').replace(/[^\p{L}\p{M}\p{N}\u200d _.()-]+/gu, ' ').replace(/\s+/g, ' ').trim() || 'document';
    return !e || base.toLowerCase().endsWith('.' + e) ? base : `${base}.${e}`;
  }
  const IC = {
    map: '<circle cx="6" cy="6" r="2.4"/><circle cx="18" cy="6" r="2.4"/><circle cx="12" cy="18" r="2.4"/><path d="M8 7.2l3 8.4M16 7.2l-3 8.4"/>',
    doc: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>',
    tpl: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><path d="M13.5 17h7M17 13.5v7"/>',
    dl: '<path d="M12 4v11M7 10l5 5 5-5M4 20h16"/>', up: '<path d="M12 16V5M7 10l5-5 5 5M4 20h16"/>', eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1.1-4.3A8 8 0 1 1 21 12z"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', left: '<path d="M15 6l-6 6 6 6"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'
  };
  const sv = (k, c) => `<svg class="${c || 'si'}" viewBox="0 0 24 24">${IC[k]}</svg>`;

  /* ---------------- switcher + views ---------------- */
  function setView(v, push) {
    if (view === v && !push) return;
    if (v !== 'roadmap' && document.body.classList.contains('story')) { const x = $('[data-a="exit-story"]'); if (x) x.click(); }
    view = v;
    document.body.classList.toggle('view-docs', v === 'docs'); document.body.classList.toggle('view-tpl', v === 'tpl'); document.body.classList.toggle('view-mt', v === 'mt');
    $('#docs-view').hidden = v !== 'docs'; $('#tpl-view').hidden = v !== 'tpl'; $('#mt-view').hidden = v !== 'mt';
    $$('#switch button').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
    if (v !== 'docs') closeViewer(true);
    if (window.CalTpl) { if (v === 'tpl') CalTpl.show(); else CalTpl.hide(); }
    if (window.CalMeet) { if (v === 'mt') CalMeet.show(); else CalMeet.hide(); }
    if (v === 'docs') renderList();
    if (v === 'roadmap') { window.dispatchEvent(new Event('resize')); }
    const h = v === 'docs' ? '#documents' : v === 'tpl' ? '#templates' : v === 'mt' ? '#meetings' : '';
    if (location.hash !== h && !(h === '' && !location.hash)) history.replaceState(null, '', location.pathname + location.search + h);
  }
  function route() {
    const m = /^#documents(?:\/([^/]+)(?:\/(\d+))?)?$/.exec(location.hash || '');
    if (m) { setView('docs'); if (m[1] && find(m[1])) openDoc(m[1], +m[2] || 1); return; }
    if (/^#meetings\/?$/.test(location.hash || '')) { setView('mt'); return; }
    const tm = /^#templates(?:\/([^/]+))?$/.exec(location.hash || '');
    if (tm) { setView('tpl'); if (tm[1] && window.CalTpl) CalTpl.open(tm[1]); }
  }

  /* ---------------- list ---------------- */
  function groupComments(r) {
    const ids = new Set(filesOf(r).map((f) => f.id));
    return api.S().comments.filter((c) => { const n = parseNode(c.nodeId); return n && ids.has(n.id); });
  }
  function card(d) {
    const files = filesOf(d), many = files.length > 1, cs = groupComments(d), oi = cs.filter((c) => c.kind === 'issue' && !c.resolved).length, mine = isMine(d);
    return `<article class="dcard" data-doc="${api.esc(d.id)}">
      <div class="dthumb k-${extClass(d)}"${['pdf', 'image'].includes(kindOf(d)) ? ` data-thumb="${api.esc(d.id)}"` : ''}><span class="dpdf">${sv('doc', 'dsvg')}<b>${api.esc(extLabel(d))}</b></span>${d.tag ? `<span class="dtag">${api.esc(d.tag)}</span>` : ''}${many ? `<span class="dmore">+${files.length - 1} more</span>` : ''}</div>
      <div class="dbody"><h3>${api.esc(d.title)}</h3><p>${api.esc(d.desc || 'No description.')}</p>
        <div class="dmeta">${many ? `<span>${files.length} files</span>` : d.pages ? `<span>${d.pages} pages</span>` : ''}${many ? '' : `<span>${mb(d.size)}</span>`}${d.builtin ? '<span>Built in</span>' : `<span>${api.teamBadge(d.team)} ${api.esc(d.name || '')} · ${api.ago(d.ts)}</span>`}<span class="dcm" title="Comments on this document">${sv('chat')} ${cs.length}${oi ? ` <b class="iss">${oi} open</b>` : ''}</span></div>
        <div class="dact"><button class="btn primary" data-da="open" data-id="${api.esc(d.id)}">${sv('eye')} Preview</button><button class="btn ghost" data-da="download" data-id="${api.esc(d.id)}"${many ? ` title="Download all ${files.length} files"` : ''}>${sv('dl')} Download</button>
          ${mine ? `<span class="dmine"><button class="btn ghost icon-only" data-da="addfiles" data-id="${api.esc(d.id)}" title="Add files to this document" aria-label="Add files">${sv('plus')}</button><button class="btn ghost icon-only danger-t" data-da="delete" data-id="${api.esc(d.id)}" title="Delete this document" aria-label="Delete">${sv('trash')}</button></span>` : ''}</div></div></article>`;
  }
  function renderList() {
    if (!api) return;
    const v = $('#docs-view');
    v.innerHTML = `<div class="vhead"><div><h1>Documents</h1><p>Documents and files for both teams. Preview them here, download a copy, and comment on them.</p></div>
      <div class="vact"><button class="btn primary" data-da="upload">${sv('up')} Upload files</button></div></div>
      <div class="dgrid">${topDocs().map(card).join('')}
        <button class="dcard dadd" data-da="upload"><span class="dplus">${sv('plus', 'dsvg')}</span><b>Upload files</b><small>or drop them here</small></button></div>`;
    thumbs();
  }
  /* card picture, made once when the card scrolls into view: first page for PDFs, the picture itself for images */
  const thumbCache = {};
  let thumbIO = null;
  function applyThumb(el, url) { el.classList.add('has-img'); el.style.backgroundImage = `url(${url})`; }
  async function drawThumb(el) {
    const d = find(el.dataset.thumb); if (!d) return;
    try {
      if (!isPdf(d)) {
        if (d.size > 8 * 1048576 || extOf(d) === 'svg') return;
        const blob = await api.store.docBlob(d), img = URL.createObjectURL(blob); thumbCache[d.id] = img; applyThumb(el, img); return;
      }
      const lib = await loadPdfJs(), url = await urlFor(d), pdf = await lib.getDocument({ url, rangeChunkSize: 131072, disableAutoFetch: true }).promise, page = await pdf.getPage(1);
      const v0 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: 640 / v0.width }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
      await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      const img = c.toDataURL('image/jpeg', 0.82); thumbCache[d.id] = img; applyThumb(el, img); try { pdf.destroy(); } catch (e) { /* ignore */ }
    } catch (e) { /* keep the icon */ }
  }
  function thumbs() {
    if (thumbIO) thumbIO.disconnect();
    thumbIO = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { thumbIO.unobserve(en.target); drawThumb(en.target); } }), { rootMargin: '150px' });
    $$('#docs-view .dthumb[data-thumb]').forEach((el) => { const id = el.dataset.thumb; if (thumbCache[id]) applyThumb(el, thumbCache[id]); else thumbIO.observe(el); });
  }
  async function loadUploaded() { try { uploaded = await api.store.listDocs(); } catch (e) { uploaded = []; } }

  /* ---------------- upload ---------------- */
  const UP_HINT = 'PDF, Word, Excel, CSV, images or any other files. Pick several at once, up to 50 MB each.';
  /* target: the document that gets the files; without it a new document (or one per file) is made */
  function openUpload(files, target) {
    if (up && up.busy) { $('#docup').hidden = false; return; }
    up = { files: [], target: target || null, mode: 'one', auto: '', busy: false };
    $('#docup').hidden = false; $('#up-err').textContent = ''; $('#up-title').value = ''; $('#up-desc').value = '';
    renderUpload();
    if (files) addPicked(files);
  }
  function closeUpload() {
    if (up && up.busy) { api.toast('Please wait, the files are still uploading'); return; }
    $('#docup').hidden = true; up = null;
  }
  function autoTitle() {
    const t = $('#up-title');
    if (t.value && t.value !== up.auto) return;
    up.auto = up.files.length ? titleFrom(up.files[0].name) : ''; t.value = up.auto;
  }
  function addPicked(list) {
    if (!up || up.busy) return;
    const big = [];
    list.forEach((f) => {
      if (f.size > MAX_UPLOAD) big.push(f.name);
      else if (!up.files.some((x) => x.name === f.name && x.size === f.size && x.lastModified === f.lastModified)) up.files.push(f);
    });
    $('#up-err').textContent = big.length ? `Over 50 MB, so not added: ${big.join(', ')}` : '';
    autoTitle(); renderUpload();
  }
  function renderUpload() {
    const n = up.files.length, add = !!up.target, separate = !add && n > 1 && up.mode === 'separate';
    $('#up-h').textContent = add ? `Add files to “${up.target.title}”` : 'Upload files';
    $('#up-pick').textContent = n ? 'Add more files' : 'Choose files';
    $('#up-name').textContent = n ? `${n} file${n > 1 ? 's' : ''} selected · ${mb(up.files.reduce((s, f) => s + f.size, 0))}` : UP_HINT;
    $('#up-drop').classList.toggle('has', n > 0);
    $('#up-list').innerHTML = up.files.map((f, i) => { const x = { fileName: f.name, mime: f.type }; return `<li><span class="mt-ext ${CalMeet.files.cls(x)}">${api.esc((extIn(f.name) || 'file').slice(0, 4))}</span><span class="un">${api.esc(f.name)}</span><small>${mb(f.size)}</small><button type="button" data-up="rm" data-i="${i}" aria-label="Remove ${api.esc(f.name)}"${up.busy ? ' disabled' : ''}>${sv('x')}</button></li>`; }).join('');
    $('#up-mode').hidden = add || n < 2;
    $$('#up-mode button').forEach((b) => b.classList.toggle('on', b.dataset.m === up.mode));
    $('#up-title-f').hidden = add || separate; $('#up-desc-f').hidden = add;
    const go = $('#up-go'); go.disabled = !n || up.busy; if (!up.busy) go.textContent = n > 1 ? `Upload ${n} files` : 'Upload';
  }
  async function doUpload() {
    if (!up || up.busy || !up.files.length) return;
    const job = up, queue = job.files.slice(), separate = !job.target && job.mode === 'separate' && queue.length > 1;
    const title = $('#up-title').value.trim(), desc = $('#up-desc').value.trim(), go = $('#up-go');
    let parent = job.target ? job.target.id : '', done = 0, first = '', failed = null;
    job.busy = true; $('#up-err').textContent = ''; renderUpload();
    for (const f of queue) {
      go.textContent = queue.length > 1 ? `Uploading ${done + 1} of ${queue.length}…` : 'Uploading…';
      const isNew = !separate && !parent;
      try {
        const id = await api.store.addDoc(api.profile(), { file: f, title: isNew && title ? title : titleFrom(f.name), desc: separate || isNew ? desc : '', parentId: separate ? '' : parent });
        if (isNew) parent = id;
        first = first || id; done++; job.files.splice(job.files.indexOf(f), 1); renderUpload();
      } catch (e) { failed = { f, e }; break; }
    }
    job.busy = false;
    await loadUploaded();
    if (failed) {
      /* whatever is left stays listed; a retry adds it to the document that was already made */
      if (!separate && parent) job.target = find(parent) || job.target;
      renderUpload();
      const m = failed.e.message || String(failed.e);
      const why = /mime type .*not supported|invalid_mime_type/i.test(m) ? 'The shared storage still accepts PDFs only. Run the updated supabase/documents.sql in Supabase once (see SETUP.md).'
        : /documents|relation|schema cache|bucket/i.test(m) ? 'Uploads need a one-time setup: run supabase/documents.sql in Supabase (see SETUP.md).' : m;
      $('#up-err').textContent = `Could not upload ${failed.f.name}. ${why}${done ? ` ${done} of ${queue.length} uploaded.` : ''}`;
      if (cur) renderStrip(); else renderList();
      return;
    }
    $('#docup').hidden = true; up = null; api.toast(done > 1 ? `${done} files uploaded` : 'File uploaded');
    if (cur) openDoc(first, 1); else renderList();
  }

  /* the files of the open document, shown under the viewer's top bar */
  function stripHtml(d) {
    if (d.builtin) return '';
    const root = rootOf(d), files = filesOf(root), mine = isMine(root);
    if (files.length < 2 && !mine) return '';
    return files.map((f) => {
      const n = api.S().comments.filter((c) => c.nodeId.startsWith(`doc:${f.id}:`)).length;
      return `<span class="dvf ${f.id === d.id ? 'on' : ''}"><button data-dv="file" data-id="${api.esc(f.id)}" title="${api.esc(fileLabel(f))}"><span class="mt-ext ${extClass(f)}">${api.esc(extLabel(f))}</span><span class="dvf-n">${api.esc(fileLabel(f))}</span>${n ? `<b>${n}</b>` : ''}</button>${f.id !== root.id && isMine(f) ? `<button class="dvf-x" data-dv="rmfile" data-id="${api.esc(f.id)}" title="Remove this file" aria-label="Remove ${api.esc(fileLabel(f))}">${sv('x')}</button>` : ''}</span>`;
    }).join('') + (mine ? `<button class="btn ghost sm dvf-add" data-dv="addfiles">${sv('plus')} Add files</button>` : '');
  }
  function renderStrip() {
    const el = $('#dv-files'); if (!el || !cur) return;
    const at = el.scrollLeft, html = stripHtml(find(cur.d.id) || cur.d);
    el.innerHTML = html; el.hidden = !html; el.scrollLeft = at;
  }
  function showCurrentInStrip() { const el = $('#dv-files'), on = el && $('.dvf.on', el); if (on) el.scrollLeft = Math.max(0, on.offsetLeft - 60); }
  async function removeFile(f) {
    const root = rootOf(f), open = cur && cur.d.id === f.id;
    if (!confirm(`Remove “${fileLabel(f)}” from this document for both teams? Its comments stay in the activity feed.`)) return;
    await api.guard(async () => { await api.store.deleteDoc(f); await loadUploaded(); api.toast('File removed'); });
    if (!cur) return;
    if (open && !find(f.id)) openDoc(root.id, 1); else renderStrip();
  }
  async function deleteDocument(d) {
    const files = filesOf(d);
    if (!confirm(`Delete “${d.title}”${files.length > 1 ? ` and all ${files.length} of its files` : ''} for both teams? Comments stay in the activity feed.`)) return;
    await api.guard(async () => {
      /* extra files first: if something fails, the document is still there to try again */
      for (const f of files.slice(1).filter(isMine)) await api.store.deleteDoc(f);
      await api.store.deleteDoc(d); api.toast('Document deleted');
    });
    await loadUploaded(); renderList();
  }

  /* ---------------- viewer ---------------- */
  function loadPdfJs() {
    if (pdfjs) return Promise.resolve(pdfjs);
    return new Promise((res, rej) => {
      if (window.pdfjsLib) { pdfjs = window.pdfjsLib; return res(pdfjs); }
      const s = document.createElement('script'); s.src = PDFJS + 'pdf.min.js';
      s.onload = () => { pdfjs = window.pdfjsLib; pdfjs.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js'; res(pdfjs); };
      s.onerror = () => rej(new Error('Could not load the PDF viewer. Check your connection and try again.')); document.head.appendChild(s);
    });
  }
  async function urlFor(d, download) {
    if (d.builtin) return d.url;
    return api.store.docUrl(d, download);
  }
  async function openDoc(id, page) {
    const d = find(id); if (!d) return;
    closeViewer(true);
    if (!isPdf(d)) return openFile(d);
    const dv = $('#docview'); dv.hidden = false; document.body.classList.add('doc-open');
    cur = { d, page: page || 1, total: d.pages || 0, zoom: 1, pdf: null, titles: {}, pages: [], obs: null, tok: Date.now() };
    kind = 'comment'; tab = 'page';
    renderShell('Loading…');
    try {
      const lib = await loadPdfJs(); const url = await urlFor(d);
      const task = lib.getDocument({ url, rangeChunkSize: 262144, disableAutoFetch: true });
      const pdf = await task.promise; if (!cur || cur.d !== d) return;
      cur.pdf = pdf; cur.total = pdf.numPages; d.pages = pdf.numPages;
      const p1 = await pdf.getPage(1); cur.ratio = p1.getViewport({ scale: 1 }).height / p1.getViewport({ scale: 1 }).width;
      buildPages(); renderShell(); goTo(cur.page, true); loadTitles(cur.tok);
    } catch (e) { if (cur && cur.d === d) renderShell(null, e.message || 'Could not open this document.'); }
  }
  async function openFile(d) {
    const dv = $('#docview'), f = fileOf(d), me = { d, file: true, page: 0, total: 0, pdf: null, titles: {}, urls: [], tok: Date.now() };
    cur = me; kind = 'comment'; tab = 'doc'; dv.hidden = false; dv.classList.remove('nav-open', 'side-open'); document.body.classList.add('doc-open');
    dv.innerHTML = `<div class="dv-top"><button class="btn ghost" data-dv="close">${sv('left')} <span class="hide-m">Documents</span></button><span class="mt-ext ${extClass(d)}">${api.esc(extLabel(d))}</span><strong class="dv-title">${api.esc(rootOf(d).title)}</strong>
      <div class="dv-ctl"><span class="dv-page">${mb(d.size)}</span><button class="btn ghost hide-m" data-dv="link" title="Copy a link to this file">${sv('link')} Link</button><button class="btn primary" data-dv="download">${sv('dl')} <span class="hide-m">Download</span></button>
        <button class="btn ghost dv-cbtn" data-dv="comments" aria-label="Comments">${sv('chat')} <b id="dv-cc"></b></button></div></div>
      <div class="dv-files" id="dv-files" hidden></div>
      <div class="dv-main"><div class="dv-file mtp-body" id="dv-file"><div class="mtp-msg"><span class="mtp-spin"></span>Loading preview…</div></div><aside class="dv-side" id="dv-side"></aside></div>`;
    renderStrip(); showCurrentInStrip(); renderSide(); updateTop();
    history.replaceState(null, '', location.pathname + location.search + `#documents/${d.id}`);
    api.markNodeSeen(nodeId(d.id, 0));
    const body = $('#dv-file'), alive = () => cur === me;
    const fail = (msg) => { if (alive()) body.innerHTML = `<div class="mtp-msg"><b>${api.esc(msg)}</b><span>You can still download the file.</span><button class="btn primary sm" data-dv="download">${sv('dl')} Download</button></div>`; };
    try {
      if (CalMeet.files.kind(f) === 'other') return fail(CalMeet.files.noPreview(f));
      const raw = await api.store.docBlob(d);
      const url = (blob) => { const u = URL.createObjectURL(blob); me.urls.push(u); return u; };
      if (alive() && !(await CalMeet.files.render(body, f, raw, alive, url))) fail(CalMeet.files.noPreview(f));
    } catch (e) { fail(e.message || 'Could not open the file'); }
  }
  function closeViewer(quiet) {
    if (cur && cur.urls) cur.urls.forEach((u) => URL.revokeObjectURL(u));
    if (cur && cur.obs) cur.obs.disconnect();
    if (cur && cur.pdf) { try { cur.pdf.destroy(); } catch (e) { /* ignore */ } }
    cur = null; $('#docview').hidden = true; $('#docview').innerHTML = ''; document.body.classList.remove('doc-open');
    if (!quiet && view === 'docs') { history.replaceState(null, '', location.pathname + location.search + '#documents'); renderList(); }
  }
  function renderShell(msg, err) {
    const d = cur.d, dv = $('#docview');
    const keepScroll = $('#dv-scroll') ? $('#dv-scroll').scrollTop : 0;
    if (!cur.pdf) {
      dv.innerHTML = `<div class="dv-top"><button class="btn ghost" data-dv="close">${sv('left')} Documents</button><strong class="dv-title">${api.esc(rootOf(d).title)}</strong></div><div class="dv-files" id="dv-files" hidden></div><div class="dv-msg">${err ? `<p class="bad">${api.esc(err)}</p><button class="btn ghost" data-dv="close">Back</button>` : `<div class="spin"></div><p>${api.esc(msg || 'Loading…')}</p>`}</div>`;
      renderStrip(); showCurrentInStrip(); return;
    }
    if (!$('#dv-scroll')) {
      dv.innerHTML = `<div class="dv-top"><button class="btn ghost" data-dv="close">${sv('left')} <span class="hide-m">Documents</span></button><strong class="dv-title">${api.esc(rootOf(d).title)}</strong>
        <div class="dv-ctl"><button class="btn ghost dv-pbtn" data-dv="pages" aria-label="Pages">${sv('list')} <b id="dv-pb"></b></button><span class="dv-page" id="dv-pg"></span><button class="btn ghost icon-only" data-dv="zout" aria-label="Zoom out">${sv('minus')}</button><span class="dv-z" id="dv-z"></span><button class="btn ghost icon-only" data-dv="zin" aria-label="Zoom in">${sv('plus')}</button><button class="btn ghost icon-only hide-m" data-dv="fit" aria-label="Fit width">${sv('fit')}</button>
          <button class="btn ghost hide-m" data-dv="link" title="Copy a link to this page">${sv('link')} Link</button><button class="btn primary" data-dv="download">${sv('dl')} <span class="hide-m">Download</span></button>
          <button class="btn ghost dv-cbtn" data-dv="comments" aria-label="Comments">${sv('chat')} <b id="dv-cc"></b></button></div></div>
        <div class="dv-files" id="dv-files" hidden></div>
        <div class="dv-main"><nav class="dv-nav" id="dv-nav"><div class="lbl">Pages</div><div id="dv-list"></div></nav><div class="dv-scroll" id="dv-scroll"><div class="dv-pages" id="dv-pages"></div></div><aside class="dv-side" id="dv-side"></aside></div>`;
      mountPages(); renderStrip(); showCurrentInStrip();
    }
    renderNav(); renderSide(); updateTop();
    if (keepScroll && $('#dv-scroll')) $('#dv-scroll').scrollTop = keepScroll;
  }

  /* pages: lazy canvases, dropped again when far away so a 90-page PDF stays light */
  function buildPages() { cur.pages = Array.from({ length: cur.total }, (_, i) => ({ n: i + 1, el: null, canvas: null, busy: false })); }
  function pageWidth() { const box = $('#dv-scroll'); const w = box ? box.clientWidth - (innerWidth <= 800 ? 20 : 48) : 800; return Math.max(280, Math.min(w, 1500) * cur.zoom); }
  function mountPages() {
    const host = $('#dv-pages'); host.innerHTML = '';
    cur.pages.forEach((p) => {
      const el = document.createElement('div'); el.className = 'pg'; el.dataset.p = p.n; el.innerHTML = `<span class="pgn">${p.n}</span>`; host.appendChild(el); p.el = el;
    });
    sizePages();
    if (cur.obs) cur.obs.disconnect();
    cur.obs = new IntersectionObserver((es) => es.forEach((en) => { const p = cur && cur.pages[+en.target.dataset.p - 1]; if (!p) return; if (en.isIntersecting) draw(p); else drop(p); }), { root: $('#dv-scroll'), rootMargin: '900px 0px' });
    cur.pages.forEach((p) => cur.obs.observe(p.el));
    let t; $('#dv-scroll').addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(syncCurrent, 90); }, { passive: true });
  }
  function sizePages() { const w = pageWidth(); cur.w = w; cur.pages.forEach((p) => { p.el.style.width = w + 'px'; p.el.style.height = Math.round(w * (p.ratio || cur.ratio)) + 'px'; }); }
  async function draw(p) {
    if (p.canvas || p.busy || !cur) return; p.busy = true; const tok = cur.tok, w = cur.w;
    try {
      const page = await cur.pdf.getPage(p.n); const v1 = page.getViewport({ scale: 1 }); const scale = w / v1.width, dpr = Math.min(2, window.devicePixelRatio || 1);
      const vp = page.getViewport({ scale: scale * dpr }); const c = document.createElement('canvas'); c.width = Math.floor(vp.width); c.height = Math.floor(vp.height); c.style.width = '100%'; c.style.height = '100%';
      await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      if (!cur || cur.tok !== tok || cur.w !== w) return;
      const r = v1.height / v1.width; if (Math.abs(r - (p.ratio || cur.ratio)) > 0.01) { p.ratio = r; p.el.style.height = Math.round(w * r) + 'px'; }
      p.el.appendChild(c); p.canvas = c; p.el.classList.add('ready');
    } catch (e) { /* page may have been dropped while rendering */ } finally { p.busy = false; }
  }
  function drop(p) { if (p.canvas) { p.canvas.remove(); p.canvas = null; p.el.classList.remove('ready'); } }
  function syncCurrent() {
    if (!cur) return; const box = $('#dv-scroll'), top = box.getBoundingClientRect().top + box.clientHeight * 0.3; let best = cur.page, bd = 1e9;
    for (const p of cur.pages) { const r = p.el.getBoundingClientRect(); if (r.bottom < top - 20) continue; const d = Math.abs(r.top - top); if (r.top <= top && r.bottom >= top) { best = p.n; break; } if (d < bd) { bd = d; best = p.n; } if (r.top > top + 400) break; }
    if (best !== cur.page) { cur.page = best; onPage(); }
  }
  function goTo(n, instant) {
    n = Math.max(1, Math.min(cur.total, n)); cur.page = n; const p = cur.pages[n - 1];
    if (p) $('#dv-scroll').scrollTo({ top: p.el.offsetTop - 12, behavior: instant ? 'auto' : 'smooth' });
    onPage();
  }
  function onPage() {
    updateTop(); highlightNav(); renderSide();
    history.replaceState(null, '', location.pathname + location.search + `#documents/${cur.d.id}/${cur.page}`);
    api.markNodeSeen(nodeId(cur.d.id, cur.page));
  }
  function updateTop() {
    const cc = $('#dv-cc'); if (cc) cc.textContent = api.S().comments.filter((c) => c.nodeId.startsWith(`doc:${cur.d.id}:`)).length || '';
    const pg = $('#dv-pg'); if (!pg) return; pg.textContent = `Page ${cur.page} of ${cur.total}`; $('#dv-pb').textContent = `${cur.page}/${cur.total}`; $('#dv-z').textContent = Math.round(cur.zoom * 100) + '%';
  }
  async function loadTitles(tok) {
    for (let i = 1; i <= cur.total; i++) {
      if (!cur || cur.tok !== tok) return;
      try {
        const page = await cur.pdf.getPage(i); const tc = await page.getTextContent(); const it = tc.items.find((x) => x.str && x.str.trim().length > 2);
        cur.titles[i] = it ? it.str.replace(/\s+/g, ' ').trim() : (i === 1 ? 'Cover' : '');
      } catch (e) { cur.titles[i] = ''; }
      if (i % 6 === 0 || i === cur.total) renderNav();
    }
  }
  function renderNav() {
    const list = $('#dv-list'); if (!list || !cur) return;
    const counts = {}; api.S().comments.forEach((c) => { const n = parseNode(c.nodeId); if (n && n.id === cur.d.id) counts[n.page] = (counts[n.page] || 0) + 1; });
    list.innerHTML = cur.pages.map((p) => `<button class="dn ${p.n === cur.page ? 'on' : ''}" data-dv="go" data-p="${p.n}"><span class="dnn">${p.n}</span><span class="dnt">${api.esc(cur.titles[p.n] || (p.n === 1 ? 'Cover' : 'Page ' + p.n))}</span>${counts[p.n] ? `<span class="dnc">${api.si('chat')}${counts[p.n]}</span>` : ''}</button>`).join('');
    const on = $('.dn.on', list); if (on) { const r = on.getBoundingClientRect(), b = list.parentElement.getBoundingClientRect(); if (r.top < b.top || r.bottom > b.bottom) on.scrollIntoView({ block: 'nearest' }); }
  }
  function highlightNav() { $$('#dv-list .dn').forEach((b) => b.classList.toggle('on', +b.dataset.p === cur.page)); const on = $('#dv-list .dn.on'); if (on) on.scrollIntoView({ block: 'nearest' }); }

  /* comments for the page in view (or the whole document) */
  function renderSide() {
    const side = $('#dv-side'); if (!side || !cur) return;
    const p = tab === 'doc' ? 0 : cur.page, nid = nodeId(cur.d.id, p), items = api.S().comments.filter((c) => c.nodeId === nid), keep = ($('#dv-text') || {}).value || '';
    const pageN = api.S().comments.filter((c) => c.nodeId === nodeId(cur.d.id, cur.page)).length, docN = api.S().comments.filter((c) => c.nodeId === nodeId(cur.d.id, 0)).length;
    const title = cur.titles[cur.page] || '';
    const tabs = cur.file ? `<button class="on">Comments${docN ? ` <b>${docN}</b>` : ''}</button>` : `<button data-dv="tab" data-t="page" class="${tab === 'page' ? 'on' : ''}">Page ${cur.page}${pageN ? ` <b>${pageN}</b>` : ''}</button><button data-dv="tab" data-t="doc" class="${tab === 'doc' ? 'on' : ''}">Whole document${docN ? ` <b>${docN}</b>` : ''}</button>`;
    side.innerHTML = `<div class="dv-sh"><div class="ptabs">${tabs}</div><button class="btn ghost icon-only dv-x" data-dv="comments" aria-label="Close comments">${sv('x')}</button></div>
      <div class="pctx">${sv('doc')}<span>${cur.file ? 'Comments on this file' : tab === 'doc' ? 'Comments on the whole document' : api.esc(title ? `${cur.page} · ${title}` : 'Page ' + cur.page)}</span></div>
      <div class="thread">${items.map(api.msgHtml).join('') || `<div class="empty">${tab === 'doc' ? 'No comments on the whole document yet.' : 'No comments on this page yet. Say what you think, or ask the other team a question.'}</div>`}</div>
      <div class="kindseg"><button data-dv="kind" data-k="comment" class="${kind === 'comment' ? 'on' : ''}">${api.si('chat')} Comment</button><button data-dv="kind" data-k="issue" class="${kind === 'issue' ? 'on bad' : ''}">${api.si('warn')} Raise an issue</button></div>
      <textarea id="dv-text" placeholder="${kind === 'issue' ? 'Describe the issue so the other team can act on it…' : 'Write a comment on ' + (tab === 'doc' ? 'this document' : 'page ' + cur.page) + '…'}">${api.esc(keep)}</textarea>
      <div class="post-row"><span>Ctrl + Enter to send</span><button class="btn primary" data-dv="post">${kind === 'issue' ? 'Raise issue' : 'Send'}</button></div>`;
  }
  async function postDocComment() {
    const ta = $('#dv-text'); if (!ta || !cur) return; const v = ta.value.trim(); if (!v) { ta.focus(); return; }
    const nid = nodeId(cur.d.id, tab === 'doc' ? 0 : cur.page), k = kind, btn = $('[data-dv="post"]'); if (btn) btn.disabled = true;
    await api.guard(async () => { await api.store.addComment(api.profile(), { nodeId: nid, body: v, kind: k }); ta.value = ''; kind = 'comment'; await api.reload(); api.toast(k === 'issue' ? 'Issue raised' : 'Comment sent'); });
    if (cur) renderSide();
  }
  async function download(d) {
    try {
      const name = dlName(d), url = await urlFor(d, name), a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    } catch (e) { api.toast('Could not download: ' + (e.message || e)); }
  }
  async function downloadAll(r) {
    for (const f of filesOf(r)) {
      try {
        const u = URL.createObjectURL(await api.store.docBlob(f.builtin ? r : f)), a = document.createElement('a');
        a.href = u; a.download = dlName(f); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
      } catch (e) { api.toast(`Could not download ${fileLabel(f)}: ${e.message || e}`); }
      await new Promise((res) => setTimeout(res, 400));
    }
  }
  function zoom(f) { if (!cur) return; cur.zoom = Math.max(0.5, Math.min(2.5, f ? cur.zoom * f : 1)); const at = cur.page; cur.pages.forEach(drop); sizePages(); goTo(at, true); updateTop(); }

  /* ---------------- events ---------------- */
  document.addEventListener('click', (e) => {
    if (!api) return; const t = e.target; let el;
    if ((el = t.closest('#switch button'))) { setView(el.dataset.v); return; }
    if ((el = t.closest('[data-da]'))) {
      const d = find(el.dataset.id);
      if (el.dataset.da === 'open' && d) openDoc(d.id, 1);
      else if (el.dataset.da === 'download' && d) { if (filesOf(d).length > 1) downloadAll(d); else download(d); }
      else if (el.dataset.da === 'upload') openUpload();
      else if (el.dataset.da === 'addfiles' && d) openUpload(null, d);
      else if (el.dataset.da === 'delete' && d) deleteDocument(d);
      return;
    }
    if ((el = t.closest('.dcard[data-doc]')) && !t.closest('button')) { openDoc(el.dataset.doc, 1); return; }
    if ((el = t.closest('[data-dv]'))) {
      const a = el.dataset.dv;
      if (a === 'close') closeViewer(); else if (a === 'go') { goTo(+el.dataset.p); if (innerWidth <= 800) $('#docview').classList.remove('nav-open'); }
      else if (a === 'zin') zoom(1.2); else if (a === 'zout') zoom(1 / 1.2); else if (a === 'fit') zoom(0);
      else if (a === 'download') download(cur.d);
      else if (a === 'file') { if (el.dataset.id !== cur.d.id) openDoc(el.dataset.id, 1); }
      else if (a === 'addfiles') openUpload(null, rootOf(find(cur.d.id) || cur.d));
      else if (a === 'rmfile') { const f = find(el.dataset.id); if (f) removeFile(f); }
      else if (a === 'link') { const link = location.origin + location.pathname + `#documents/${cur.d.id}${cur.file ? '' : '/' + cur.page}`; (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(() => api.toast(cur.file ? 'Link to this file copied' : 'Link to this page copied'), () => window.prompt('Copy this link', link)); }
      else if (a === 'comments') { $('#docview').classList.remove('nav-open'); $('#docview').classList.toggle('side-open'); }
      else if (a === 'pages') { $('#docview').classList.remove('side-open'); $('#docview').classList.toggle('nav-open'); }
      else if (a === 'tab') { tab = el.dataset.t; renderSide(); }
      else if (a === 'kind') { kind = el.dataset.k; renderSide(); const ta = $('#dv-text'); if (ta) ta.focus(); }
      else if (a === 'post') postDocComment();
      return;
    }
    if ((el = t.closest('[data-up="rm"]'))) { if (up && !up.busy) { up.files.splice(+el.dataset.i, 1); $('#up-err').textContent = ''; autoTitle(); renderUpload(); } return; }
    if ((el = t.closest('[data-up="mode"]'))) { if (up && !up.busy) { up.mode = el.dataset.m; renderUpload(); } return; }
    if (t.closest('[data-up="close"]') || t.id === 'docup') { closeUpload(); return; }
    if (t.closest('#up-go')) { doUpload(); return; }
  });
  document.addEventListener('change', (e) => { if (e.target.id === 'up-file') { const list = [...e.target.files]; e.target.value = ''; addPicked(list); } });
  document.addEventListener('keydown', (e) => {
    if (!api) return;
    if (e.key === 'Escape' && !$('#docup').hidden) { e.stopImmediatePropagation(); closeUpload(); return; }
    if (e.key === 'Escape' && cur) { e.stopImmediatePropagation(); if ($('#docview').classList.contains('side-open')) $('#docview').classList.remove('side-open'); else closeViewer(); return; }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target.id === 'dv-text') { e.stopImmediatePropagation(); postDocComment(); return; }
    if (cur && cur.pdf && !/^(TEXTAREA|INPUT)$/.test(e.target.tagName) && !e.ctrlKey && !e.metaKey) {
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); goTo(cur.page + 1); } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); goTo(cur.page - 1); }
    }
  }, true);
  const canDrop = () => view === 'docs' && (!cur || !$('#docup').hidden);
  ['dragenter', 'dragover'].forEach((ev) => document.addEventListener(ev, (e) => { if (canDrop() && e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); document.body.classList.add('drop-on'); } }));
  ['dragleave', 'drop'].forEach((ev) => document.addEventListener(ev, (e) => { if (ev === 'dragleave' && e.relatedTarget) return; document.body.classList.remove('drop-on'); }));
  document.addEventListener('drop', (e) => { if (!canDrop() || !e.dataTransfer || !e.dataTransfer.files.length) return; e.preventDefault(); const list = [...e.dataTransfer.files]; if ($('#docup').hidden) openUpload(list); else addPicked(list); });
  window.addEventListener('hashchange', () => { if (api && !cur) route(); });
  window.addEventListener('resize', () => { if (cur && cur.pdf && $('#dv-scroll')) { const w = pageWidth(); if (Math.abs(w - cur.w) > 40) { const at = cur.page; cur.pages.forEach(drop); sizePages(); goTo(at, true); } } });

  /* ---------------- public ---------------- */
  window.CalDocs = {
    async init(a) {
      api = a; $('#switch').hidden = false;
      if (window.CalTpl) CalTpl.init(api);
      if (window.CalMeet) await CalMeet.init(api);
      await loadUploaded(); renderList(); route();
      try { api.store.subscribe(async () => { await loadUploaded(); if (view === 'docs' && !cur) renderList(); else if (cur) renderStrip(); if (window.CalTpl) CalTpl.onData(); if (window.CalMeet) CalMeet.onData(); }); } catch (e) { /* ignore */ }
    },
    onData() { if (!api) return; if (window.CalMeet) CalMeet.onData(); if (view === 'docs' && !cur) renderList(); if (cur && (cur.pdf || cur.file)) { updateTop(); renderNav(); renderSide(); renderStrip(); } },
    nodeName(id) { if (window.CalMeet && CalMeet.isNode(id)) return CalMeet.nodeName(id); if (window.CalTpl && CalTpl.isNode(id)) return CalTpl.nodeName(id); const n = parseNode(id); if (!n) return id; const d = find(n.id); if (!d) return 'Removed file'; const r = rootOf(d); return `${r.title}${filesOf(r).length > 1 ? ' · ' + fileLabel(d) : ''} · ${n.page ? 'page ' + n.page : 'whole document'}`; },
    isDoc: (id) => !!parseNode(id) || !!(window.CalTpl && CalTpl.isNode(id)) || !!(window.CalMeet && CalMeet.isNode(id)),
    openNode(id) { if (window.CalMeet && CalMeet.isNode(id)) { setView('mt'); CalMeet.openNode(id); return; } if (window.CalTpl && CalTpl.isNode(id)) { setView('tpl'); CalTpl.openNode(id); return; } const n = parseNode(id); if (!n || !find(n.id)) return; setView('docs'); openDoc(n.id, n.page || 1); if (!n.page) tab = 'doc'; }
  };
})();
