// VAL-13: mục còn thiếu để một Reader hiện được trên website (dùng chung cho API và checklist).
import { describe, expect, it } from 'vitest';
import {
  READER_MISSING_FIELD_ERRORS,
  readerMissingFields,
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
