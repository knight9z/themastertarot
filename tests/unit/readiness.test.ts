// Mục còn thiếu để một bản ghi hiện được trên website (dùng chung cho API và checklist):
// Reader theo VAL-13, gói theo `packages_active_complete` (D-11).
import { describe, expect, it } from 'vitest';
import {
  PACKAGE_MISSING_FIELD_ERRORS,
  packageMissingFields,
  READER_MISSING_FIELD_ERRORS,
  readerMissingFields,
  type PackageMissingField,
  type ReaderMissingField,
} from '../../src/shared/readiness';

const complete = {
  shortBio: { vi: 'Mô tả ngắn' },
  fullBio: { vi: 'Giới thiệu **chi tiết**' },
  specialties: { vi: ['Công việc'] },
  thumbnailId: 'thumb',
  introAudioId: 'audio',
  toolIds: ['tarot'],
  deckPhotoCount: 1,
};

describe('readerMissingFields', () => {
  it('hồ sơ đủ → []', () => {
    expect(readerMissingFields(complete)).toEqual([]);
  });

  it('hồ sơ trống → đủ 7 mục theo thứ tự của danh sách kiểm tra', () => {
    expect(
      readerMissingFields({
        shortBio: null,
        fullBio: null,
        specialties: null,
        thumbnailId: null,
        introAudioId: null,
        toolIds: [],
        deckPhotoCount: 0,
      }),
    ).toEqual([
      'short_bio',
      'full_bio',
      'specialties',
      'thumbnail_id',
      'intro_audio_id',
      'tool_ids',
      'deck_photo_ids',
    ]);
  });

  it('chữ chỉ có khoảng trắng, thiếu `vi`, sở trường rỗng hoặc chỉ có dòng trống → thiếu', () => {
    expect(
      readerMissingFields({
        ...complete,
        shortBio: { vi: '   ' },
        fullBio: { en: 'Only English' },
        specialties: { vi: ['', '  '] },
      }),
    ).toEqual(['short_bio', 'full_bio', 'specialties']);
    expect(readerMissingFields({ ...complete, specialties: { vi: [] } })).toEqual(['specialties']);
    expect(readerMissingFields({ ...complete, shortBio: 'chuỗi thô' })).toEqual(['short_bio']);
  });

  it('ảnh bộ bài chỉ đến từ công cụ vẫn đủ (deckPhotoCount tính cả ảnh công cụ)', () => {
    expect(readerMissingFields({ ...complete, deckPhotoCount: 3 })).toEqual([]);
    expect(readerMissingFields({ ...complete, deckPhotoCount: 0 })).toEqual(['deck_photo_ids']);
  });
});

describe('READER_MISSING_FIELD_ERRORS', () => {
  it('ánh xạ path/code của lỗi API cho từng mục thiếu', () => {
    const expected: Record<ReaderMissingField, { path: string; code: string }> = {
      short_bio: { path: 'short_bio.vi', code: 'required' },
      full_bio: { path: 'full_bio.vi', code: 'required' },
      specialties: { path: 'specialties.vi', code: 'min_items' },
      thumbnail_id: { path: 'thumbnail_id', code: 'required' },
      intro_audio_id: { path: 'intro_audio_id', code: 'required' },
      tool_ids: { path: 'tool_ids', code: 'min_items' },
      deck_photo_ids: { path: 'deck_photo_ids', code: 'min_items' },
    };
    expect(READER_MISSING_FIELD_ERRORS).toEqual(expected);
  });
});

describe('packageMissingFields', () => {
  const full = {
    summary: { vi: '1–3 câu hỏi đơn giản và ngắn' },
    description: { vi: 'Giới thiệu **gói**' },
    deliverables: ['audio'],
  };

  it('gói đủ → []', () => {
    expect(packageMissingFields(full)).toEqual([]);
  });

  it('gói trống → đủ 3 mục theo thứ tự của danh sách kiểm tra', () => {
    expect(packageMissingFields({ summary: null, description: null, deliverables: [] })).toEqual([
      'summary',
      'description',
      'deliverables',
    ]);
  });

  it('chữ chỉ có khoảng trắng hoặc thiếu `vi` → thiếu', () => {
    expect(
      packageMissingFields({ ...full, summary: { vi: '  ' }, description: { en: 'Only English' } }),
    ).toEqual(['summary', 'description']);
  });
});

describe('PACKAGE_MISSING_FIELD_ERRORS', () => {
  it('ánh xạ path/code của lỗi API cho từng mục thiếu', () => {
    const expected: Record<PackageMissingField, { path: string; code: string }> = {
      summary: { path: 'summary.vi', code: 'required' },
      description: { path: 'description.vi', code: 'required' },
      deliverables: { path: 'deliverables', code: 'min_items' },
    };
    expect(PACKAGE_MISSING_FIELD_ERRORS).toEqual(expected);
  });
});
