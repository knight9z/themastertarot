import { describe, expect, it } from 'vitest';
import { detailsToOpen } from '../../src/scripts/details-anchor';

const GUIDE_IDS = ['tarot', 'ban-do-sao', 'kinh-dich'];
// Phần tử con nằm trong <details id="tarot">; thẻ Reader không nằm trong <details> nào.
const containers: Record<string, string | null> = {
  'tarot-option-2': 'tarot',
  'reader-meo': null,
};
const containerOf = (id: string) => containers[id] ?? null;

describe('detailsToOpen (D-18)', () => {
  it('hash trùng id của <details> → mở chính nó', () => {
    expect(detailsToOpen('#kinh-dich', GUIDE_IDS, containerOf)).toBe('kinh-dich');
  });

  it('hash là phần tử con nằm trong <details> → mở <details> chứa nó', () => {
    expect(detailsToOpen('#tarot-option-2', GUIDE_IDS, containerOf)).toBe('tarot');
  });

  it('#reader-<id> không nằm trong <details> nào → null (chỉ cuộn)', () => {
    expect(detailsToOpen('#reader-meo', GUIDE_IDS, containerOf)).toBeNull();
  });

  it('hash rỗng, hash lạ → null', () => {
    expect(detailsToOpen('', GUIDE_IDS, containerOf)).toBeNull();
    expect(detailsToOpen('#', GUIDE_IDS, containerOf)).toBeNull();
    expect(detailsToOpen('#khong-co', GUIDE_IDS, containerOf)).toBeNull();
  });

  it('hash mã hoá phần trăm được giải mã; hash hỏng không ném lỗi', () => {
    expect(detailsToOpen('#ban%2Ddo%2Dsao', GUIDE_IDS, containerOf)).toBe('ban-do-sao');
    expect(detailsToOpen('#%E0%A4%A', GUIDE_IDS, containerOf)).toBeNull();
  });
});
