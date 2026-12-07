// Loại thật của file upload theo magic bytes (api-specification.md mục 6.9, VAL-16). Không bao giờ
// tin phần mở rộng hay `Content-Type` do trình duyệt gửi (system-architecture.md mục 9.1).
import type { MediaContentType, MediaKind } from '../../../shared/enums';
import type { MediaExt } from '../../../shared/media-formats';

export type DetectedFileType = {
  contentType: MediaContentType;
  kind: MediaKind;
  /** Cùng danh sách loại với kiểm tra phía trình duyệt (`MEDIA_FORMATS`). */
  ext: MediaExt;
};

/** Số byte đầu file cần đọc để nhận loại. */
export const FILE_HEAD_BYTES = 16;

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
// Brand của hộp `ftyp` được nhận là audio M4A (TD-13). HEIC, AVIF... không có trong danh sách.
const M4A_BRANDS = new Set(['M4A ', 'isom', 'mp42']);

function startsWith(head: Uint8Array, bytes: number[], offset = 0): boolean {
  return bytes.every((b, i) => head[offset + i] === b);
}

function ascii(head: Uint8Array, offset: number, length: number): string {
  if (head.length < offset + length) return '';
  return String.fromCharCode(...head.subarray(offset, offset + length));
}

// Header khung MPEG audio: 11 bit đồng bộ, phiên bản khác 01 (dự phòng), layer khác 00 (AAC ADTS
// dùng 00), chỉ số bitrate khác 1111 và chỉ số tần số mẫu khác 11.
function isMpegFrame(head: Uint8Array): boolean {
  const [b0, b1, b2] = head;
  if (b0 !== 0xff || b1 === undefined || b2 === undefined) return false;
  if ((b1 & 0xe0) !== 0xe0) return false;
  const version = (b1 >> 3) & 0b11;
  const layer = (b1 >> 1) & 0b11;
  const bitrate = b2 >> 4;
  const sampleRate = (b2 >> 2) & 0b11;
  return version !== 0b01 && layer !== 0b00 && bitrate !== 0b1111 && sampleRate !== 0b11;
}

/** Loại file theo các byte đầu (cần `FILE_HEAD_BYTES` byte); không nhận thì `null`. */
export function detectFileType(head: Uint8Array): DetectedFileType | null {
  if (startsWith(head, [0xff, 0xd8, 0xff])) {
    return { contentType: 'image/jpeg', kind: 'image', ext: 'jpg' };
  }
  if (startsWith(head, PNG_SIGNATURE)) {
    return { contentType: 'image/png', kind: 'image', ext: 'png' };
  }
  if (ascii(head, 0, 4) === 'RIFF' && ascii(head, 8, 4) === 'WEBP') {
    return { contentType: 'image/webp', kind: 'image', ext: 'webp' };
  }
  if (ascii(head, 0, 3) === 'ID3' || isMpegFrame(head)) {
    return { contentType: 'audio/mpeg', kind: 'audio', ext: 'mp3' };
  }
  if (ascii(head, 4, 4) === 'ftyp' && M4A_BRANDS.has(ascii(head, 8, 4))) {
    return { contentType: 'audio/mp4', kind: 'audio', ext: 'm4a' };
  }
  return null;
}
