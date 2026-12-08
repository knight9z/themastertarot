// DOM tối giản để render island Preact trong project `unit` (Node, không có jsdom/happy-dom).
// Chỉ có đúng những API mà phần diff của Preact dùng: tạo node, chèn/gỡ con, thuộc tính, chữ, sự kiện.
// Không mô phỏng CSS hay layout; test kiểm cấu trúc, thuộc tính và danh tính node.

const XHTML = 'http://www.w3.org/1999/xhtml';
/** Phần tử mà `disabled` có tác dụng (HTML: "disabled form controls"). */
const DISABLEABLE = new Set([
  'button',
  'input',
  'select',
  'textarea',
  'fieldset',
  'optgroup',
  'option',
]);

class FakeNode extends EventTarget {
  parentNode: FakeElement | null = null;
  readonly childNodes: FakeNode[] = [];

  constructor(readonly nodeType: number) {
    super();
  }

  get firstChild(): FakeNode | null {
    return this.childNodes[0] ?? null;
  }

  get nextSibling(): FakeNode | null {
    const siblings = this.parentNode?.childNodes;
    if (!siblings) return null;
    return siblings[siblings.indexOf(this) + 1] ?? null;
  }

  get textContent(): string {
    return this.childNodes.map((child) => child.textContent).join('');
  }
}

export class FakeText extends FakeNode {
  constructor(public data: string) {
    super(3);
  }

  override get textContent(): string {
    return this.data;
  }
}

export class FakeElement extends FakeNode {
  readonly namespaceURI = XHTML;
  readonly style: Record<string, string> = {};
  private readonly attrs = new Map<string, string>();
  // Preact chỉ đổi `onClick` thành sự kiện `click` khi phần tử có thuộc tính `onclick` (như DOM thật);
  // thiếu thì nó nghe sự kiện tên `Click`.
  onclick = null;
  oninput = null;
  onchange = null;
  onsubmit = null;
  onblur = null;
  ontoggle = null;
  onkeydown = null;

  constructor(readonly localName: string) {
    super(1);
  }

  get attributes(): { name: string; value: string }[] {
    return [...this.attrs].map(([name, value]) => ({ name, value }));
  }

  // Tên thuộc tính HTML không phân biệt hoa thường (Preact đặt `tabIndex`, đọc lại là `tabindex`).
  setAttribute(name: string, value: unknown): void {
    this.attrs.set(name.toLowerCase(), String(value));
    // Như trình duyệt: ô đang focus mà bị tắt (kể cả qua `fieldset` cha) thì mất focus về `<body>`.
    if (
      name.toLowerCase() === 'disabled' &&
      focus.current &&
      this.contains(focus.current) &&
      focus.current.inDisabled
    ) {
      focus.current = null;
    }
  }

  getAttribute(name: string): string | null {
    return this.attrs.get(name.toLowerCase()) ?? null;
  }

  hasAttribute(name: string): boolean {
    return this.attrs.has(name.toLowerCase());
  }

  removeAttribute(name: string): void {
    this.attrs.delete(name.toLowerCase());
  }

  contains(node: FakeNode | null): boolean {
    if (!node) return false;
    if (node === this) return true;
    return node.parentNode ? this.contains(node.parentNode) : false;
  }

  /** Còn nằm trong cây của tài liệu (tổ tiên trên cùng là `html`). */
  get isConnected(): boolean {
    if (this.localName === 'html') return true;
    return this.parentNode?.isConnected ?? false;
  }

  insertBefore<T extends FakeNode>(node: T, ref: FakeNode | null): T {
    node.parentNode?.removeChild(node);
    const index = ref ? this.childNodes.indexOf(ref) : -1;
    if (index < 0) this.childNodes.push(node);
    else this.childNodes.splice(index, 0, node);
    node.parentNode = this;
    return node;
  }

  appendChild<T extends FakeNode>(node: T): T {
    return this.insertBefore(node, null);
  }

  removeChild<T extends FakeNode>(node: T): T {
    const index = this.childNodes.indexOf(node);
    if (index >= 0) this.childNodes.splice(index, 1);
    node.parentNode = null;
    return node;
  }

  /** Phần tử con đầu tiên có thẻ `tag` (tìm sâu). */
  find(tag: string): FakeElement | null {
    return this.findAll((el) => el.localName === tag)[0] ?? null;
  }

  /** Mọi phần tử con (tìm sâu, theo thứ tự trong tài liệu) thoả `match`. */
  findAll(match: (el: FakeElement) => boolean): FakeElement[] {
    return this.childNodes.flatMap((child) => {
      if (!(child instanceof FakeElement)) return [];
      return [...(match(child) ? [child] : []), ...child.findAll(match)];
    });
  }

  /** Thuộc tính `hidden` phản chiếu attribute như trình duyệt (Preact đặt qua thuộc tính). */
  get hidden(): boolean {
    return this.hasAttribute('hidden');
  }

  set hidden(value: boolean) {
    if (value) this.setAttribute('hidden', '');
    else this.removeAttribute('hidden');
  }

  /**
   * Ghi lại phần tử vừa nhận focus (đọc bằng `focusedElement()`). `<body>` không nhận focus. Như
   * trình duyệt: phần tử nằm trong `[hidden]`, hay đang `disabled` (chính nó hoặc `fieldset` cha), không
   * nhận focus (focus giữ nguyên chỗ cũ).
   */
  focus(): void {
    if (this.inHidden || this.inDisabled) return;
    focus.current = this.localName === 'body' ? null : this;
  }

  /**
   * Ô điều khiển form (button, input, select, textarea…) mang `disabled`, hoặc nằm trong một
   * `fieldset` mang `disabled`. Như trình duyệt, phần tử khác (tiêu đề, vùng có tabindex) trong
   * fieldset tắt vẫn nhận focus.
   */
  get inDisabled(): boolean {
    if (!DISABLEABLE.has(this.localName)) return false;
    if (this.hasAttribute('disabled')) return true;
    for (let p = this.parentNode; p; p = p.parentNode) {
      if (p.localName === 'fieldset' && p.hasAttribute('disabled')) return true;
    }
    return false;
  }

  /** Chính nó hoặc một tổ tiên mang thuộc tính `hidden`. */
  get inHidden(): boolean {
    return this.hasAttribute('hidden') || (this.parentNode?.inHidden ?? false);
  }

  /** Đủ cho `document.body.classList.add/remove` (lớp lưu trong thuộc tính `class`). */
  get classList(): {
    add(name: string): void;
    remove(name: string): void;
    contains(name: string): boolean;
  } {
    const list = () => (this.getAttribute('class') ?? '').split(' ').filter(Boolean);
    const write = (names: string[]) => this.setAttribute('class', names.join(' '));
    return {
      add: (name) => write([...new Set([...list(), name])]),
      remove: (name) => write(list().filter((n) => n !== name)),
      contains: (name) => list().includes(name),
    };
  }

  /** Chỉ hỗ trợ danh sách tên thẻ, vd. `input, select, textarea`. */
  matches(selector: string): boolean {
    return selector
      .split(',')
      .map((tag) => tag.trim())
      .includes(this.localName);
  }

  closest(selector: string): FakeElement | null {
    if (this.matches(selector)) return this;
    return this.parentNode?.closest(selector) ?? null;
  }

  querySelector(selector: string): FakeElement | null {
    return this.findAll((el) => el.matches(selector))[0] ?? null;
  }

  scrollIntoView(): void {}

  /** Như trình duyệt: `click()` gửi sự kiện click (nút Tải lên gọi `input.click()` của ô chọn file). */
  click(): void {
    this.dispatchEvent(new Event('click', { cancelable: true }));
  }

  // Vùng chọn của ô chữ: đủ cho thanh công cụ Markdown (đọc vùng chọn rồi đặt lại sau khi chèn).
  selectionStart = 0;
  selectionEnd = 0;

  setSelectionRange(start: number, end: number): void {
    this.selectionStart = start;
    this.selectionEnd = end;
  }

  // `<dialog>`: đủ cho ConfirmDialog (mở bằng showModal, đóng bằng close).
  open = false;

  showModal(): void {
    this.open = true;
  }

  close(): void {
    this.open = false;
  }
}

const focus: { current: FakeElement | null } = { current: null };

/**
 * Phần tử gọi `focus()` gần nhất; `null` = không có gì giữ focus (`document.activeElement` là body).
 * `resetFocus()` trước mỗi test cần kiểm.
 */
export function focusedElement(): FakeElement | null {
  return focus.current;
}

export function resetFocus(): void {
  focus.current = null;
}

export class FakeDocument extends EventTarget {
  readonly documentElement = new FakeElement('html');
  /** Như trình duyệt: `<body>` nằm trong `<html>`; không có gì giữ focus thì activeElement là body. */
  readonly body = this.documentElement.appendChild(new FakeElement('body'));

  get activeElement(): FakeElement {
    return focus.current ?? this.body;
  }

  /** Tìm trong `documentElement`: render vào một phần tử con của nó để dùng được. */
  getElementById(id: string): FakeElement | null {
    return this.documentElement.findAll((el) => el.getAttribute('id') === id)[0] ?? null;
  }

  createElement(tag: string): FakeElement {
    return new FakeElement(tag);
  }

  createElementNS(_namespace: string | null, tag: string): FakeElement {
    return new FakeElement(tag);
  }

  createTextNode(data: unknown): FakeText {
    return new FakeText(String(data));
  }
}
