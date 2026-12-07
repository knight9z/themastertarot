// "Ngày" của website luôn theo giờ Việt Nam (Q-A22). Việt Nam không có giờ mùa hè nên dùng độ lệch cố định +07:00.
export const VN_TIME_ZONE = 'Asia/Ho_Chi_Minh';

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** `YYYY-MM-DD` theo giờ Việt Nam. */
export function vnDateString(now: Date): string {
  return new Date(now.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
}

/** Số giây còn lại tới 00:00 giờ Việt Nam kế tiếp (đúng 00:00 thì trả 86400). */
export function secondsUntilVnMidnight(now: Date): number {
  const sinceMidnight = (now.getTime() + VN_OFFSET_MS) % DAY_MS;
  return Math.ceil((DAY_MS - sinceMidnight) / 1000);
}
