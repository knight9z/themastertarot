// DOM tối giản để render island Preact trong project `unit` (Node, không có jsdom/happy-dom).
// Chỉ có đúng những API mà phần diff của Preact dùng: tạo node, chèn/gỡ con, thuộc tính, chữ, sự kiện.
// Không mô phỏng CSS hay layout; test kiểm cấu trúc, thuộc tính và danh tính node.

const XHTML = 'http://www.w3.org/1999/xhtml';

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

  constructor(readonly localName: string) {
    super(1);
  }

  get attributes(): { name: string; value: string }[] {
    return [...this.attrs].map(([name, value]) => ({ name, value }));
  }

  setAttribute(name: string, value: unknown): void {
    this.attrs.set(name, String(value));
  }

  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }

  hasAttribute(name: string): boolean {
    return this.attrs.has(name);
  }

  removeAttribute(name: string): void {
    this.attrs.delete(name);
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

  /** Ghi lại phần tử vừa nhận focus (đọc bằng `focusedElement()`). */
  focus(): void {
    focus.current = this;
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

/** Phần tử gọi `focus()` gần nhất; `resetFocus()` trước mỗi test cần kiểm. */
export function focusedElement(): FakeElement | null {
  return focus.current;
}

export function resetFocus(): void {
  focus.current = null;
}

export class FakeDocument extends EventTarget {
  readonly documentElement = new FakeElement('html');

  get activeElement(): FakeElement | null {
    return focus.current;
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
