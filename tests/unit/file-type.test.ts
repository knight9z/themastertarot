// Nhận loại file theo magic bytes (api-specification.md mục 6.9, system-architecture.md mục 9.1).
import { describe, expect, it } from 'vitest';
import { detectFileType } from '../../src/server/modules/media/file-type';

const ascii = (s: string): number[] => [...s].map((c) => c.charCodeAt(0));
const head = (...parts: (number[] | string)[]): Uint8Array =>
  Uint8Array.from(parts.flatMap((p) => (typeof p === 'string' ? ascii(p) : p)));
// Hộp `ftyp` của ISO BMFF: 4 byte độ dài, "ftyp", brand chính, phiên bản.
const ftyp = (brand: string) => head([0, 0, 0, 0x20], 'ftyp', brand, [0, 0, 0, 0]);

describe('detectFileType', () => {
  it.each([
    ['JPEG', head([0xff, 0xd8, 0xff, 0xe0, 0, 0x10], 'JFIF'), 'image/jpeg', 'image', 'jpg'],
    [
      'PNG',
      head([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d]),
      'image/png',
      'image',
      'png',
    ],
    ['WebP', head('RIFF', [0x24, 0, 0, 0], 'WEBPVP8 '), 'image/webp', 'image', 'webp'],
    ['MP3 có thẻ ID3', head('ID3', [4, 0, 0, 0, 0, 0, 0x21]), 'audio/mpeg', 'audio', 'mp3'],
    [
      'MP3 frame sync FF FB',
      head([0xff, 0xfb, 0x90, 0x64, 0, 0, 0, 0]),
      'audio/mpeg',
      'audio',
      'mp3',
    ],
    // MPEG-2 và MPEG-2.5 Layer III (giọng nói thu ở tần số mẫu thấp).
    ['MP3 MPEG-2 FF F3', head([0xff, 0xf3, 0x64, 0xc4, 0, 0, 0, 0]), 'audio/mpeg', 'audio', 'mp3'],
    [
      'MP3 MPEG-2.5 FF E3',
      head([0xff, 0xe3, 0x18, 0xc4, 0, 0, 0, 0]),
      'audio/mpeg',
      'audio',
      'mp3',
    ],
    ['M4A brand "M4A "', ftyp('M4A '), 'audio/mp4', 'audio', 'm4a'],
    ['M4A brand isom', ftyp('isom'), 'audio/mp4', 'audio', 'm4a'],
    ['M4A brand mp42', ftyp('mp42'), 'audio/mp4', 'audio', 'm4a'],
  ])('%s → đúng loại', (_name, bytes, contentType, kind, ext) => {
    expect(detectFileType(bytes)).toEqual({ contentType, kind, ext });
  });

  it.each([
    ['SVG', head('<svg xmlns="http://www.w3.org/2000/svg">')],
    ['SVG có khai báo XML', head('<?xml version="1.0"?><svg>')],
    ['HEIC', ftyp('heic')],
    ['GIF', head('GIF89a', [1, 0, 1, 0])],
    ['PDF', head('%PDF-1.7\n%')],
    ['0 byte', new Uint8Array()],
    ['JPEG cụt (2 byte)', head([0xff, 0xd8])],
    ['RIFF không phải WebP (WAV)', head('RIFF', [0x24, 0, 0, 0], 'WAVEfmt ')],
    ['AAC ADTS (frame sync nhưng layer 00)', head([0xff, 0xf1, 0x50, 0x80, 0, 0, 0, 0])],
    ['MPEG Layer I (FF FF)', head([0xff, 0xff, 0x90, 0x64, 0, 0, 0, 0])],
    ['MPEG Layer II (FF FD)', head([0xff, 0xfd, 0x90, 0x64, 0, 0, 0, 0])],
    // Văn bản UTF-16 LE bắt đầu bằng BOM FF FE (bit layer 11 = Layer I).
    ['BOM UTF-16 LE (FF FE)', head([0xff, 0xfe, 0x3c, 0x00, 0x73, 0x00, 0x76, 0x00])],
    ['Layer III, bitrate "free" (0000)', head([0xff, 0xfb, 0x00, 0x64, 0, 0, 0, 0])],
    ['Layer III, bitrate 1111', head([0xff, 0xfb, 0xf0, 0x64, 0, 0, 0, 0])],
    ['ftyp ở sai vị trí', head('ftypM4A ', [0, 0, 0, 0])],
  ])('%s → null', (_name, bytes) => {
    expect(detectFileType(bytes)).toBeNull();
  });
});
