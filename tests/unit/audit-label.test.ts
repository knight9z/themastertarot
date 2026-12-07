import { describe, expect, it } from 'vitest';
import { auditEntityLabel } from '../../src/shared/audit-label';

describe('auditEntityLabel', () => {
  it('lấy display_name của Reader', () => {
    expect(auditEntityLabel('reader', null, { display_name: 'Mèo' })).toBe('Mèo');
  });

  it('lấy name.vi từ before khi after rỗng', () => {
    expect(auditEntityLabel('topic', { name: { vi: 'Gia đình' } }, null)).toBe('Gia đình');
  });

  it('ưu tiên after hơn before', () => {
    expect(auditEntityLabel('package', { name: { vi: 'Cũ' } }, { name: { vi: 'Mới' } })).toBe(
      'Mới',
    );
  });

  it('cắt thông điệp dài', () => {
    const label = auditEntityLabel('blessing', null, { text: { vi: 'a'.repeat(300) } });
    expect(label.length).toBeLessThan(100);
    expect(label.endsWith('…')).toBe(true);
  });

  it('site_settings dùng nhãn i18n', () => {
    expect(auditEntityLabel('site_settings', null, { booking_form_url: 'x' })).toBe(
      'Cài đặt chung',
    );
  });

  it('không có tên thì trả chuỗi rỗng', () => {
    expect(auditEntityLabel('media', null, null)).toBe('');
  });
});
