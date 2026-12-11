// Mở `<details>` theo anchor (component-library.md mục 9; MoreDetails CMP-24, GuideSection CMP-43).
// D-18: chỉ mở `<details>` có id trùng hash hoặc chứa phần tử có id đó; `#reader-<id>` nằm
// ngoài mọi `<details>` nên chỉ cuộn. Không có JS thì người xem vẫn bấm tiêu đề để mở.

function idFromHash(hash: string): string | null {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  if (raw === '') return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

/**
 * Id của `<details>` cần mở cho `hash`, hoặc `null`. `detailsIds`: id các `<details>` trên trang;
 * `containerOf(id)`: id của `<details>` gần nhất chứa phần tử `id` (không có thì `null`).
 */
export function detailsToOpen(
  hash: string,
  detailsIds: string[],
  containerOf: (id: string) => string | null,
): string | null {
  const id = idFromHash(hash);
  if (id === null) return null;
  if (detailsIds.includes(id)) return id;
  const container = containerOf(id);
  return container !== null && detailsIds.includes(container) ? container : null;
}

export function initDetailsAnchor(doc: Document, win: Window): void {
  if (doc.documentElement.dataset.detailsAnchor) return;
  doc.documentElement.dataset.detailsAnchor = '1';

  const open = (hash: string, scroll: boolean) => {
    const ids = [...doc.querySelectorAll('details[id]')].map((d) => d.id);
    const containerOf = (id: string) => doc.getElementById(id)?.closest('details[id]')?.id ?? null;
    const id = detailsToOpen(hash, ids, containerOf);
    const details = id === null ? null : doc.getElementById(id);
    if (!(details instanceof HTMLDetailsElement) || details.hidden) return;
    details.open = true;
    if (scroll) doc.getElementById(idFromHash(hash) ?? '')?.scrollIntoView({ block: 'start' });
  };

  open(win.location.hash, true);
  win.addEventListener('hashchange', () => open(win.location.hash, true));
  // Bấm lại link của anchor đang ở: `hashchange` không chạy nên mở trực tiếp.
  doc.addEventListener('click', (e) => {
    const link = (e.target as Element).closest('a[href^="#"]');
    const href = link?.getAttribute('href');
    if (href && href === win.location.hash) open(href, false);
  });
}
