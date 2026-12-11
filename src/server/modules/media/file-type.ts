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
// `isom`, `mp42` cũng là brand của video MP4: chấp nhận nhận nhầm video làm audio (TD-13, Hệ quả).
const M4A_BRANDS = new Set(['M4A ', 'isom', 'mp42']);

function startsWith(head: Uint8Array, bytes: number[], offset = 0): boolean {
  return bytes.every((b, i) => head[offset + i] === b);
}

function ascii(head: Uint8Array, offset: number, length: number): string {
  if (head.length < offset + length) return '';
  return String.fromCharCode(...head.subarray(offset, offset + length));
}

// Header khung MP3 (MPEG audio Layer III): 11 bit đồng bộ, phiên bản khác 01 (dự phòng), layer
// đúng 01 (Layer III; AAC ADTS dùng 00, Layer I và II không phải MP3, BOM UTF-16 `FF FE` có bit
// layer 11), chỉ số bitrate từ 0001 tới 1110 (0000 là "free", 1111 không hợp lệ) và chỉ số tần số
// mẫu khác 11.
const MPEG_LAYER_III = 0b01;

function isMp3Frame(head: Uint8Array): boolean {
  const [b0, b1, b2] = head;
  if (b0 !== 0xff || b1 === undefined || b2 === undefined) return false;
  if ((b1 & 0xe0) !== 0xe0) return false;
  const version = (b1 >> 3) & 0b11;
  const layer = (b1 >> 1) & 0b11;
  const bitrate = b2 >> 4;
  const sampleRate = (b2 >> 2) & 0b11;
  return (
    version !== 0b01 &&
    layer === MPEG_LAYER_III &&
    bitrate !== 0b0000 &&
    bitrate !== 0b1111 &&
    sampleRate !== 0b11
  );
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
  if (ascii(head, 0, 3) === 'ID3' || isMp3Frame(head)) {
    return { contentType: 'audio/mpeg', kind: 'audio', ext: 'mp3' };
  }
  if (ascii(head, 4, 4) === 'ftyp' && M4A_BRANDS.has(ascii(head, 8, 4))) {
    return { contentType: 'audio/mp4', kind: 'audio', ext: 'm4a' };
  }
  return null;
}
