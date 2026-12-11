// Chép chữ vào clipboard (AccessGate 500, AuditLog, ConflictNotice): không có Clipboard API (trang
// không an toàn, vài trình duyệt trong app) hoặc trình duyệt từ chối thì trả false, không ném lỗi.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { copyText } from '../../src/components/admin/lib/clipboard';

describe('copyText', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('chép được → true', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    await expect(copyText('req-1')).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith('req-1');
  });

  it('không có navigator.clipboard → false, không ném', async () => {
    vi.stubGlobal('navigator', {});
    await expect(copyText('req-1')).resolves.toBe(false);
  });

  it('writeText không phải hàm → false', async () => {
    vi.stubGlobal('navigator', { clipboard: {} });
    await expect(copyText('req-1')).resolves.toBe(false);
  });

  it('trình duyệt từ chối (promise reject) → false', async () => {
    vi.stubGlobal('navigator', {
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error('NotAllowedError')) },
    });
    await expect(copyText('req-1')).resolves.toBe(false);
  });
});
