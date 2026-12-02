/* =========================================================
   BẢN MẪU GIAO DIỆN, không phải code ứng dụng.
   Script dùng chung cho mọi trang công khai của bản mẫu.
   Trang công khai thật chỉ cần: menu điện thoại, trình phát audio,
   khối thông điệp vũ trụ (ngân sách JS ≤ 20 KB, NFR-02).
   Phần "Bản mẫu" (định tuyến giữa các file, bảng điều khiển, toast)
   chỉ phục vụ việc duyệt thiết kế.
   ========================================================= */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---------- Bản mẫu: định tuyến giữa các file ---------- */
  const ROOT = new URL('../', document.currentScript.src);
  const ROUTES = {
    '/': 'home.html',
    '/ve-chung-toi': 've-chung-toi.html',
    '/dich-vu': 'dich-vu.html',
    '/quy-trinh': 'quy-trinh.html',
    '/huong-dan-trai-bai': 'huong-dan-trai-bai.html',
    '/thong-diep-vu-tru': 'thong-diep-vu-tru.html',
    '/404': 'loi.html?ma=404',
    '/500': 'loi.html?ma=500',
    '/admin': 'admin/index.html',
  };
  const resolveRoute = (path) => {
    if (ROUTES[path]) return ROUTES[path];
    const m = path.match(/^\/dich-vu\/([a-z0-9-]+)$/);
    if (m) return `dich-vu-goi.html?goi=${m[1]}`;
    return null;
  };

  /* ---------- Thông báo nhanh (chỉ dùng trong bản mẫu) ---------- */
  const toast = $('.toast');
  let toastTimer;
  const showToast = (msg) => {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-on'), 3600);
  };

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    /* Liên kết ra ngoài (Google Form, Messenger, fanpage, email): chỉ báo đích đến */
    if (a.dataset.route) {
      e.preventDefault();
      showToast(`Bản mẫu: nút này dẫn tới ${a.dataset.route}`);
      return;
    }
    const href = a.getAttribute('href');
    if (!href || !href.startsWith('/')) return;
    e.preventDefault();
    const [path, hash = ''] = href.split('#');
    const file = resolveRoute(path);
    if (!file) { showToast(`Bản mẫu: chưa có trang ${path}`); return; }
    const target = new URL(file, ROOT);
    if (hash) target.hash = hash;
    location.href = target.href;
  });

  /* ---------- Menu trên điện thoại ---------- */
  const menuBtn = $('.menu-btn');
  const sheet = $('#nav-sheet');
  if (menuBtn && sheet) {
    const setMenu = (open) => {
      menuBtn.setAttribute('aria-expanded', String(open));
      $('.menu-label', menuBtn).textContent = open ? 'Đóng' : 'Menu';
      sheet.hidden = !open;
      document.body.classList.toggle('no-scroll', open);
      if (open) $('a', sheet).focus();
    };
    menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
    sheet.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !sheet.hidden) { setMenu(false); menuBtn.focus(); }
    });
    matchMedia('(min-width: 1024px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });
  }

  /* ---------- Thông điệp vũ trụ ----------
     Cùng một ngày (giờ Việt Nam) luôn ra cùng một thông điệp (Q-A22).
     Bản thật gọi GET /api/blessing/today; ở đây mô phỏng bằng danh sách mẫu. */
  const BLESSINGS = [
    'Hôm nay, hãy để mọi việc diễn ra theo nhịp của nó. Điều gì thuộc về bạn sẽ đến đúng lúc.',
    'Bạn không cần biết hết con đường. Chỉ cần bước tiếp một bước bằng sự bình an.',
    'Lắng nghe trái tim mình thêm một chút. Câu trả lời bạn tìm đã ở rất gần.',
    'Mỗi điều bạn trải qua đều đang chuẩn bị cho bạn một điều tốt đẹp hơn.',
    'Hãy dịu dàng với chính mình hôm nay. Bạn đã làm tốt hơn bạn nghĩ.',
  ];
  const today = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric',
  }).format(new Date());
  const pick = (list, key) => {
    let h = 2166136261;
    for (const ch of key) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
    return list[(h >>> 0) % list.length];
  };
  const blessSection = $('[data-blessing]');
  const bcard = blessSection && $('.bcard', blessSection);
  let renderBlessing = () => {};
  /* Nguồn chữ thông điệp: bản thật là kết quả GET /api/blessing/today.
     Trang bản mẫu có thể thay bằng setBlessingSource(fn) để thử độ dài chữ. */
  let blessSource = () => pick(BLESSINGS, today);
  const setBlessingSource = (fn) => { blessSource = fn; };
  /* Độ dài chữ quyết định cỡ chữ của lá bài (≤ 160 ký tự: cỡ lớn; ≤ 420: cỡ vừa; dài hơn: lá nới rộng).
     Đặt ngay lúc điền chữ, không cần theo dõi DOM. */
  const lengthOf = (text) => (text.length <= 160 ? 'short' : text.length <= 420 ? 'medium' : 'long');
  if (bcard) {
    $$('.bcard-date', blessSection).forEach((el) => { el.textContent = today; });
    let blessTimer;
    renderBlessing = (mode) => {
      clearTimeout(blessTimer);
      /* Trang chủ: danh sách trống thì ẩn cả khối (EX-13).
         Trang riêng /thong-diep-vu-tru: giữ trang, hiện trạng thái trống. */
      const hideWhenEmpty = blessSection.dataset.blessing === 'hide-empty';
      blessSection.hidden = mode === 'empty' && hideWhenEmpty;
      if (mode === 'empty') {
        if (hideWhenEmpty) { showToast('Danh sách thông điệp trống: khối Thông điệp vũ trụ được ẩn (EX-13).'); return; }
        bcard.removeAttribute('aria-busy');
        bcard.removeAttribute('data-length');
        bcard.dataset.state = 'empty';
        return;
      }
      bcard.removeAttribute('data-length');
      bcard.dataset.state = 'loading';
      bcard.setAttribute('aria-busy', 'true');
      if (mode === 'loading') return;
      blessTimer = setTimeout(() => {
        bcard.removeAttribute('aria-busy');
        if (mode === 'error') { bcard.dataset.state = 'error'; return; }
        const text = blessSource().trim();
        $('.bcard-text', bcard).textContent = text;
        bcard.dataset.length = lengthOf(text);
        bcard.dataset.state = 'ready';
      }, 700);
    };
    const retry = $('.bcard-retry', bcard);
    if (retry) retry.addEventListener('click', () => {
      const r = $('input[name="pp-bless"][value="ready"]');
      if (r) r.checked = true;
      renderBlessing('ready');
    });
    renderBlessing('ready');
  }

  /* ---------- Trình phát audio (mô phỏng) ----------
     Mỗi lúc chỉ phát một file. Thuộc tính trên .audio:
     data-duration (giây), data-name (tên Reader), data-kind ("intro" | "connect" | "both"). */
  let audioMode = 'ok';
  let current = null;
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const initAudio = (root = document) => $$('.audio', root).forEach((p) => {
    if (p.dataset.ready) return; /* gắn một lần; gọi lại được cho phần tử thêm sau */
    p.dataset.ready = '1';
    const btn = $('.audio-btn', p);
    const fill = $('.audio-fill', p);
    const time = $('.audio-time', p);
    const dur = Number(p.dataset.duration) || 60;
    const name = p.dataset.name || '';
    /* data-kind="both": audio giới thiệu và hướng dẫn kết nối là cùng một file (Q-A14) */
    const what = { connect: 'hướng dẫn kết nối', both: 'phần giới thiệu và hướng dẫn kết nối' }[p.dataset.kind] || 'phần giới thiệu';
    let t = 0, timer = null, loadTimer = null;
    const setState = (s) => {
      p.dataset.state = s;
      btn.setAttribute('aria-label', s === 'playing' || s === 'loading'
        ? `Tạm dừng ${what} của ${name}`
        : `Nghe ${what} của ${name}`);
    };
    const render = () => {
      if (fill) fill.style.width = `${(t / dur) * 100}%`;
      if (time) time.textContent = `${fmt(t)} / ${fmt(dur)}`;
    };
    const stop = (ended) => {
      clearInterval(timer); clearTimeout(loadTimer); timer = null;
      if (ended) { t = 0; render(); setState('idle'); } else { setState('paused'); }
      if (current === api) current = null;
    };
    const play = () => {
      if (current && current !== api) current.pause();
      current = api;
      setState('loading');
      loadTimer = setTimeout(() => {
        if (audioMode === 'error') { setState('error'); current = null; return; }
        setState('playing');
        timer = setInterval(() => { t = Math.min(dur, t + 0.25); render(); if (t >= dur) stop(true); }, 250);
      }, 650);
    };
    const api = { pause: () => stop(false) };
    btn.addEventListener('click', () => {
      const s = p.dataset.state;
      if (s === 'playing' || s === 'loading') stop(false); else play();
    });
    setState(p.dataset.state || 'idle');
    render();
  });
  initAudio();

  /* ---------- Mở <details> theo anchor ----------
     Thuộc thiết kế (bản thật cũng cần, vài dòng JS): mở trang bằng link có anchor trùng id của một
     <details> (vd. /huong-dan-trai-bai#tarot) thì mục đó tự mở. Không có JS thì vẫn bấm tiêu đề để mở. */
  const detailsFor = (id) => {
    const el = id && document.getElementById(id);
    return el && el.tagName === 'DETAILS' && !el.hidden ? el : null;
  };
  const openFromHash = (scroll) => {
    const d = detailsFor(decodeURIComponent(location.hash.slice(1)));
    if (!d) return;
    d.open = true;
    if (scroll) d.scrollIntoView({ block: 'start' });
  };
  openFromHash(false);
  addEventListener('hashchange', () => openFromHash(true));
  /* Bấm lại link của anchor hiện tại: hashchange không chạy, nên mở trực tiếp */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    const d = a && detailsFor(a.getAttribute('href').slice(1));
    if (d) d.open = true;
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
  $$('input[name="pp-bless"]').forEach((r) => r.addEventListener('change', () => renderBlessing(r.value)));
  $$('input[name="pp-audio"]').forEach((r) => r.addEventListener('change', () => {
    audioMode = r.value;
    $$('.audio[data-state="error"]').forEach((p) => { p.dataset.state = 'idle'; });
  }));

  /* Cho script riêng của từng trang dùng lại */
  window.Proto = { $, $$, showToast, renderBlessing, setBlessingSource, initAudio, openFromHash, today, pick, BLESSINGS };
})();
