// Chặn rời trang khi còn thay đổi chưa lưu (CMP-56, CMP-70): trình duyệt hỏi lại ở `beforeunload`.
// `shouldBlock` đọc lúc sự kiện xảy ra (luôn là bản của lần render mới nhất). `disable` tắt hẳn chặn
// trước khi chính màn hình rời trang ("Tải lại bản mới nhất", xoá xong chuyển trang).
import { useEffect, useRef } from 'preact/hooks';

export function useUnloadGuard(shouldBlock: () => boolean): { disable: () => void } {
  const off = useRef(false);
  const check = useRef(shouldBlock);
  check.current = shouldBlock;

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (off.current || !check.current()) return;
      e.preventDefault();
      // Trình duyệt cũ (Safari trước 17, Chrome trước 119) chỉ hỏi khi có returnValue.
      // (Thuộc tính đã cũ trong kiểu DOM nên gán qua kiểu rộng hơn.)
      (e as unknown as { returnValue: string }).returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  return {
    disable: () => {
      off.current = true;
    },
  };
}
