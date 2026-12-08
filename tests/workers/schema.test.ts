// Ràng buộc của schema D1 (database-design.md mục 5): mỗi CHECK, khoá ngoại, khoá chính,
// UNIQUE và giá trị mặc định có ít nhất một ca. Chạy SQL thô trên D1 đã áp migration.
import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDb } from '../../src/server/db/client';
import { packages, readers } from '../../src/server/db/schema';
import { ENTITY_TYPES } from '../../src/shared/enums';

type Row = Record<string, string | number | null>;

const db = env.DB;
const loc = (vi: string) => JSON.stringify({ vi });
const ISO_MS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const FK_FAILED = /FOREIGN KEY constraint failed/;
/** Lỗi UNIQUE (hoặc khoá chính) nêu đúng các cột `bảng.cột`, không thêm cột nào. */
const uniqueFailed = (...cols: string[]) =>
  new RegExp(`UNIQUE constraint failed: ${cols.join(', ').replace(/\./g, '\\.')}(?![\\w.,])`);
const checkFailed = (name: string) => new RegExp(`CHECK constraint failed: ${name}\\b`);

// Xoá từ bảng con tới bảng cha để không vướng khoá ngoại.
const TABLES = [
  'audit_log',
  'admin_users',
  'offerings',
  'reader_deck_photos',
  'reader_tools',
  'readers',
  'tool_photos',
  'tools',
  'draw_guide_infographics',
  'draw_guides',
  'packages',
  'categories',
  'topics',
  'blessings',
  'site_content',
  'site_settings',
  'media',
  'lineages',
];

// Một dòng hợp lệ tối thiểu của mỗi bảng; ca lỗi ghi đè đúng một cột.
const BASE: Record<string, Row> = {
  lineages: { id: 'chinese', name: loc('Trung Hoa'), figure: loc('Trương Quả Lão') },
  tools: { id: 'buddha', name: loc('Buddha Tarot'), type: 'tarot_deck' },
  readers: { id: 'meo', display_name: 'Mèo', lineage_id: 'greek' },
  categories: { id: 'chuyen-sau', name: loc('Chuyên sâu') },
  packages: { id: 'tarot-basic', category_id: 'tarot', name: loc('Tarot basic'), method: 'tarot' },
  topics: { id: 'cong-viec', name: loc('Công việc') },
  draw_guides: { method: 'astrology', title: loc('Bản đồ sao') },
  blessings: { text: loc('Hôm nay bình an.') },
  site_content: { key: 'tagline', value: loc('Lắng nghe chính mình') },
  site_settings: { booking_form_url: 'https://forms.gle/abc' },
  media: {
    id: 'img-2',
    r2_key: 'images/img-2.webp',
    kind: 'image',
    content_type: 'image/webp',
    size_bytes: 1000,
    uploaded_by: 'meo@example.vn',
  },
  admin_users: { email: 'owner@example.vn', display_name: 'Chủ dự án', role: 'owner' },
  audit_log: {
    actor_email: 'owner@example.vn',
    action: 'create',
    entity_type: 'reader',
    entity_id: 'meo',
  },
};

const ACTIVE_READER: Row = {
  ...BASE.readers,
  short_bio: loc('Mô tả ngắn'),
  full_bio: loc('Mô tả dài'),
  specialties: JSON.stringify({ vi: ['Công việc'] }),
  thumbnail_id: 'img-1',
  intro_audio_id: 'aud-1',
  is_active: 1,
};

const ACTIVE_PACKAGE: Row = {
  ...BASE.packages,
  summary: loc('Tóm tắt'),
  description: loc('Mô tả'),
  deliverables: '["audio"]',
  is_active: 1,
};

function insert(table: string, row: Row) {
  const cols = Object.keys(row);
  const sql = `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`;
  return db
    .prepare(sql)
    .bind(...cols.map((c) => row[c]))
    .run();
}

const insertBase = (table: string, override: Row = {}) =>
  insert(table, { ...BASE[table], ...override });

const run = (sql: string, ...params: (string | number)[]) =>
  db
    .prepare(sql)
    .bind(...params)
    .run();

const first = <T>(sql: string, ...params: (string | number)[]) =>
  db
    .prepare(sql)
    .bind(...params)
    .first<T>();

const count = (table: string) => first(`SELECT count(*) AS n FROM ${table}`);

beforeEach(async () => {
  await db.batch(TABLES.map((t) => db.prepare(`DELETE FROM ${t}`)));
  // Bản ghi cha dùng chung cho các ca.
  await insert('lineages', { id: 'greek', name: loc('Hy Lạp'), figure: loc('Athena') });
  await insert('tools', { id: 'rider', name: loc('Rider'), type: 'tarot_deck' });
  await insert('media', { ...BASE.media, id: 'img-1', r2_key: 'images/img-1.webp' });
  await insert('media', {
    ...BASE.media,
    id: 'aud-1',
    r2_key: 'audio/aud-1.mp3',
    kind: 'audio',
    content_type: 'audio/mpeg',
  });
  await insert('categories', { id: 'tarot', name: loc('Tarot') });
  await insert('draw_guides', { method: 'tarot', title: loc('Tarot') });
});

/** Ca lỗi: [tên ca, cột ghi đè lên dòng BASE, tên CHECK bị vi phạm hoặc regex lỗi]. */
type Case = [string, Row, string | RegExp];

function rejects(table: string, cases: Case[]) {
  it.each(cases)('%s', async (_, override, error) => {
    const expected = typeof error === 'string' ? checkFailed(error) : error;
    await expect(insertBase(table, override)).rejects.toThrow(expected);
  });
}

describe('slug và LocText dùng lại (mục 2.1, 2.2)', () => {
  it('slug sai dạng bị từ chối, slug đúng được nhận', async () => {
    for (const id of ['Meo', 'a', 'meo_2', 'mèo', 'meo 2', 'x'.repeat(65)]) {
      await expect(insertBase('lineages', { id })).rejects.toThrow(checkFailed('lineages_id_slug'));
    }
    await expect(insertBase('lineages', { id: 'meo-2' })).resolves.toBeDefined();
    await expect(insertBase('lineages', { id: 'x'.repeat(64) })).resolves.toBeDefined();
  });

  it('LocText thiếu vi, vi rỗng, vi không phải chuỗi hay JSON hỏng bị từ chối', async () => {
    for (const shortBio of ['{"en":"x"}', '{"vi":"   "}', '{"vi":5}', 'không phải JSON']) {
      await expect(insertBase('readers', { short_bio: shortBio })).rejects.toThrow(
        checkFailed('readers_short_bio_loc'),
      );
    }
    await expect(
      insertBase('readers', { short_bio: '{"vi":"Xin chào","en":"Hello"}' }),
    ).resolves.toBeDefined();
  });

  it('LocList phải có vi là mảng', async () => {
    for (const specialties of ['{"en":["x"]}', '{"vi":"x"}']) {
      await expect(insertBase('readers', { specialties })).rejects.toThrow(
        checkFailed('readers_specialties_loc'),
      );
    }
    await expect(insertBase('readers', { specialties: '{"vi":[]}' })).resolves.toBeDefined();
  });
});

describe('lineages (5.1)', () => {
  rejects('lineages', [
    ['name không phải LocText', { name: '{}' }, 'lineages_name_loc'],
    ['figure không phải LocText', { figure: '{}' }, 'lineages_figure_loc'],
  ]);

  it('không xoá được dòng chảy còn Reader dùng', async () => {
    await insertBase('readers');
    await expect(run(`DELETE FROM lineages WHERE id = 'greek'`)).rejects.toThrow(FK_FAILED);
  });
});

describe('tools (5.2) và tool_photos (5.3)', () => {
  rejects('tools', [
    ['id sai slug', { id: 'Buddha' }, 'tools_id_slug'],
    ['name không phải LocText', { name: '"x"' }, 'tools_name_loc'],
    ['type ngoài danh sách', { type: 'deck' }, 'tools_type'],
  ]);

  it('xoá công cụ thì ảnh công cụ bị xoá theo', async () => {
    await insert('tool_photos', { tool_id: 'rider', media_id: 'img-1' });
    await run(`DELETE FROM tools WHERE id = 'rider'`);
    expect(await count('tool_photos')).toEqual({ n: 0 });
  });

  it('không xoá được media đang là ảnh công cụ', async () => {
    await insert('tool_photos', { tool_id: 'rider', media_id: 'img-1' });
    await expect(run(`DELETE FROM media WHERE id = 'img-1'`)).rejects.toThrow(FK_FAILED);
  });

  it('cặp công cụ – ảnh không trùng; tool_id phải tồn tại', async () => {
    await insert('tool_photos', { tool_id: 'rider', media_id: 'img-1' });
    await expect(insert('tool_photos', { tool_id: 'rider', media_id: 'img-1' })).rejects.toThrow(
      uniqueFailed('tool_photos.tool_id', 'tool_photos.media_id'),
    );
    await expect(insert('tool_photos', { tool_id: 'nope', media_id: 'img-1' })).rejects.toThrow(
      FK_FAILED,
    );
    await expect(insert('tool_photos', { tool_id: 'rider', media_id: 'nope' })).rejects.toThrow(
      FK_FAILED,
    );
  });
});

describe('readers (5.4)', () => {
  rejects('readers', [
    ['id sai slug', { id: 'Meo' }, 'readers_id_slug'],
    ['display_name rỗng', { display_name: '' }, 'readers_display_name_length'],
    ['display_name chỉ có khoảng trắng', { display_name: '   ' }, 'readers_display_name_length'],
    ['display_name 81 ký tự', { display_name: 'x'.repeat(81) }, 'readers_display_name_length'],
    ['full_bio không phải LocText', { full_bio: '{"en":"x"}' }, 'readers_full_bio_loc'],
    [
      'suited_audience không phải LocList',
      { suited_audience: '{}' },
      'readers_suited_audience_loc',
    ],
    ['is_active = 2', { is_active: 2 }, 'readers_is_active_bool'],
    ['lineage_id không tồn tại', { lineage_id: 'nope' }, FK_FAILED],
    ['thumbnail_id không tồn tại', { thumbnail_id: 'nope' }, FK_FAILED],
    ['intro_audio_id không tồn tại', { intro_audio_id: 'nope' }, FK_FAILED],
    ['connection_audio_id không tồn tại', { connection_audio_id: 'nope' }, FK_FAILED],
  ]);

  it('display_name 80 ký tự được nhận', async () => {
    await expect(insertBase('readers', { display_name: 'x'.repeat(80) })).resolves.toBeDefined();
  });

  it('hồ sơ trống (is_active = 0, nội dung NULL) được nhận', async () => {
    await expect(insertBase('readers')).resolves.toBeDefined();
  });

  it('Reader bật hiển thị đủ trường được nhận', async () => {
    await expect(insert('readers', ACTIVE_READER)).resolves.toBeDefined();
  });

  it.each(['short_bio', 'full_bio', 'specialties', 'thumbnail_id', 'intro_audio_id'])(
    'Reader bật hiển thị khi thiếu %s bị từ chối',
    async (col) => {
      await expect(insert('readers', { ...ACTIVE_READER, [col]: null })).rejects.toThrow(
        checkFailed('readers_active_complete'),
      );
    },
  );

  it.each([
    ['thumbnail_id', 'img-1'],
    ['intro_audio_id', 'aud-1'],
    ['connection_audio_id', 'aud-1'],
  ])('không xoá được media đang là %s của Reader', async (col, mediaId) => {
    await insertBase('readers', { [col]: mediaId });
    await expect(run(`DELETE FROM media WHERE id = ?`, mediaId)).rejects.toThrow(FK_FAILED);
  });

  it('intro_audio_id và connection_audio_id trỏ cùng một media được nhận (Q-A14)', async () => {
    await expect(
      insertBase('readers', { intro_audio_id: 'aud-1', connection_audio_id: 'aud-1' }),
    ).resolves.toBeDefined();
  });

  it('xoá Reader thì reader_tools, reader_deck_photos, offerings bị xoá theo; admin_users.reader_id về NULL', async () => {
    await insertBase('readers');
    await insertBase('packages');
    await insert('reader_tools', { reader_id: 'meo', tool_id: 'rider' });
    await insert('reader_deck_photos', { reader_id: 'meo', media_id: 'img-1' });
    await insert('offerings', { reader_id: 'meo', package_id: 'tarot-basic' });
    await insertBase('admin_users', { role: 'reader', reader_id: 'meo' });

    await run(`DELETE FROM readers WHERE id = 'meo'`);

    for (const t of ['reader_tools', 'reader_deck_photos', 'offerings']) {
      expect(await count(t)).toEqual({ n: 0 });
    }
    expect(await first(`SELECT reader_id FROM admin_users`)).toEqual({ reader_id: null });
  });
});

describe('reader_tools (5.5) và reader_deck_photos (5.6)', () => {
  beforeEach(async () => {
    await insertBase('readers');
  });

  it('không xoá được công cụ còn Reader dùng', async () => {
    await insert('reader_tools', { reader_id: 'meo', tool_id: 'rider' });
    await expect(run(`DELETE FROM tools WHERE id = 'rider'`)).rejects.toThrow(FK_FAILED);
  });

  it('cặp Reader – công cụ không trùng; khoá ngoại phải tồn tại', async () => {
    await insert('reader_tools', { reader_id: 'meo', tool_id: 'rider' });
    await expect(insert('reader_tools', { reader_id: 'meo', tool_id: 'rider' })).rejects.toThrow(
      uniqueFailed('reader_tools.reader_id', 'reader_tools.tool_id'),
    );
    await expect(insert('reader_tools', { reader_id: 'meo', tool_id: 'nope' })).rejects.toThrow(
      FK_FAILED,
    );
    await expect(insert('reader_tools', { reader_id: 'nope', tool_id: 'rider' })).rejects.toThrow(
      FK_FAILED,
    );
  });

  it('không xoá được media đang là ảnh bộ bài của Reader', async () => {
    await insert('reader_deck_photos', { reader_id: 'meo', media_id: 'img-1' });
    await expect(run(`DELETE FROM media WHERE id = 'img-1'`)).rejects.toThrow(FK_FAILED);
  });

  it('cặp Reader – ảnh bộ bài không trùng; media_id phải tồn tại', async () => {
    await insert('reader_deck_photos', { reader_id: 'meo', media_id: 'img-1' });
    await expect(
      insert('reader_deck_photos', { reader_id: 'meo', media_id: 'img-1' }),
    ).rejects.toThrow(uniqueFailed('reader_deck_photos.reader_id', 'reader_deck_photos.media_id'));
    await expect(
      insert('reader_deck_photos', { reader_id: 'meo', media_id: 'nope' }),
    ).rejects.toThrow(FK_FAILED);
  });
});

describe('categories (5.7)', () => {
  rejects('categories', [
    ['id sai slug', { id: 'A' }, 'categories_id_slug'],
    ['name có vi rỗng', { name: '{"vi":""}' }, 'categories_name_loc'],
  ]);

  it('không xoá được nhóm còn gói', async () => {
    await insertBase('packages');
    await expect(run(`DELETE FROM categories WHERE id = 'tarot'`)).rejects.toThrow(FK_FAILED);
  });
});

describe('packages (5.8)', () => {
  rejects('packages', [
    ['id sai slug', { id: 'Tarot Basic' }, 'packages_id_slug'],
    ['name không phải LocText', { name: '{}' }, 'packages_name_loc'],
    ['summary không phải LocText', { summary: '{}' }, 'packages_summary_loc'],
    ['description không phải LocText', { description: '{}' }, 'packages_description_loc'],
    ['method i_ching (Q-C11)', { method: 'i_ching' }, 'packages_method'],
    ['giá 0 (VAL-14)', { price_vnd: 0 }, 'packages_price_vnd_positive'],
    ['max_questions 0 (VAL-22)', { max_questions: 0 }, 'packages_max_questions_positive'],
    ['deliverables là object', { deliverables: '{}' }, 'packages_deliverables_array'],
    ['deliverables không phải JSON', { deliverables: 'audio' }, 'packages_deliverables_array'],
    [
      'follow_up_scope không phải LocText',
      { follow_up_scope: '{}' },
      'packages_follow_up_scope_loc',
    ],
    ['is_active = 2', { is_active: 2 }, 'packages_is_active_bool'],
    [
      'min > max ngày trả kết quả (VAL-21)',
      { turnaround_days_min: 5, turnaround_days_max: 3 },
      'packages_turnaround',
    ],
    ['min ngày trả kết quả = 0', { turnaround_days_min: 0 }, 'packages_turnaround'],
    ['category_id không tồn tại', { category_id: 'nope' }, FK_FAILED],
  ]);

  it('giá NULL ("Liên hệ") và giá dương được nhận', async () => {
    await expect(insertBase('packages', { price_vnd: null })).resolves.toBeDefined();
    await expect(
      insertBase('packages', { id: 'tarot-sau', price_vnd: 99000, max_questions: 3 }),
    ).resolves.toBeDefined();
  });

  it('gói bật hiển thị đủ trường được nhận', async () => {
    await expect(insert('packages', ACTIVE_PACKAGE)).resolves.toBeDefined();
  });

  it.each([
    ['summary', { summary: null }],
    ['description', { description: null }],
    ['deliverables (mảng rỗng)', { deliverables: '[]' }],
  ])('gói bật hiển thị khi thiếu %s bị từ chối', async (_, override) => {
    await expect(insert('packages', { ...ACTIVE_PACKAGE, ...override })).rejects.toThrow(
      checkFailed('packages_active_complete'),
    );
  });
});

describe('offerings (5.9)', () => {
  beforeEach(async () => {
    await insertBase('readers');
    await insertBase('packages');
  });

  it('mỗi cặp Reader – gói chỉ một bản ghi (VAL-20)', async () => {
    await insert('offerings', { reader_id: 'meo', package_id: 'tarot-basic' });
    await expect(
      insert('offerings', { reader_id: 'meo', package_id: 'tarot-basic' }),
    ).rejects.toThrow(uniqueFailed('offerings.reader_id', 'offerings.package_id'));
  });

  it('is_active phải là 0/1; khoá ngoại phải tồn tại', async () => {
    await expect(
      insert('offerings', { reader_id: 'meo', package_id: 'tarot-basic', is_active: 2 }),
    ).rejects.toThrow(checkFailed('offerings_is_active_bool'));
    await expect(insert('offerings', { reader_id: 'meo', package_id: 'nope' })).rejects.toThrow(
      FK_FAILED,
    );
  });

  it('xoá gói thì offerings của gói bị xoá theo', async () => {
    await insert('offerings', { reader_id: 'meo', package_id: 'tarot-basic' });
    await run(`DELETE FROM packages WHERE id = 'tarot-basic'`);
    expect(await count('offerings')).toEqual({ n: 0 });
  });
});

describe('topics (5.10)', () => {
  rejects('topics', [
    ['id sai slug', { id: 'Cong viec' }, 'topics_id_slug'],
    ['name thiếu vi', { name: '{"en":"Work"}' }, 'topics_name_loc'],
  ]);
});

describe('draw_guides (5.11) và draw_guide_infographics (5.12)', () => {
  rejects('draw_guides', [
    ['method ngoài danh sách', { method: 'kinh-dich' }, 'draw_guides_method'],
    ['title không phải LocText', { title: '{}' }, 'draw_guides_title_loc'],
    [
      'option_reader_draws không phải LocText',
      { option_reader_draws: '{}' },
      'draw_guides_option_reader_draws_loc',
    ],
    [
      'option_self_draw không phải LocText',
      { option_self_draw: '{}' },
      'draw_guides_option_self_draw_loc',
    ],
    ['body không phải LocText', { body: '{}' }, 'draw_guides_body_loc'],
  ]);

  it('nội dung NULL và author tự do được nhận', async () => {
    await expect(insertBase('draw_guides', { author: 'UP' })).resolves.toBeDefined();
  });

  it('không xoá được media đang là infographic; xoá hướng dẫn thì infographic bị xoá theo', async () => {
    await insert('draw_guide_infographics', { method: 'tarot', media_id: 'img-1' });
    await expect(run(`DELETE FROM media WHERE id = 'img-1'`)).rejects.toThrow(FK_FAILED);
    await run(`DELETE FROM draw_guides WHERE method = 'tarot'`);
    expect(await count('draw_guide_infographics')).toEqual({ n: 0 });
  });

  it('cặp hướng dẫn – ảnh không trùng; method và media_id phải tồn tại', async () => {
    await insert('draw_guide_infographics', { method: 'tarot', media_id: 'img-1' });
    await expect(
      insert('draw_guide_infographics', { method: 'tarot', media_id: 'img-1' }),
    ).rejects.toThrow(
      uniqueFailed('draw_guide_infographics.method', 'draw_guide_infographics.media_id'),
    );
    await expect(
      insert('draw_guide_infographics', { method: 'i_ching', media_id: 'img-1' }),
    ).rejects.toThrow(FK_FAILED);
    await expect(
      insert('draw_guide_infographics', { method: 'tarot', media_id: 'nope' }),
    ).rejects.toThrow(FK_FAILED);
  });
});

describe('blessings (5.13)', () => {
  rejects('blessings', [
    ['text có vi rỗng', { text: '{"vi":""}' }, 'blessings_text_loc'],
    ['is_active = 2', { is_active: 2 }, 'blessings_is_active_bool'],
  ]);

  it('AUTOINCREMENT không dùng lại id đã xoá', async () => {
    await insertBase('blessings');
    const { id } = (await first<{ id: number }>(`SELECT max(id) AS id FROM blessings`))!;
    await run(`DELETE FROM blessings WHERE id = ?`, id);
    await insertBase('blessings');
    expect(await first(`SELECT id FROM blessings`)).toEqual({ id: id + 1 });
  });
});

describe('site_content (5.14)', () => {
  rejects('site_content', [
    ['key ngoài danh sách', { key: 'footer' }, 'site_content_key'],
    ['value không phải LocText', { value: '{}' }, 'site_content_value_loc'],
  ]);

  it('value NULL được nhận', async () => {
    await expect(insertBase('site_content', { value: null })).resolves.toBeDefined();
  });
});

describe('media (5.15)', () => {
  rejects('media', [
    // kind sai thì cả media_kind lẫn media_kind_type cùng vi phạm.
    ['kind ngoài danh sách', { kind: 'video' }, 'media_kind(_type)?'],
    ['content_type ngoài danh sách', { content_type: 'image/gif' }, 'media_content_type'],
    ['image kèm audio/mpeg', { content_type: 'audio/mpeg' }, 'media_kind_type'],
    ['audio kèm image/png', { kind: 'audio', content_type: 'image/png' }, 'media_kind_type'],
    ['size_bytes = 0', { size_bytes: 0 }, 'media_size_bytes_positive'],
    ['width = 0', { width: 0 }, 'media_width_positive'],
    ['height = 0', { height: 0 }, 'media_height_positive'],
    [
      'original_filename 256 ký tự',
      { original_filename: 'x'.repeat(256) },
      'media_original_filename_length',
    ],
    ['r2_key trùng', { r2_key: 'images/img-1.webp' }, uniqueFailed('media.r2_key')],
    ['id trùng', { id: 'img-1' }, uniqueFailed('media.id')],
  ]);

  it('audio/mp4 được nhận; ảnh có kích thước và tên file 255 ký tự được nhận', async () => {
    await expect(
      insertBase('media', { kind: 'audio', content_type: 'audio/mp4', r2_key: 'audio/x.m4a' }),
    ).resolves.toBeDefined();
    await expect(
      insertBase('media', {
        id: 'img-3',
        r2_key: 'images/img-3.png',
        content_type: 'image/png',
        width: 800,
        height: 600,
        original_filename: 'x'.repeat(255),
      }),
    ).resolves.toBeDefined();
  });
});

describe('admin_users (5.16)', () => {
  rejects('admin_users', [
    ['email sai dạng', { email: 'owner.example.vn' }, 'admin_users_email_format'],
    ['display_name rỗng', { display_name: ' ' }, 'admin_users_display_name_length'],
    ['display_name 81 ký tự', { display_name: 'x'.repeat(81) }, 'admin_users_display_name_length'],
    ['role ngoài danh sách', { role: 'admin' }, 'admin_users_role'],
    ['is_active = 2', { is_active: 2 }, 'admin_users_is_active_bool'],
    ['reader_id không tồn tại', { reader_id: 'nope' }, FK_FAILED],
  ]);

  it('email trùng không phân biệt hoa thường (COLLATE NOCASE)', async () => {
    await insertBase('admin_users', { email: 'MEO@X.VN' });
    await expect(insertBase('admin_users', { email: 'meo@x.vn' })).rejects.toThrow(
      uniqueFailed('admin_users.email'),
    );
  });

  it('mỗi hồ sơ Reader gắn với tối đa một người dùng; nhiều người dùng không gắn hồ sơ được nhận', async () => {
    await insertBase('readers');
    await insertBase('admin_users', { email: 'a@x.vn', role: 'reader', reader_id: 'meo' });
    await expect(
      insertBase('admin_users', { email: 'b@x.vn', role: 'reader', reader_id: 'meo' }),
    ).rejects.toThrow(uniqueFailed('admin_users.reader_id'));
    await insertBase('admin_users', { email: 'c@x.vn' });
    await insertBase('admin_users', { email: 'd@x.vn' });
    expect(await first(`SELECT count(*) AS n FROM admin_users WHERE reader_id IS NULL`)).toEqual({
      n: 2,
    });
  });
});

describe('audit_log (5.17)', () => {
  rejects('audit_log', [
    ['action ngoài danh sách', { action: 'publish' }, 'audit_log_action'],
    ['entity_type ngoài danh sách', { entity_type: 'foo' }, 'audit_log_entity_type'],
    ['before_json không phải JSON', { before_json: '{' }, 'audit_log_before_json_valid'],
    ['after_json không phải JSON', { after_json: '{' }, 'audit_log_after_json_valid'],
  ]);

  it.each(ENTITY_TYPES)('entity_type %s được nhận', async (entityType) => {
    await expect(
      insertBase('audit_log', { entity_type: entityType, after_json: '{"id":"x"}' }),
    ).resolves.toBeDefined();
  });

  it('không có khoá ngoại: entity_id và actor_email bất kỳ được nhận', async () => {
    await expect(
      insertBase('audit_log', { action: 'delete', entity_id: 'da-xoa', actor_email: 'cu@x.vn' }),
    ).resolves.toBeDefined();
  });
});

describe('site_settings (5.18)', () => {
  rejects('site_settings', [
    ['id = 2 (chỉ một dòng)', { id: 2 }, 'site_settings_singleton'],
    ['link form http://', { booking_form_url: 'http://x' }, 'site_settings_booking_form_url_https'],
    [
      'link form chỉ có https://',
      { booking_form_url: 'https://' },
      'site_settings_booking_form_url_https',
    ],
    ['fanpage http://', { fanpage_url: 'http://fb.com/x' }, 'site_settings_fanpage_url_https'],
    ['messenger http://', { messenger_url: 'http://m.me/x' }, 'site_settings_messenger_url_https'],
    ['email liên hệ sai dạng', { contact_email: 'lienhe' }, 'site_settings_contact_email_format'],
  ]);

  it('booking_form_url bắt buộc', async () => {
    await expect(run(`INSERT INTO site_settings (id) VALUES (1)`)).rejects.toThrow(/NOT NULL/);
  });

  it('dòng đầu có id = 1, link phụ NULL được nhận; dòng thứ hai bị từ chối', async () => {
    await insertBase('site_settings');
    expect(await first(`SELECT id, fanpage_url FROM site_settings`)).toEqual({
      id: 1,
      fanpage_url: null,
    });
    // Không ghi id: INTEGER PRIMARY KEY lấy rowid kế tiếp (2) nên vướng CHECK.
    await expect(insertBase('site_settings')).rejects.toThrow(
      checkFailed('site_settings_singleton'),
    );
    await expect(insertBase('site_settings', { id: 1 })).rejects.toThrow(
      uniqueFailed('site_settings.id'),
    );
  });
});

describe('index một phần và index giảm dần (database-design.md mục 5)', () => {
  // Kiểm câu CREATE INDEX D1 lưu trong sqlite_master: thiếu WHERE hay DESC thì truy vấn vẫn đúng
  // nhưng index không còn như thiết kế, test hành vi không bắt được.
  it.each([
    [
      'uq_admin_users_reader',
      /UNIQUE INDEX .*\(`reader_id`\) WHERE "admin_users"\."reader_id" IS NOT NULL$/,
    ],
    ['idx_blessings_active', /\(`id`\) WHERE "blessings"\."is_active" = 1$/],
    [
      'idx_packages_category_order',
      /\(`category_id`,`sort_order`\) WHERE "packages"\."is_active" = 1$/,
    ],
    ['idx_readers_active_order', /\(`sort_order`\) WHERE "readers"\."is_active" = 1$/],
    ['idx_media_kind_created', /\(`kind`,"created_at" desc\)$/],
    ['idx_audit_entity', /\(`entity_type`,`entity_id`,"occurred_at" desc\)$/],
    ['idx_audit_time', /\("occurred_at" desc\)$/],
  ])('%s', async (name, expected) => {
    const row = await first<{ sql: string }>(
      `SELECT sql FROM sqlite_master WHERE type = 'index' AND name = ?`,
      name,
    );
    expect(row?.sql).toMatch(expected);
  });
});

describe('giá trị mặc định (mục 2)', () => {
  it('cột thời gian mặc định dạng ISO UTC có mili giây', async () => {
    const tables = ['readers', 'packages', 'topics', 'blessings', 'site_content', 'site_settings'];
    for (const t of [...tables, 'admin_users', 'audit_log']) await insertBase(t);
    const columns: [string, string][] = [
      ['lineages', 'created_at'],
      ['lineages', 'updated_at'],
      ['tools', 'created_at'],
      ['tools', 'updated_at'],
      ['readers', 'created_at'],
      ['readers', 'updated_at'],
      ['categories', 'created_at'],
      ['categories', 'updated_at'],
      ['packages', 'created_at'],
      ['packages', 'updated_at'],
      ['topics', 'created_at'],
      ['topics', 'updated_at'],
      ['draw_guides', 'updated_at'],
      ['blessings', 'created_at'],
      ['blessings', 'updated_at'],
      ['site_content', 'updated_at'],
      ['site_settings', 'updated_at'],
      ['media', 'created_at'],
      ['admin_users', 'created_at'],
      ['audit_log', 'occurred_at'],
    ];
    const results = await db.batch(
      columns.map(([t, c]) => db.prepare(`SELECT ${c} AS v FROM ${t} LIMIT 1`)),
    );
    results.forEach((r, i) => {
      expect((r.results[0] as { v: string }).v, columns[i].join('.')).toMatch(ISO_MS);
    });
  });

  it('mặc định của cờ, thứ tự, ngày trả kết quả và deliverables', async () => {
    await insertBase('readers');
    await insertBase('packages');
    await insert('offerings', { reader_id: 'meo', package_id: 'tarot-basic' });
    await insertBase('blessings');
    await insertBase('admin_users');
    expect(await first(`SELECT is_active, sort_order FROM readers`)).toEqual({
      is_active: 0,
      sort_order: 0,
    });
    expect(
      await first(
        `SELECT is_active, deliverables, turnaround_days_min, turnaround_days_max FROM packages`,
      ),
    ).toEqual({ is_active: 0, deliverables: '[]', turnaround_days_min: 3, turnaround_days_max: 5 });
    expect(await first(`SELECT is_active FROM offerings`)).toEqual({ is_active: 1 });
    expect(await first(`SELECT is_active FROM blessings`)).toEqual({ is_active: 1 });
    expect(await first(`SELECT is_active FROM admin_users`)).toEqual({ is_active: 1 });
  });
});

describe('client Drizzle', () => {
  it('getDb() ghi và đọc được: cột JSON thành object, cờ thành boolean, mặc định do D1 điền', async () => {
    const orm = getDb();
    await orm.insert(readers).values({
      id: 'jane',
      displayName: 'Jane',
      lineageId: 'greek',
      specialties: { vi: ['Công việc'] },
    });
    const [reader] = await orm.select().from(readers).where(eq(readers.id, 'jane'));
    expect(reader).toMatchObject({
      displayName: 'Jane',
      specialties: { vi: ['Công việc'] },
      shortBio: null,
      isActive: false,
      sortOrder: 0,
    });
    expect(reader.createdAt).toMatch(ISO_MS);

    await orm
      .insert(packages)
      .values({ id: 'goi-moi', categoryId: 'tarot', name: { vi: 'Gói mới' }, method: 'tarot' });
    const [pkg] = await orm.select().from(packages).where(eq(packages.id, 'goi-moi'));
    expect(pkg).toMatchObject({ deliverables: [], turnaroundDaysMin: 3, turnaroundDaysMax: 5 });
  });
});
