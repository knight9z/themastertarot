// DOM giả của test island (tests/unit/helpers/fake-dom.ts) phải giống trình duyệt ở chỗ test dựa vào:
// `disabled` (của chính nó hay của `fieldset` cha) chỉ chặn focus của ô điều khiển form, không chặn
// phần tử khác (tiêu đề, vùng thông báo có tabindex) nằm trong fieldset.
import { beforeEach, describe, expect, it } from 'vitest';
import { FakeDocument, focusedElement, resetFocus } from './helpers/fake-dom';

function tree() {
  const doc = new FakeDocument();
  const fieldset = doc.documentElement.appendChild(doc.createElement('fieldset'));
  const input = fieldset.appendChild(doc.createElement('input'));
  const button = fieldset.appendChild(doc.createElement('button'));
  const heading = fieldset.appendChild(doc.createElement('h2'));
  heading.setAttribute('tabindex', '-1');
  return { fieldset, input, button, heading };
}

beforeEach(() => {
  resetFocus();
});

describe('fake-dom: focus trong fieldset disabled', () => {
  it('ô điều khiển form trong fieldset disabled không nhận focus', () => {
    const { fieldset, input, button } = tree();
    fieldset.setAttribute('disabled', '');
    input.focus();
    expect(focusedElement()).toBeNull();
    button.focus();
    expect(focusedElement()).toBeNull();
  });

  it('phần tử không phải ô điều khiển (tiêu đề tabindex) vẫn nhận focus', () => {
    const { fieldset, heading } = tree();
    fieldset.setAttribute('disabled', '');
    heading.focus();
    expect(focusedElement()).toBe(heading);
  });

  it('tắt fieldset: ô đang focus mất focus, tiêu đề đang focus giữ focus', () => {
    const a = tree();
    a.input.focus();
    a.fieldset.setAttribute('disabled', '');
    expect(focusedElement()).toBeNull();

    const b = tree();
    b.heading.focus();
    b.fieldset.setAttribute('disabled', '');
    expect(focusedElement()).toBe(b.heading);
  });

  it('ô tự mang disabled không nhận focus', () => {
    const { input } = tree();
    input.setAttribute('disabled', '');
    input.focus();
    expect(focusedElement()).toBeNull();
  });
});
