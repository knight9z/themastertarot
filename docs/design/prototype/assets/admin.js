/* =========================================================
   BẢN MẪU GIAO DIỆN TRANG QUẢN TRỊ, không phải code ứng dụng.
   Script dùng chung cho mọi trang trong docs/design/prototype/admin/.
   Phần thiết kế (sẽ thành island Preact khi triển khai):
     - menu điện thoại, bộ đếm ký tự, MarkdownEditor (thanh công cụ, tab Soạn / Xem trước),
       ListEditor (thêm, xoá, lên, xuống), nghe thử audio, hộp xác nhận.
     - trang chặn 401/403/500 (Admin.showGate), EntityForm, CatalogList, PhotoRows (cuối file).
   Phần chỉ phục vụ duyệt bản mẫu:
     - đổi vai trò owner/reader, snackbar báo đích của link ra ngoài,
       bảng "Bản mẫu", đánh dấu nội dung tạm.
   ========================================================= */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---------- Snackbar ---------- */
  const toast = $('.toast');
  let toastTimer;
  const showToast = (msg, ms = 4200) => {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-on'), ms);
  };

  /* Link ra ngoài hoặc tới đích chưa có trong bản mẫu (Access logout, mở Google Form...): chỉ báo đích */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-route]');
    if (!a) return;
    e.preventDefault();
    showToast(`Bản mẫu: link này dẫn tới ${a.dataset.route}`);
  });

  /* ---------- Người dùng và vai trò (GET /api/admin/me) ---------- */
  const USERS = {
    owner: { email: 'chu-du-an@example.com', display_name: 'Chủ dự án', role: 'owner', reader_id: null },
    reader: { email: 'meo@example.com', display_name: 'Mèo', role: 'reader', reader_id: 'meo' },
  };
  const ROLE_LABEL = { owner: 'Chủ dự án', reader: 'Reader' };
  const store = {
    get(k) { try { return sessionStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* bản mẫu: bỏ qua */ } },
  };
  const params = new URLSearchParams(location.search);
  let role = params.get('role') || store.get('tmt-admin-role') || 'owner';
  if (!USERS[role]) role = 'owner';

  const setRole = (r) => {
    role = USERS[r] ? r : 'owner';
    store.set('tmt-admin-role', role);
    const u = USERS[role];
    document.body.dataset.role = role;
    $$('.user-email').forEach((el) => { el.textContent = u.email; });
    $$('.user-role').forEach((el) => { el.textContent = ROLE_LABEL[role]; });
    $$('.user-name').forEach((el) => { el.textContent = u.display_name; });
    /* Cài đặt chung: chỉ owner thấy (F-AD10). Lối tắt "Hồ sơ của tôi": chỉ reader (TD-12). */
    $$('[data-owner-only]').forEach((el) => { el.hidden = role !== 'owner'; });
    $$('[data-reader-only]').forEach((el) => { el.hidden = role !== 'reader'; });
    $$('input[name="pp-role"]').forEach((i) => { i.checked = i.value === role; });
    document.dispatchEvent(new CustomEvent('admin:role', { detail: { role, user: u } }));
  };

  /* ---------- Menu: sheet trên điện thoại, sidebar từ 1024 px ---------- */
  const menuBtn = $('.menu-btn');
  const nav = $('#admin-nav');
  if (menuBtn && nav) {
    const setMenu = (open) => {
      menuBtn.setAttribute('aria-expanded', String(open));
      $('.menu-label', menuBtn).textContent = open ? 'Đóng' : 'Menu';
      nav.classList.toggle('is-open', open);
      document.body.classList.toggle('no-scroll', open);
      if (open) $('a', nav).focus();
    };
    menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
    nav.addEventListener('click', (e) => { if (e.target.closest('a') && menuBtn.getAttribute('aria-expanded') === 'true') setMenu(false); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); menuBtn.focus(); }
    });
    matchMedia('(min-width: 1024px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });
  }

  /* ---------- Bộ đếm ký tự (giới hạn ở api-specification.md mục 3.8) ---------- */
  const nf = new Intl.NumberFormat('vi-VN');
  const updateCounter = (el) => {
    const max = Number(el.dataset.max);
    const c = el.id && $(`[data-counter-for="${el.id}"]`);
    if (!max || !c) return;
    const n = [...el.value].length;
    c.textContent = `${nf.format(n)}/${nf.format(max)}`;
    c.classList.toggle('is-over', n > max);
  };
  const initCounters = (root = document) => $$('[data-max]', root).forEach(updateCounter);
  document.addEventListener('input', (e) => { if (e.target.matches && e.target.matches('[data-max]')) updateCounter(e.target); });

  /* ---------- MarkdownEditor: thanh công cụ chèn cú pháp ---------- */
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-md]');
    if (!b) return;
    const ta = $('textarea', b.closest('.md'));
    if (!ta || ta.disabled) return;
    const { selectionStart: s, selectionEnd: en, value: v } = ta;
    const sel = v.slice(s, en);
    const lineStart = v.lastIndexOf('\n', s - 1) + 1;
    let out, caretA, caretB;
    switch (b.dataset.md) {
      case 'bold': out = `**${sel || 'chữ đậm'}**`; break;
      case 'italic': out = `*${sel || 'chữ nghiêng'}*`; break;
      case 'link': out = `[${sel || 'chữ hiện ra'}](https://)`; break;
      case 'heading':
        ta.setRangeText('## ', lineStart, lineStart, 'end');
        caretA = caretB = en + 3; break;
      case 'list': {
        const lines = (sel || 'Ý thứ nhất').split('\n').map((l) => `- ${l}`).join('\n');
        out = (s === lineStart ? '' : '\n') + lines; break;
      }
      default: return;
    }
    if (out !== undefined) {
      ta.setRangeText(out, s, en, 'select');
      caretA = ta.selectionStart; caretB = ta.selectionEnd;
    }
    ta.focus();
    ta.setSelectionRange(caretA, caretB);
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  });

  /* ---------- MarkdownEditor: hai tab "Soạn" / "Xem trước" (GĐ · đã duyệt nội bộ 02/12/2026; system-architecture mục 7.3) ----------
     Bản mẫu dựng thêm cấu trúc cho mọi khối .md có sẵn (toolbar + textarea):
       .md > .md-tabs[role=tablist] > button.md-tab[role=tab] × 2
           + .md-panel.md-write[role=tabpanel]  (toolbar + textarea, như cũ)
           + .md-panel.md-preview[role=tabpanel][tabindex=0][hidden] > .md-preview-body.md-prose
     "Xem trước" chỉ cho thấy chữ sẽ trông thế nào trên website; không phải trang xem trước trước khi đăng (F-AD09 vẫn là ĐX),
     Lưu vẫn là lên web ngay. Khi triển khai: xem trước render bằng cùng markdown-it như website (HTML thô tắt,
     breaks: true như kế hoạch Foundation Task 7: xuống dòng trong đoạn thành <br>), chạy trong island; bản mẫu dùng bộ render rút gọn dưới đây, escape mọi HTML. */
  const escHtml = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const VIDEO_LINE = /^(https?:\/\/)?(www\.|m\.)?(youtube\.com\/watch\?v=|youtu\.be\/|facebook\.com\/\S*video|fb\.watch\/)\S*$/i;
  const mdInline = (text) => {
    /* Escape trước, rồi mới thêm thẻ: chữ người nhập không bao giờ thành HTML */
    let s = escHtml(text);
    s = s.replace(/\[([^\]\n]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/g, (m, label, url) => {
      const u = url.replace(/&amp;/g, '&');
      /* Như markdown-it: link không phải http(s) hoặc mailto (vd. javascript:) không thành link, giữ nguyên chữ đã nhập */
      if (!/^(https?:\/\/\S|mailto:)/i.test(u)) return m;
      return `<a href="${escHtml(u)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
    });
    s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>').replace(/__([^_\n]+)__/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>').replace(/(^|[^\w])_([^_\n]+)_(?!\w)/g, '$1<em>$2</em>');
    return s;
  };
  const mdRender = (src) => {
    const lines = src.replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    let para = [], list = null;
    const flushPara = () => { if (para.length) { out.push(`<p>${mdInline(para.join('\n')).replace(/\n/g, '<br>')}</p>`); para = []; } };
    const flushList = () => { if (list) { out.push(`<${list.tag}>${list.items.map((i) => `<li>${mdInline(i)}</li>`).join('')}</${list.tag}>`); list = null; } };
    lines.forEach((raw) => {
      const line = raw.trim();
      let m;
      if (!line) { flushPara(); flushList(); return; }
      if ((m = line.match(/^(#{1,6})\s+(.*)$/))) {
        /* Website hạ cấp tiêu đề trong nội dung (h3, h4) vì trang đã có h1, h2 */
        flushPara(); flushList();
        const tag = m[1].length <= 2 ? 'h3' : 'h4';
        out.push(`<${tag}>${mdInline(m[2])}</${tag}>`);
        return;
      }
      if (VIDEO_LINE.test(line)) {
        flushPara(); flushList();
        const where = /facebook|fb\.watch/i.test(line) ? 'Facebook' : 'YouTube';
        out.push(`<p class="md-pv-video"><span>Website hiện khung video ${where} ở đây.</span></p>`);
        return;
      }
      const ul = line.match(/^[-*+]\s+(.*)$/), ol = line.match(/^\d+[.)]\s+(.*)$/);
      if (ul || ol) {
        flushPara();
        const tag = ul ? 'ul' : 'ol';
        if (list && list.tag !== tag) flushList();
        if (!list) list = { tag, items: [] };
        list.items.push((ul || ol)[1]);
        return;
      }
      if (list && /^\s{2,}/.test(raw)) { list.items[list.items.length - 1] += ` ${line}`; return; }
      flushList();
      para.push(line);
    });
    flushPara(); flushList();
    return out.join('');
  };
  let mdUid = 0;
  const mdPoll = new Map(); /* bản mẫu: ô đang ở tab Xem trước mà giá trị bị đổi bằng script (Tải lại, bảng Bản mẫu) */
  const mdRefresh = (md) => {
    const ta = $('.md-write textarea', md);
    const body = $('.md-preview-body', md);
    if (!ta || !body) return;
    const v = ta.value;
    if (body.dataset.src === v) return;
    body.dataset.src = v;
    const html = v.trim() ? mdRender(v) : '';
    body.innerHTML = html || '<p class="md-pv-empty">Chưa có nội dung để xem trước.</p>';
    body.toggleAttribute('data-empty', !html);
  };
  const mdSelect = (md, which, focus) => {
    const tabs = $$('.md-tab', md);
    const write = $('.md-write', md), preview = $('.md-preview', md);
    const toPreview = which === 'preview';
    if (toPreview) mdRefresh(md);
    tabs.forEach((t) => {
      const on = (t.dataset.tab === 'preview') === toPreview;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    write.hidden = toPreview;
    preview.hidden = !toPreview;
    md.dataset.view = toPreview ? 'preview' : 'write';
    clearInterval(mdPoll.get(md));
    if (toPreview) mdPoll.set(md, setInterval(() => mdRefresh(md), 600));
    else {
      const ta = $('textarea', write);
      /* Ô tự cao theo nội dung (EntityForm): đo lại sau khi hiện */
      if (ta && ta.style.height) { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight + 2, 560) + 'px'; }
    }
  };
  const mdEnhance = (md) => {
    if (md.dataset.mdReady) return;
    const ta = $(':scope > textarea', md);
    if (!ta) return;
    const bar = $(':scope > .md-toolbar', md);
    const base = ta.id || `md-${++mdUid}`;
    const what = bar ? bar.getAttribute('aria-label').replace(/^Định dạng\s*/, '') : 'nội dung';
    const tabs = document.createElement('div');
    tabs.className = 'md-tabs';
    tabs.setAttribute('role', 'tablist');
    tabs.setAttribute('aria-label', `Soạn hoặc xem trước ${what}`);
    tabs.innerHTML = `<button type="button" class="md-tab" role="tab" id="${base}-tab-write" data-tab="write" aria-controls="${base}-write" aria-selected="true">Soạn</button>`
      + `<button type="button" class="md-tab" role="tab" id="${base}-tab-preview" data-tab="preview" aria-controls="${base}-preview" aria-selected="false" tabindex="-1">Xem trước</button>`;
    const write = document.createElement('div');
    write.className = 'md-panel md-write';
    write.id = `${base}-write`;
    write.setAttribute('role', 'tabpanel');
    write.setAttribute('aria-labelledby', `${base}-tab-write`);
    if (bar) write.append(bar);
    write.append(ta);
    const preview = document.createElement('div');
    preview.className = 'md-panel md-preview';
    preview.id = `${base}-preview`;
    preview.setAttribute('role', 'tabpanel');
    preview.setAttribute('aria-labelledby', `${base}-tab-preview`);
    preview.tabIndex = 0;
    preview.hidden = true;
    if (ta.lang) preview.lang = ta.lang;
    preview.innerHTML = '<p class="md-preview-note">Chữ sẽ hiện trên website như dưới đây. Bấm Soạn để sửa tiếp.</p><div class="md-preview-body md-prose"></div>';
    md.replaceChildren(tabs, write, preview);
    md.dataset.mdReady = '';
    md.dataset.view = 'write';
  };
  const initMarkdownEditors = (root = document) => $$('.md', root).forEach(mdEnhance);
  document.addEventListener('click', (e) => {
    const t = e.target.closest('.md-tab');
    if (t && !t.disabled) mdSelect(t.closest('.md'), t.dataset.tab, false);
  });
  document.addEventListener('keydown', (e) => {
    const t = e.target.closest && e.target.closest('.md-tab');
    if (!t) return;
    const tabs = $$('.md-tab', t.closest('.md-tabs'));
    const i = tabs.indexOf(t);
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const n = tabs[(next + tabs.length) % tabs.length];
    mdSelect(t.closest('.md'), n.dataset.tab, true);
  });
  /* Link tới ô (danh sách lỗi, danh sách "còn thiếu") khi ô đang ở tab Xem trước: mở lại tab Soạn trước khi trang focus ô */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.getAttribute('href').length < 2) return;
    let el;
    try { el = document.querySelector(a.getAttribute('href')); } catch { return; }
    const md = el && el.closest('.md[data-view="preview"]');
    if (md) mdSelect(md, 'write', false);
  }, true);
  /* Ô bị đánh dấu lỗi (aria-invalid) trong lúc đang xem trước: tự về tab Soạn để thấy viền đỏ và lời nhắn */
  new MutationObserver((list) => list.forEach((m) => {
    const md = m.target.getAttribute('aria-invalid') === 'true' && m.target.closest('.md[data-view="preview"]');
    if (md) mdSelect(md, 'write', false);
  })).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['aria-invalid'] });

  /* ---------- ListEditor: danh sách nhiều dòng ----------
     <div class="list-ed" data-list-editor data-max-items="20" data-item-label="sở trường"> ...
     .list-rows chứa .list-row; <template> là dòng mẫu. */
  const listLabel = (row) => {
    const v = $('input', row).value.trim();
    return v ? `“${v}”` : 'dòng trống';
  };
  const refreshList = (ed) => {
    const rows = $$('.list-row', $('.list-rows', ed));
    const max = Number(ed.dataset.maxItems) || 20;
    const what = ed.dataset.itemLabel || 'mục';
    rows.forEach((row, i) => {
      const input = $('input', row);
      input.setAttribute('aria-label', `${what[0].toUpperCase()}${what.slice(1)} ${i + 1}`);
      const [up, down, del] = $$('.row-actions button', row);
      const name = listLabel(row);
      up.disabled = i === 0; down.disabled = i === rows.length - 1;
      up.setAttribute('aria-label', `Đưa ${name} lên trên`);
      down.setAttribute('aria-label', `Đưa ${name} xuống dưới`);
      del.setAttribute('aria-label', `Xoá ${name}`);
    });
    const empty = $('.list-empty', ed);
    if (empty) empty.hidden = rows.length > 0;
    const add = $('[data-list-add]', ed);
    if (add) add.disabled = rows.length >= max;
    const count = $('.list-count', ed);
    if (count) count.textContent = `${rows.length}/${max} dòng`;
  };
  const addRow = (ed, value = '') => {
    const tpl = $('template', ed);
    const row = tpl.content.firstElementChild.cloneNode(true);
    const input = $('input', row);
    input.value = value;
    $('.list-rows', ed).append(row);
    refreshList(ed);
    return input;
  };
  const setList = (ed, values) => {
    $('.list-rows', ed).replaceChildren();
    values.forEach((v) => addRow(ed, v));
    refreshList(ed);
  };
  const getList = (ed) => $$('.list-row input', ed).map((i) => i.value);
  document.addEventListener('click', (e) => {
    const ed = e.target.closest('[data-list-editor]');
    if (!ed) return;
    const btn = e.target.closest('button');
    if (!btn || btn.disabled) return;
    if (btn.matches('[data-list-add]')) {
      addRow(ed).focus();
    } else {
      const row = btn.closest('.list-row');
      if (!row) return;
      const act = btn.dataset.act;
      if (act === 'up' && row.previousElementSibling) row.previousElementSibling.before(row);
      else if (act === 'down' && row.nextElementSibling) row.nextElementSibling.after(row);
      else if (act === 'del') {
        const next = row.nextElementSibling || row.previousElementSibling;
        row.remove();
        refreshList(ed);
        (next ? $('input', next) : $('[data-list-add]', ed)).focus();
        ed.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }
      refreshList(ed);
      btn.focus();
    }
    ed.dispatchEvent(new Event('input', { bubbles: true }));
  });
  document.addEventListener('input', (e) => {
    const ed = e.target.closest && e.target.closest('[data-list-editor]');
    if (ed && e.target.matches('.list-row input')) refreshList(ed);
  });

  /* ---------- Nghe thử audio đã tải lên (mô phỏng) ---------- */
  let playing = null;
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.media-play');
    if (!b) return;
    const on = b.getAttribute('aria-pressed') !== 'true';
    if (playing && playing !== b) playing.setAttribute('aria-pressed', 'false');
    b.setAttribute('aria-pressed', String(on));
    playing = on ? b : null;
  });

  /* ---------- Hộp xác nhận ---------- */
  document.addEventListener('click', (e) => {
    const o = e.target.closest('[data-open-dialog]');
    if (o) { const d = document.getElementById(o.dataset.openDialog); if (d && !d.open) d.showModal(); return; }
    const c = e.target.closest('[data-close-dialog]');
    if (c) c.closest('dialog').close(c.dataset.closeDialog || 'cancel');
  });

  /* ---------- Bảng điều khiển bản mẫu ---------- */
  const ppBtn = $('.proto-toggle');
  const ppPanel = $('#proto-panel');
  if (ppBtn && ppPanel) {
    ppBtn.addEventListener('click', () => {
      const open = ppPanel.hidden;
      ppPanel.hidden = !open;
      ppBtn.setAttribute('aria-expanded', String(open));
    });
  }
  const ph = $('#pp-ph');
  if (ph) ph.addEventListener('change', (e) => document.body.classList.toggle('show-ph', e.target.checked));
  $$('input[name="pp-role"]').forEach((r) => r.addEventListener('change', () => setRole(r.value)));

  /* ---------- Trang chặn (AccessGate): 401, 403, 500 ----------
     Admin.showGate('401') thay toàn bộ khung bằng <template id="tpl-401">; Admin.showGate(null) trả lại khung.
     Khung bị gỡ khỏi DOM (không chỉ ẩn) để mỗi lúc chỉ có một <h1> và một #main. */
  let gateEl = null, shellRef = null, shellMark = null;
  const showGate = (code) => {
    const tpl = code ? document.getElementById(`tpl-${code}`) : null;
    if (gateEl) { gateEl.remove(); gateEl = null; }
    if (tpl) {
      if (!shellRef) { shellRef = $('.admin-shell'); shellMark = document.createComment('admin-shell'); shellRef.replaceWith(shellMark); }
      gateEl = tpl.content.firstElementChild.cloneNode(true);
      gateEl.id = 'main';
      gateEl.setAttribute('role', 'main');
      shellMark.after(gateEl);
    } else if (shellRef) {
      shellMark.replaceWith(shellRef); shellRef = null; shellMark = null;
    }
    document.body.classList.toggle('is-gated', !!tpl);
    return gateEl;
  };

  window.Admin = {
    $, $$, showToast, setRole, getRole: () => role, USERS, ROLE_LABEL, params, showGate,
    initCounters, updateCounter, list: { setList, getList, addRow, refresh: refreshList },
    md: { init: initMarkdownEditors, select: mdSelect, render: mdRender },
  };

  initMarkdownEditors();
  setRole(role);
  initCounters();
  $$('[data-list-editor]').forEach(refreshList);
})();

/* =========================================================
   Island dùng chung của trang quản trị (bản mẫu). Khai báo ở phạm vi toàn cục
   để script riêng của từng trang gọi: EntityForm (content, guide-edit),
   CatalogList (catalog, topics), PhotoRows (catalog, guide-edit).
   Khi triển khai: mỗi khối thành một island Preact trong src/islands/admin/.
   ========================================================= */
/* EntityForm (island khi triển khai): trạng thái form, thanh lưu, thông báo đầu form, 409.
   Cấu hình: fields [[nhãn, () => giá trị]], validate() → [[selector, nhãn, lời nhắn]], onSaved(), outcome từ bảng Bản mẫu. */
const EntityForm = (cfg) => {
  const { $, $$, showToast, initCounters } = window.Admin;
  const form = cfg.form, body = cfg.body, notices = cfg.notices;
  const saveBtn = $('#btn-save'), status = $('#save-status');
  let view = 'pristine', snapshot = null, saveTimer;
  const STATUS = {
    pristine: ['', 'Chưa có thay đổi'], dirty: ['dirty', 'Có thay đổi chưa lưu'], saving: ['', 'Đang lưu…'],
    saved: ['ok', ''], invalid: ['error', ''], conflict: ['error', 'Chưa lưu: có bản mới hơn'],
    network: ['error', 'Chưa lưu được: mất mạng'], server: ['error', 'Chưa lưu được: lỗi hệ thống'], session: ['error', 'Chưa lưu được: hết phiên'],
  };
  const hhmm = () => new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
  const snap = () => cfg.fields.map(([, g]) => g());
  const changed = () => cfg.fields.map(([l, g], i) => [l, g(), snapshot[i]]).filter(([, a, b]) => a !== b);
  const notice = (tpl) => { notices.replaceChildren($('#' + tpl).content.firstElementChild.cloneNode(true)); return notices.firstElementChild; };
  const setView = (v, extra = {}) => {
    view = v;
    const [tone, text] = STATUS[v] || ['', ''];
    status.dataset.tone = tone;
    status.textContent = extra.status || text;
    saveBtn.disabled = !['dirty', 'invalid', 'network', 'server', 'session'].includes(v);
    saveBtn.toggleAttribute('aria-busy', v === 'saving');
    saveBtn.textContent = v === 'saving' ? 'Đang lưu' : 'Lưu';
    body.disabled = v === 'saving';
    form.setAttribute('aria-busy', String(v === 'saving'));
    const sl = $('#save-link'); if (sl) sl.hidden = !(v === 'saved' && !extra.empty);
    if (['pristine', 'dirty', 'saving'].includes(v) && !extra.keepNotice) notices.replaceChildren();
    if (cfg.onView) cfg.onView(v);
  };
  const markDirty = () => {
    if (['saving', 'conflict'].includes(view)) return;
    const d = changed().length > 0 || (cfg.extraDirty && cfg.extraDirty());
    if (view === 'dirty' && !d) { setView('pristine'); return; }
    if (view !== 'dirty' && d) setView('dirty', { keepNotice: ['invalid', 'network', 'server', 'session'].includes(view) });
  };
  form.addEventListener('input', markDirty);
  form.addEventListener('change', markDirty);
  const clearErrors = () => {
    $$('[aria-invalid="true"]', form).forEach((el) => el.removeAttribute('aria-invalid'));
    $$('.field-error', form).forEach((el) => { if (!el.closest('.media')) el.hidden = true; });
  };
  const showErrors = (errs) => {
    clearErrors();
    errs.forEach(([sel, , msg, errId]) => {
      const el = $(sel); if (!el) return;
      el.setAttribute('aria-invalid', 'true');
      const e = $('#' + (errId || el.id + '-err'));
      if (e) { $('span', e).textContent = msg; e.hidden = false; }
    });
    const n = notice('tpl-invalid');
    $('.n', n).textContent = errs.length;
    $('.errors', n).innerHTML = errs.map(([sel, lab, msg]) => '<li><a href="' + sel + '">' + lab + '</a>: ' + msg + '</li>').join('');
    setView('invalid', { status: 'Có ' + errs.length + ' chỗ cần sửa' });
    n.focus();
  };
  notices.addEventListener('click', (e) => {
    const a = e.target.closest('.errors a');
    if (a) {
      e.preventDefault();
      const t = $(a.getAttribute('href'));
      if (t.closest('details')) t.closest('details').open = true;
      t.scrollIntoView({ block: 'center' });
      (t.matches('input, select, textarea') ? t : ($('input, textarea, select, button', t) || t)).focus({ preventScroll: true });
      return;
    }
    if (e.target.closest('[data-retry]')) save();
    if (e.target.closest('[data-reload]')) reload();
    if (e.target.closest('[data-copy]')) {
      const text = changed().map(([l, v]) => l + ':\n' + v).join('\n\n');
      (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(
        () => showToast('Đã sao chép phần bạn đã sửa.'),
        () => showToast('Không sao chép tự động được. Hãy chọn chữ trong các ô bên dưới rồi sao chép.'));
    }
  });
  const outcome = () => ($('input[name="pp-save"]:checked') || {}).value || 'ok';
  const finishOk = () => {
    snapshot = snap();
    const t = hhmm();
    $('#page-meta').textContent = 'Lưu lần cuối hôm nay, ' + t + ' bởi ' + window.Admin.USERS[window.Admin.getRole()].email;
    const empty = cfg.isEmpty && cfg.isEmpty();
    const n = notice(empty ? 'tpl-saved-empty' : 'tpl-saved');
    setView('saved', { status: (empty ? 'Đã lưu lúc ' + t + '. Website ẩn phần này' : 'Đã lưu lúc ' + t), empty });
    if (cfg.onSaved) cfg.onSaved();
  };
  const fail = (kind) => {
    if (kind === 'conflict') {
      const n = notice('tpl-conflict');
      const ch = changed();
      $('.copy-list', n).innerHTML = ch.length ? ch.map(([l], i) => '<div class="copy-item"><label class="label" for="cp-' + i + '">' + l + '</label><textarea class="textarea" id="cp-' + i + '" readonly rows="4"></textarea></div>').join('')
        : '<p class="hint">' + (cfg.conflictNoText || 'Bạn chỉ đổi ảnh hoặc thứ tự ảnh. Sau khi tải lại, làm lại các thay đổi đó.') + '</p>';
      $$('.copy-item textarea', n).forEach((ta, i) => { ta.value = ch[i][1]; });
      setView('conflict');
      n.focus();
      return;
    }
    const n = notice('tpl-' + kind);
    setView(kind);
    n.focus();
  };
  const save = () => {
    clearErrors();
    const errs = cfg.validate();
    if (errs.length) { showErrors(errs); return; }
    setView('saving');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { const o = outcome(); if (o === 'ok' || !STATUS[o]) finishOk(); else fail(o); }, 1100);
  };
  form.addEventListener('submit', (e) => { e.preventDefault(); if (!saveBtn.disabled) save(); });
  const setLoading = (on) => {
    $('#skeleton').hidden = !on;
    form.hidden = on;
    $('#load-status').textContent = on ? 'Đang tải' : '';
  };
  const reload = () => {
    setLoading(true);
    setTimeout(() => { setLoading(false); cfg.fill(); clearErrors(); snapshot = snap(); setView('pristine'); initCounters(form); sizeAll(); showToast('Đã tải bản mới nhất.'); }, 900);
  };
  addEventListener('beforeunload', (e) => { if (['dirty', 'invalid', 'network', 'server', 'session', 'conflict'].includes(view)) e.preventDefault(); });
  /* Ô Markdown tự cao theo nội dung (tối đa khoảng 22 dòng) để đọc hết trên điện thoại mà không phải cuộn trong ô */
  const autosize = (ta) => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight + 2, 560) + 'px'; };
  const sizeAll = () => $$('.md textarea', form).forEach((t) => { if (t.offsetParent) autosize(t); });
  form.addEventListener('input', (e) => { if (e.target.matches('.md textarea')) autosize(e.target); });
  form.addEventListener('toggle', (e) => { if (e.target.matches('details')) sizeAll(); }, true);
  const reset = () => { clearTimeout(saveTimer); clearErrors(); snapshot = snap(); setView('pristine'); initCounters(form); sizeAll(); };
  return { setView, save, finishOk, fail, showErrors, clearErrors, setLoading, reset, markDirty, view: () => view, snap: () => { snapshot = snap(); }, changed };
};

/* CatalogList (island khi triển khai): danh sách ngắn sửa tại chỗ. Một dòng sửa một lúc.
   Lưu dòng: PUT /api/admin/{collection}/{id} (có expected_updated_at) hoặc POST khi thêm.
   Lên/xuống: PUT /api/admin/sort-order/{collection}, lưu ngay. Xoá: DELETE, 409 IN_USE nếu còn được dùng. */
const CatalogList = (() => {
  const { $, $$, showToast, initCounters } = window.Admin;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ic = (id) => '<svg class="icon" aria-hidden="true"><use href="#' + id + '"/></svg>';
  const slugify = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64);
  const hhmm = () => new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
  const len = (v) => [...v].length;
  const nf = new Intl.NumberFormat('vi-VN');
  const outcome = () => ($('input[name="pp-save"]:checked') || {}).value || 'ok';
  const uploadMode = () => ($('input[name="pp-upload"]:checked') || {}).value || 'ok';
  let uid = 0;
  let editing = null; /* { list, li, item, isNew, snap } của dòng đang mở */

  const FAIL = {
    network: ['Chưa lưu được vì mất kết nối mạng', 'Chữ bạn nhập vẫn còn trong các ô. Kiểm tra wifi hoặc 4G rồi bấm Lưu lần nữa.'],
    server: ['Chưa lưu được do lỗi hệ thống', 'Chữ bạn nhập vẫn còn trong các ô. Thử lại sau ít phút. Nếu vẫn lỗi, gửi mã <strong data-ph>req-7f3a9c2e</strong> cho người bảo trì kỹ thuật.'],
    session: ['Phiên đăng nhập đã hết hạn nên chưa lưu được', 'Chữ bạn nhập vẫn còn ở đây. Mở trang đăng nhập ở tab mới, nhập mã gửi về email, rồi quay lại tab này bấm Lưu.'],
  };
  const STATUS = { pristine: ['', 'Chưa có thay đổi'], dirty: ['dirty', 'Có thay đổi chưa lưu'], saving: ['', 'Đang lưu…'], error: ['error', ''], conflict: ['error', 'Chưa lưu: có bản mới hơn'] };

  function mount(cfg) {
    const root = cfg.root;
    const ul = $('.cl-rows', root);
    const empty = $('.cl-empty', root);
    const addBtn = $('[data-cl-add]', root);
    const notices = $('.cl-notices', root);
    const countEl = $('.cl-count', root);
    const list = { cfg, root, render, items: cfg.items };

    function rowView(it, i, n) {
      const name = esc(it.name);
      const thumb = cfg.thumb ? cfg.thumb(it) : '';
      const saved = it._saved ? '<p class="cl-saved" role="status"><span>' + ic('i-check') + (it._saved === 'new' ? 'Đã thêm lúc ' : 'Đã lưu lúc ') + it._savedAt + '. Nội dung đã lên website.</span>'
        + (cfg.viewHref ? '<a class="link" href="' + cfg.viewHref(it) + '" target="_blank" rel="noopener">Xem trên website<span class="sr-only"> (mở tab mới)</span></a>' : '') + '</p>' : '';
      return '<li class="cl-row' + (thumb ? ' cl-row--thumb' : '') + '" data-id="' + esc(it.id) + '">' + thumb
        + '<div class="cl-main">' + cfg.main(it) + '</div>'
        + '<div class="cl-actions">'
        + '<button type="button" class="btn btn-outline btn-sm cl-edit-btn" data-act="edit" aria-label="Sửa ' + cfg.what + ' ' + name + '">' + ic('i-pencil') + ' Sửa</button>'
        + '<button type="button" class="icon-btn" data-act="up" aria-label="Đưa ' + name + ' lên trên"' + (i === 0 ? ' disabled' : '') + '>' + ic('i-arrow-up') + '</button>'
        + '<button type="button" class="icon-btn" data-act="down" aria-label="Đưa ' + name + ' xuống dưới"' + (i === n - 1 ? ' disabled' : '') + '>' + ic('i-arrow-down') + '</button>'
        + '<button type="button" class="icon-btn icon-btn--danger" data-act="del" aria-label="Xoá ' + cfg.what + ' ' + name + '">' + ic('i-trash') + '</button>'
        + '</div>' + saved + '</li>';
    }

    function fieldHtml(f, fid, it) {
      const opt = f.required ? '' : ' <span class="opt">(không bắt buộc)</span>';
      const describe = fid + '-err ' + fid + '-hint' + (cfg.ruleCheck ? ' ' + fid + '-rule' : '');
      const input = f.type === 'select'
        ? '<div class="select-wrap"><select class="select" id="' + fid + '" name="' + f.key + '" aria-describedby="' + describe + '">'
          + f.options.map(([v, l]) => '<option value="' + v + '">' + l + '</option>').join('') + '</select>' + ic('i-chevron-down') + '</div>'
        : '<input class="input" id="' + fid + '" name="' + f.key + '" type="text" autocomplete="off" data-max="' + f.max + '" aria-describedby="' + describe + '">';
      const rule = cfg.ruleCheck ? '<div class="rule-msg" id="' + fid + '-rule" hidden></div>' : '';
      const en = f.en ? '<details class="en-more"><summary>Thêm bản tiếng Anh <span class="label opt">(không bắt buộc)</span>' + ic('i-chevron-down') + '</summary>'
        + '<div class="en-body"><label class="label" for="' + fid + '-en">' + f.label + ', tiếng Anh</label>'
        + '<input class="input" id="' + fid + '-en" name="' + f.key + '_en" type="text" lang="en" autocomplete="off" data-max="' + f.max + '" aria-describedby="' + fid + '-en-err' + (cfg.ruleCheck ? ' ' + fid + '-en-rule' : '') + '">'
        + '<p class="field-error" id="' + fid + '-en-err" hidden>' + ic('i-alert') + '<span></span></p>'
        + (cfg.ruleCheck ? '<div class="rule-msg" id="' + fid + '-en-rule" hidden></div>' : '')
        + '<div class="field-foot"><p class="hint">Để trống thì bản tiếng Anh của website dùng bản tiếng Việt.</p><span class="counter" data-counter-for="' + fid + '-en" aria-hidden="true"></span></div></div></details>' : '';
      return '<div class="field">'
        + '<label class="label" for="' + fid + '">' + f.label + opt + '</label>' + input + rule
        + '<p class="field-error" id="' + fid + '-err" hidden>' + ic('i-alert') + '<span></span></p>'
        + '<div class="field-foot"><p class="hint" id="' + fid + '-hint">' + (typeof f.hint === 'function' ? f.hint(it) : (f.hint || '')) + '</p>'
        + (f.type === 'select' ? '' : '<span class="counter" data-counter-for="' + fid + '" aria-hidden="true"></span>') + '</div>'
        + en + '</div>';
    }

    function render() {
      const n = list.items.length;
      ul.innerHTML = list.items.map((it, i) => rowView(it, i, n)).join('');
      ul.hidden = n === 0;
      if (empty) empty.hidden = n > 0;
      if (countEl) countEl.textContent = n + ' mục';
      if (cfg.onRender) cfg.onRender(list);
    }

    /* ----- Mở form sửa tại chỗ ----- */
    function openEdit(it, isNew) {
      if (editing) { if (editing.isDirty()) { editing.focus(); return; } editing.close(); }
      render();
      const id = 'cl' + (++uid);
      const li = isNew ? document.createElement('li') : $('[data-id="' + CSS.escape(it.id) + '"]', ul);
      if (isNew) { ul.hidden = false; if (empty) empty.hidden = true; ul.append(li); addBtn.hidden = true; }
      li.className = 'cl-row is-editing';
      const title = isNew ? 'Thêm ' + cfg.what : 'Sửa ' + cfg.what + ' “' + esc(it.name) + '”';
      li.innerHTML = '<form class="cl-edit" novalidate aria-labelledby="' + id + '-t">'
        + '<h3 class="cl-edit-title" id="' + id + '-t">' + title + '</h3>'
        + '<div class="notices"></div>'
        + '<fieldset><legend class="sr-only">' + title + '</legend>'
        + cfg.fields.map((f) => fieldHtml(f, id + '-' + f.key, it)).join('')
        + (isNew ? '<p class="hint">Mã nội bộ: <strong class="cl-slug">chưa có</strong>. Tự tạo từ tên, không đổi được sau khi tạo.</p>' : '')
        + (cfg.extraEdit ? cfg.extraEdit.html(it, id) : '')
        + '</fieldset>'
        + '<div class="cl-edit-actions">'
        + '<button type="submit" class="btn btn-gold btn-sm" disabled>' + (isNew ? 'Thêm' : 'Lưu') + '</button>'
        + '<button type="button" class="btn btn-ghost btn-sm" data-act="cancel">Huỷ</button>'
        + '<p class="save-status" role="status">Chưa có thay đổi</p></div></form>';
      const form = $('form', li);
      cfg.fields.forEach((f) => {
        const el = $('#' + id + '-' + f.key, li);
        el.value = isNew ? (f.def || '') : (it[f.key] || '');
        const en = $('#' + id + '-' + f.key + '-en', li);
        if (en) { en.value = isNew ? '' : (it[f.key + '_en'] || ''); if (en.value) en.closest('details').open = true; }
      });
      editing = { list, li, form, item: it, isNew, id, view: 'pristine', isDirty: () => isDirty(), close: () => closeEdit(), focus: () => focusEditing() };
      if (cfg.extraEdit) cfg.extraEdit.mount(editing);
      editing.snap = snap();
      initCounters(li);
      form.addEventListener('input', onInput);
      form.addEventListener('change', onInput);
      form.addEventListener('submit', (e) => { e.preventDefault(); save(); });
      $('[data-act="cancel"]', form).addEventListener('click', cancel);
      $('input, select', form).focus();
      return editing;
    }
    function values() {
      const v = {};
      cfg.fields.forEach((f) => {
        v[f.key] = $('#' + editing.id + '-' + f.key, editing.li).value;
        const en = $('#' + editing.id + '-' + f.key + '-en', editing.li);
        if (en) v[f.key + '_en'] = en.value;
      });
      if (cfg.extraEdit) Object.assign(v, cfg.extraEdit.values(editing));
      return v;
    }
    function snap() { return JSON.stringify(values()); }
    function isDirty() { return editing && snap() !== editing.snap; }
    function setStatus(v, text) {
      editing.view = v;
      const st = $('.save-status', editing.form);
      const [tone, t] = STATUS[v] || ['', ''];
      st.dataset.tone = tone; st.textContent = text || t;
      const btn = $('[type="submit"]', editing.form);
      btn.disabled = !(v === 'dirty' || v === 'error');
      btn.toggleAttribute('aria-busy', v === 'saving');
      btn.textContent = v === 'saving' ? 'Đang lưu' : (editing.isNew ? 'Thêm' : 'Lưu');
      $('fieldset', editing.form).disabled = v === 'saving';
      $('[data-act="cancel"]', editing.form).disabled = v === 'saving';
    }
    function onInput(e) {
      if (!editing || editing.view === 'saving') return;
      if (editing.isNew && e && e.target.name === cfg.fields[0].key) $('.cl-slug', editing.form).textContent = slugify(e.target.value) || 'chưa có';
      if (cfg.ruleCheck && e && e.target.matches('input[type="text"]')) liveRule(e.target);
      if (editing.view === 'conflict') return;
      const d = isDirty();
      if (editing.view === 'error') { if (!d) setStatus('pristine'); return; }
      setStatus(d ? 'dirty' : 'pristine');
    }
    /* Quy tắc kiểm tra ngay khi gõ (chủ đề tình cảm, VAL-15): báo nhẹ nhàng dưới ô */
    let ruleTimer;
    function liveRule(el) {
      clearTimeout(ruleTimer);
      ruleTimer = setTimeout(() => showRule(el, cfg.ruleCheck(el.value)), 250);
    }
    function showRule(el, html) {
      const box = $('#' + el.id + '-rule');
      if (!box) return;
      box.innerHTML = html || '';
      box.hidden = !html;
      if (html) el.setAttribute('aria-invalid', 'true');
      else if (!$('#' + el.id + '-err:not([hidden])')) el.removeAttribute('aria-invalid');
    }
    function clearErrors() {
      $$('[aria-invalid="true"]', editing.form).forEach((el) => el.removeAttribute('aria-invalid'));
      $$('.field-error', editing.form).forEach((el) => { el.hidden = true; });
      $$('.rule-msg', editing.form).forEach((el) => { el.hidden = true; });
      $('.notices', editing.form).replaceChildren();
    }
    function fieldErr(el, msg) {
      el.setAttribute('aria-invalid', 'true');
      const e = $('#' + el.id + '-err');
      if (e) { $('span', e).textContent = msg; e.hidden = false; }
    }
    function validate(v) {
      const errs = [];
      cfg.fields.forEach((f) => {
        if (f.type === 'select') return;
        const el = $('#' + editing.id + '-' + f.key, editing.li);
        const val = v[f.key].trim();
        if (f.required && !val) errs.push([el, f.label, 'Không được để trống.']);
        else if (len(val) > f.max) errs.push([el, f.label, 'Dài ' + nf.format(len(val)) + ' ký tự, tối đa ' + f.max + '. Hãy rút gọn.']);
        else if (cfg.ruleCheck && cfg.ruleCheck(val)) errs.push([el, f.label, null]);
        const en = $('#' + editing.id + '-' + f.key + '-en', editing.li);
        if (en && cfg.ruleCheck && cfg.ruleCheck(en.value)) errs.push([en, f.label + ', tiếng Anh', null]);
        if (en && len(en.value.trim()) > f.max) errs.push([en, f.label + ', tiếng Anh', 'Dài quá ' + f.max + ' ký tự.']);
      });
      if (editing.isNew) {
        const s = slugify(v[cfg.fields[0].key]);
        const el = $('#' + editing.id + '-' + cfg.fields[0].key, editing.li);
        if (s && list.items.some((x) => x.id === s)) errs.push([el, cfg.fields[0].label, 'Đã có ' + cfg.what + ' “' + v[cfg.fields[0].key].trim() + '”. Đặt tên khác.']);
      }
      if (cfg.extraEdit && cfg.extraEdit.validate) errs.push(...cfg.extraEdit.validate(editing, v));
      return errs;
    }
    function showErrors(errs) {
      clearErrors();
      errs.forEach(([el, , msg]) => {
        if (msg === null) showRule(el, cfg.ruleCheck(el.value));
        else if (el.classList.contains('field-error')) { $('span', el).textContent = msg; el.hidden = false; }
        else fieldErr(el, msg);
      });
      /* Tóm tắt lỗi chỉ khi có từ hai chỗ trở lên; một chỗ thì đưa con trỏ tới ô đó là đủ */
      if (errs.length > 1) {
        const n = notice('error', 'Chưa lưu được. Có ' + errs.length + ' chỗ cần sửa:', '<ul class="errors">' + errs.map(([el, lab, msg]) =>
          '<li><a href="#' + (el.id || '') + '">' + lab + '</a>' + (msg ? ': ' + msg : ': chủ đề tình cảm') + '</li>').join('') + '</ul>');
        n.addEventListener('click', (e) => { const a = e.target.closest('a'); if (!a) return; e.preventDefault(); const t = $(a.getAttribute('href')); if (t) t.focus(); });
      }
      setStatus('error', 'Có ' + errs.length + ' chỗ cần sửa');
      const first = errs[0][0];
      if (first.closest('details')) first.closest('details').open = true;
      (first.matches('input, select') ? first : ($('button', first.closest('fieldset')) || first)).focus();
    }
    function notice(kind, title, html, actions) {
      const box = $('.notices', editing.form);
      const icon = { error: 'i-alert', warn: 'i-alert', success: 'i-check' }[kind];
      box.innerHTML = '<div class="notice notice--' + kind + '" tabindex="-1">' + ic(icon)
        + '<div class="notice-body"><p class="notice-title">' + title + '</p>' + (html || '')
        + (actions ? '<div class="notice-actions">' + actions + '</div>' : '') + '</div></div>';
      return box.firstElementChild;
    }

    /* ----- Lưu một dòng ----- */
    let saveTimer;
    function save() {
      const ed = editing;
      if (!ed || ed.view === 'saving') return;
      const v = values();
      clearErrors();
      const errs = validate(v);
      if (errs.length) { showErrors(errs); return; }
      setStatus('saving');
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        if (editing !== ed) return;
        const o = outcome();
        if (o === 'min_items' && cfg.extraEdit && cfg.extraEdit.serverMinItems) { setStatus('error', 'Chưa lưu được'); cfg.extraEdit.serverMinItems(ed); return; }
        if (o === 'conflict' && !ed.isNew) {
          const n = notice('warn', '“' + esc(ed.item.name) + '” vừa được lưu ở nơi khác',
            '<p>Trong lúc bạn sửa, một người khác (hoặc chính bạn ở tab khác) đã lưu bản mới hơn. Để không ghi đè lên bản đó, thay đổi của bạn chưa được lưu.</p>'
            + '<p>Chữ bạn vừa nhập vẫn còn trong các ô bên dưới. Sao chép nếu cần, rồi bấm Tải lại bản mới nhất.</p>',
            '<button type="button" class="btn btn-ink btn-sm" data-reload>' + ic('i-refresh') + ' Tải lại bản mới nhất</button>');
          $('[data-reload]', n).addEventListener('click', reloadRow);
          setStatus('conflict');
          n.focus();
          return;
        }
        if (FAIL[o]) {
          const [t, p] = FAIL[o];
          const act = o === 'session'
            ? '<a class="btn btn-outline btn-sm" href="/admin" target="_blank" rel="noopener" data-route="/admin ở tab mới (Cloudflare Access hiện trang nhập email và mã OTP)">Đăng nhập lại ở tab mới</a>'
            : '<button type="submit" class="btn btn-outline btn-sm">Lưu lại</button>';
          const n = notice('error', t, '<p>' + p + '</p>', act);
          setStatus('error', 'Chưa lưu được');
          n.focus();
          return;
        }
        /* Thành công */
        const now = hhmm();
        if (ed.isNew) {
          const it = Object.assign({ id: slugify(v[cfg.fields[0].key]), used: [] }, cfg.newItem ? cfg.newItem() : {}, trimVals(v), { _saved: 'new', _savedAt: now });
          list.items.push(it);
        } else {
          Object.assign(ed.item, trimVals(v), { _saved: 'edit', _savedAt: now });
        }
        const target = ed.isNew ? list.items[list.items.length - 1] : ed.item;
        if (cfg.extraEdit && cfg.extraEdit.apply) cfg.extraEdit.apply(ed, target);
        list.items.forEach((x) => { if (x !== target) delete x._saved; });
        const savedId = ed.isNew ? list.items[list.items.length - 1].id : ed.item.id;
        editing = null;
        addBtn.hidden = false;
        render();
        const b = $('[data-id="' + CSS.escape(savedId) + '"] [data-act="edit"]', ul);
        if (b) b.focus();
      }, 900);
    }
    function trimVals(v) { const o = {}; Object.keys(v).forEach((k) => { o[k] = typeof v[k] === 'string' ? v[k].trim() : v[k]; }); return o; }
    function reloadRow() {
      const ed = editing;
      const it = ed.item;
      /* Bản mẫu: bản mới nhất trên máy chủ giống bản cũ, cộng dấu vết người khác vừa sửa */
      if (cfg.latest) cfg.latest(it);
      closeEdit(false);
      openEdit(it, false);
      showToast('Đã tải bản mới nhất. Sửa lại rồi bấm Lưu.');
    }
    function cancel() {
      const wasDirty = isDirty();
      const ed = editing;
      closeEdit(true);
      if (wasDirty) showToast('Đã huỷ thay đổi.');
      const b = ed.isNew ? addBtn : $('[data-id="' + CSS.escape(ed.item.id) + '"] [data-act="edit"]', ul);
      if (b) b.focus();
    }
    function closeEdit() {
      clearTimeout(saveTimer);
      if (!editing) return;
      if (editing.cleanup) editing.cleanup();
      editing = null;
      addBtn.hidden = false;
      render();
    }
    function focusEditing() {
      if (cfg.reveal) cfg.reveal();
      const f = $('input, select', editing.form);
      editing.li.scrollIntoView({ block: 'center' });
      if (f) f.focus({ preventScroll: true });
      showToast('Lưu hoặc huỷ phần đang sửa ở “' + (editing.isNew ? 'mục mới' : editing.item.name) + '” trước.');
    }

    /* ----- Lên/xuống: lưu ngay ----- */
    function move(it, dir) {
      const i = list.items.indexOf(it);
      const j = i + dir;
      if (j < 0 || j >= list.items.length) return;
      const before = list.items.slice();
      [list.items[i], list.items[j]] = [list.items[j], list.items[i]];
      list.items.forEach((x) => delete x._saved);
      notices.replaceChildren();
      render();
      const act = dir < 0 ? 'up' : 'down';
      const row = $('[data-id="' + CSS.escape(it.id) + '"]', ul);
      const b = $('[data-act="' + act + '"]', row);
      (b.disabled ? $('[data-act="' + (act === 'up' ? 'down' : 'up') + '"]', row) : b).focus();
      const o = outcome();
      setTimeout(() => {
        if (FAIL[o]) {
          list.items = before; render();
          listNotice('error', 'Chưa lưu được thứ tự mới', o === 'session' ? 'Phiên đăng nhập đã hết hạn. Đăng nhập lại ở tab mới rồi thử lại.' : (o === 'network' ? 'Mất kết nối mạng. Thứ tự đã trở lại như cũ; kiểm tra wifi hoặc 4G rồi thử lại.' : 'Lỗi hệ thống. Thứ tự đã trở lại như cũ; thử lại sau ít phút.'));
        } else showToast('Đã lưu thứ tự mới. Website hiện theo thứ tự này.');
      }, 400);
    }
    function listNotice(kind, title, text) {
      notices.innerHTML = '<div class="notice notice--' + kind + '" role="alert">' + ic(kind === 'success' ? 'i-check' : 'i-alert')
        + '<div class="notice-body"><p class="notice-title">' + title + '</p><p>' + text + '</p></div></div>';
    }

    /* ----- Xoá ----- */
    function del(it) {
      if (it.used && it.used.length) return blocked(it, false);
      const d = $('#dlg-del');
      $('.dlg-title', d).textContent = 'Xoá ' + cfg.what + ' “' + it.name + '”?';
      $('.dlg-list', d).innerHTML = cfg.delConsequences(it).map((t) => '<li>' + t + '</li>').join('');
      d.returnValue = '';
      d.showModal();
      d.addEventListener('close', () => {
        if (d.returnValue !== 'confirm') { focusRow(it, 'del'); return; }
        const o = outcome();
        if ($('#pp-inuse') && $('#pp-inuse').checked) { it.used = cfg.raceUser ? [cfg.raceUser(it)] : [{ label: 'một mục khác' }]; render(); return blocked(it, true); }
        if (FAIL[o]) { listNotice('error', 'Chưa xoá được “' + esc(it.name) + '”', o === 'network' ? 'Mất kết nối mạng. Kiểm tra wifi hoặc 4G rồi bấm xoá lần nữa.' : (o === 'session' ? 'Phiên đăng nhập đã hết hạn. Đăng nhập lại ở tab mới rồi thử lại.' : 'Lỗi hệ thống. Thử lại sau ít phút.')); focusRow(it, 'del'); return; }
        const i = list.items.indexOf(it);
        list.items.splice(i, 1);
        render();
        showToast('Đã xoá ' + cfg.what + ' “' + it.name + '”.');
        const next = list.items[Math.min(i, list.items.length - 1)];
        const b = next ? $('[data-id="' + CSS.escape(next.id) + '"] [data-act="edit"]', ul) : addBtn;
        if (b) b.focus();
      }, { once: true });
    }
    function blocked(it, race) {
      const d = $('#dlg-inuse');
      $('.dlg-title', d).textContent = 'Chưa xoá được “' + it.name + '”';
      $('.inuse-lead', d).textContent = (race ? 'Trong lúc bạn xác nhận, mục này vừa được dùng ở nơi khác. ' : '') + cfg.inUseLead(it);
      $('.dlg-list', d).innerHTML = it.used.map((u) => '<li>' + (u.href ? '<a class="link" href="' + u.href + '">' + esc(u.label) + '</a>' : esc(u.label)) + '</li>').join('');
      $('.inuse-how', d).textContent = cfg.inUseHow(it);
      d.showModal();
      d.addEventListener('close', () => focusRow(it, 'del'), { once: true });
    }
    function focusRow(it, act) { const b = $('[data-id="' + CSS.escape(it.id) + '"] [data-act="' + act + '"]', ul); if (b) b.focus(); }

    ul.addEventListener('click', (e) => {
      const b = e.target.closest('.cl-actions [data-act]');
      if (!b || b.disabled) return;
      const it = list.items.find((x) => x.id === b.closest('.cl-row').dataset.id);
      if (!it) return;
      if (b.dataset.act === 'edit') { list.items.forEach((x) => delete x._saved); openEdit(it, false); }
      if (b.dataset.act === 'up') move(it, -1);
      if (b.dataset.act === 'down') move(it, 1);
      if (b.dataset.act === 'del') del(it);
    });
    addBtn.addEventListener('click', () => { list.items.forEach((x) => delete x._saved); openEdit({}, true); });

    Object.assign(list, { openEdit, save, closeEdit, del, editing: () => editing, setItems: (a) => { list.items = a; render(); } });
    render();
    return list;
  }
  return { mount, esc, slugify, ic, uploadMode, editing: () => editing };
})();

/* PhotoRows: danh sách ảnh dạng hàng có lên, xuống, gỡ và Thêm ảnh (giống ảnh riêng ở hồ sơ Reader).
   Ảnh tải lên qua POST /api/admin/media; chỉ gắn vào bản ghi khi bấm Lưu. */
const PhotoRows = (opts) => {
  const { $, $$ } = window.Admin;
  const ic = (id) => '<svg class="icon" aria-hidden="true"><use href="#' + id + '"/></svg>';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const root = opts.root;
  const listEl = $('.photo-list', root), emptyEl = $('.list-empty', root), addBtn = $('[data-photo-add]', root), countEl = $('.photo-count', root), errEl = $('.photo-err', root);
  let items = opts.items.slice();
  let timer = null;
  const max = opts.max || 20;
  const render = () => {
    listEl.innerHTML = items.map((p, i) => {
      const n = 'ảnh “' + esc(p.name) + '”';
      return '<div class="photo-row" data-ph><div class="photo-img">' + opts.art(p) + '</div><div class="photo-row-body"><p class="photo-cap">' + esc(p.name) + (p.meta ? '<small>' + esc(p.meta) + '</small>' : '') + (p.isNew ? '<small>Ảnh mới, lên website khi bạn bấm Lưu</small>' : '') + '</p>'
        + '<div class="photo-actions">'
        + '<button type="button" class="icon-btn" data-ph-act="up" data-i="' + i + '" aria-label="Đưa ' + n + ' lên trước"' + (i === 0 ? ' disabled' : '') + '>' + ic('i-arrow-up') + '</button>'
        + '<button type="button" class="icon-btn" data-ph-act="down" data-i="' + i + '" aria-label="Đưa ' + n + ' ra sau"' + (i === items.length - 1 ? ' disabled' : '') + '>' + ic('i-arrow-down') + '</button>'
        + '<button type="button" class="icon-btn icon-btn--danger" data-ph-act="del" data-i="' + i + '" aria-label="Gỡ ' + n + '">' + ic('i-trash') + '</button>'
        + '</div></div></div>';
    }).join('');
    emptyEl.hidden = items.length > 0;
    addBtn.disabled = items.length >= max;
    countEl.textContent = items.length + '/' + max + ' ảnh';
  };
  const changed = () => root.dispatchEvent(new Event('input', { bubbles: true }));
  const fail = (msg) => { $('span', errEl).textContent = msg; errEl.hidden = false; };
  const add = () => {
    const mode = (document.querySelector('input[name="pp-upload"]:checked') || {}).value || 'ok';
    errEl.hidden = true;
    if (mode === 'type') return fail('File “anh-chup.heic” không phải ảnh JPG, PNG hoặc WebP. Hãy chụp màn hình ảnh rồi tải lại, hoặc chọn ảnh khác.');
    if (mode === 'size') return fail('File “anh-goc.png” nặng 24,6 MB, quá giới hạn 20 MB. Hãy chọn ảnh nhẹ hơn.');
    emptyEl.hidden = true;
    addBtn.disabled = true;
    const tile = document.createElement('div');
    tile.className = 'photo-row photo--uploading';
    tile.innerHTML = '<div class="photo-img"></div><div class="photo-row-body"><p class="photo-cap" role="status">Đang tải ảnh lên…</p><div class="progress" role="progressbar" aria-label="Tiến độ tải ảnh" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="progress-fill"></div></div><div><button type="button" class="btn btn-ghost btn-sm" data-ph-cancel>Huỷ tải lên</button></div></div>';
    listEl.append(tile);
    let p = 0;
    timer = setInterval(() => {
      p += 12;
      $('.progress-fill', tile).style.width = Math.min(p, 100) + '%';
      $('.progress', tile).setAttribute('aria-valuenow', Math.min(p, 100));
      if (mode === 'network' && p >= 60) { clearInterval(timer); render(); fail('Mất kết nối khi đang tải ảnh lên. Bấm ' + addBtn.textContent.trim() + ' để thử lại.'); addBtn.focus(); return; }
      if (p >= 100) { clearInterval(timer); items.push({ name: opts.newName(items.length + 1), meta: 'JPG, 1080 × 1350, 310 KB', isNew: true }); render(); changed(); addBtn.focus(); }
    }, 140);
  };
  addBtn.addEventListener('click', add);
  listEl.addEventListener('click', (e) => {
    if (e.target.closest('[data-ph-cancel]')) { clearInterval(timer); render(); addBtn.focus(); window.Admin.showToast('Đã huỷ tải lên.'); return; }
    const b = e.target.closest('[data-ph-act]');
    if (!b || b.disabled) return;
    const i = Number(b.dataset.i), act = b.dataset.phAct;
    if (act === 'up') [items[i - 1], items[i]] = [items[i], items[i - 1]];
    if (act === 'down') [items[i + 1], items[i]] = [items[i], items[i + 1]];
    if (act === 'del') { const gone = items.splice(i, 1)[0]; window.Admin.showToast('Đã gỡ ảnh “' + gone.name + '”. Bấm Lưu để áp dụng.'); }
    render(); changed();
    const next = act === 'up' ? i - 1 : act === 'down' ? i + 1 : i;
    const f = act === 'del' ? ($$('[data-ph-act="del"]', listEl)[Math.min(i, items.length - 1)] || addBtn) : $('[data-ph-act="' + act + '"][data-i="' + next + '"]', listEl);
    if (f && !f.disabled) f.focus(); else { const alt = $('[data-ph-act][data-i="' + next + '"]:not(:disabled)', listEl); if (alt) alt.focus(); }
  });
  render();
  return { get: () => items.map((p) => p.name).join('|'), items: () => items, set: (a) => { items = a.slice(); errEl.hidden = true; render(); }, stop: () => clearInterval(timer), fail, add };
};
