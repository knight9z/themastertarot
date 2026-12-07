// Dữ liệu khởi tạo (migration 0001, D-13): ghim các quy tắc nghiệp vụ trên dữ liệu đã seed.
// Nguồn: data-model.md mục 7, database-design.md mục 5.14 và 5.18, brief (website-spec.md).
// File này chỉ đọc, không sửa dữ liệu nên các ca dùng chung một D1 đã áp migration.
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { isRomanceTopic } from '../../src/shared/topics';

const db = env.DB;
const vi = (json: string | null) =>
  json === null ? null : (JSON.parse(json) as { vi: string }).vi;

async function all<T>(sql: string): Promise<T[]> {
  return (await db.prepare(sql).all<T>()).results;
}

async function count(sql: string): Promise<number> {
  const row = await db.prepare(sql).first<{ n: number }>();
  return row?.n ?? -1;
}

async function siteContent(key: string): Promise<string | null> {
  const row = await db
    .prepare('select value from site_content where key = ?')
    .bind(key)
    .first<{ value: string | null }>();
  if (!row) throw new Error(`thiếu khoá site_content ${key}`);
  return vi(row.value);
}

describe('chủ đề (BR-01, Q-A16)', () => {
  it('có sáu chủ đề theo đúng thứ tự brief', async () => {
    const rows = await all<{ id: string; name: string }>(
      'select id, name from topics order by sort_order',
    );
    expect(rows.map((r) => [r.id, vi(r.name)])).toEqual([
      ['self-development', 'Phát triển bản thân'],
      ['work', 'Công việc'],
      ['business', 'Kinh doanh'],
      ['family', 'Gia đình'],
      ['relationships', 'Các mối quan hệ'],
      ['finance', 'Tài chính'],
    ]);
  });

  it('không có chủ đề tình cảm trong dữ liệu khởi tạo', async () => {
    const rows = await all<{ name: string }>('select name from topics');
    expect(rows).toHaveLength(6);
    for (const r of rows) expect(isRomanceTopic(vi(r.name) ?? '')).toBe(false);
  });
});

describe('Reader và gói (CON-14, Q-M03)', () => {
  it('có ba Reader mèo, lan-uyen, jane với dòng chảy và công cụ theo brief', async () => {
    const rows = await all<{ id: string; display_name: string; lineage_id: string; tools: string }>(
      `select r.id, r.display_name, r.lineage_id,
              (select group_concat(tool_id, ',') from
                (select tool_id from reader_tools t where t.reader_id = r.id order by t.sort_order)
              ) as tools
       from readers r order by r.sort_order`,
    );
    expect(rows).toEqual([
      { id: 'meo', display_name: 'Mèo', lineage_id: 'chinese', tools: 'tarot-kinh-dich,buddha' },
      { id: 'lan-uyen', display_name: 'Lan Uyên', lineage_id: 'greek', tools: 'tarot,chiem-tinh' },
      {
        id: 'jane',
        display_name: 'Jane',
        lineage_id: 'egyptian',
        tools: 'tarot-rider,isis-oracle',
      },
    ]);
  });

  it('Reader và gói trong dữ liệu khởi tạo đều đang tắt', async () => {
    expect(await count('select count(*) as n from readers')).toBe(3);
    expect(await count('select count(*) as n from packages')).toBe(5);
    expect(await count('select count(*) as n from readers where is_active = 1')).toBe(0);
    expect(await count('select count(*) as n from packages where is_active = 1')).toBe(0);
  });

  it('offering đúng Q-M03', async () => {
    const rows = await all<{ package_id: string; readers: string }>(
      `select package_id, group_concat(reader_id, ',') as readers
       from (select package_id, reader_id from offerings where is_active = 1
             order by package_id, reader_id)
       group by package_id`,
    );
    const byPackage = Object.fromEntries(rows.map((r) => [r.package_id, r.readers.split(',')]));
    expect(byPackage).toEqual({
      'tarot-basic': ['jane', 'lan-uyen', 'meo'],
      'ban-do-sao-co-ban': ['lan-uyen'],
      'tarot-chuyen-sau': ['jane', 'lan-uyen', 'meo'],
      'goi-ten-vong-lap-tam-thuc': ['jane', 'lan-uyen', 'meo'],
      'giai-ma-su-menh-linh-hon': ['jane', 'lan-uyen', 'meo'],
    });
  });

  it('Tarot basic giá 99000, tối đa 3 câu, nhận audio + spread_photo', async () => {
    const row = await db
      .prepare(
        `select category_id, method, price_vnd, max_questions, deliverables, summary, description
         from packages where id = 'tarot-basic'`,
      )
      .first<Record<string, string | number | null>>();
    expect(row).toMatchObject({
      category_id: 'cau-hoi-hien-tai-tuong-lai',
      method: 'tarot',
      price_vnd: 99000,
      max_questions: 3,
      description: null,
    });
    expect(JSON.parse(String(row?.deliverables))).toEqual(['audio', 'spread_photo']);
    expect(vi(row?.summary as string)).toBe('1–3 câu hỏi đơn giản và ngắn');
  });

  it('gói chưa có file mô tả của khách để trống giá, số câu, mô tả (Q-M01, Q-M02)', async () => {
    const rows = await all<Record<string, string | number | null>>(
      `select id, price_vnd, max_questions, summary, description, deliverables
       from packages where id <> 'tarot-basic' order by id`,
    );
    expect(rows).toHaveLength(4);
    for (const r of rows) {
      expect(r).toMatchObject({
        price_vnd: null,
        max_questions: null,
        summary: null,
        description: null,
        deliverables: '[]',
      });
    }
  });
});

describe('nội dung chung (database-design.md mục 5.14)', () => {
  it('có đủ 10 khoá nội dung chung, 1 dòng cài đặt và 3 hướng dẫn trải bài', async () => {
    expect(await count('select count(*) as n from site_content')).toBe(10);
    expect(await count('select count(*) as n from site_settings')).toBe(1);
    expect(await count('select count(*) as n from draw_guides')).toBe(3);
  });

  it('cài đặt chung là dòng id = 1 có link form tạm https, các link khác trống', async () => {
    const row = await db.prepare('select * from site_settings').first<Record<string, unknown>>();
    expect(row).toMatchObject({
      id: 1,
      fanpage_url: null,
      messenger_url: null,
      contact_email: null,
    });
    expect(String(row?.booking_form_url)).toMatch(/^https:\/\/./);
  });

  it('nội dung khách chưa gửi để NULL, không tự viết (Q-M06)', async () => {
    const rows = await all<{ key: string }>(
      'select key from site_content where value is null order by key',
    );
    expect(rows.map((r) => r.key)).toEqual(['mission', 'philosophy', 'reading_principles']);
  });

  it('bước 1 dùng câu khách đã sửa, không còn "trên website" (BR-17)', async () => {
    const steps = await siteContent('process_steps');
    expect(steps).toContain('Chọn gói trải nghiệm, reader và điền form đăng ký.');
    expect(steps).not.toContain('trên website');
    const items = (steps ?? '').split('\n').filter((l) => l.startsWith('- '));
    expect(items).toEqual([
      '- Bước 1: Chọn gói trải nghiệm, reader và điền form đăng ký.',
      '- Bước 2: Chúng mình sẽ liên hệ với bạn qua email để trao đổi và xác nhận nội dung.',
      '- Bước 3: Hoàn tất thanh toán theo hướng dẫn.',
      '- Bước 4: Reader chuẩn bị nội dung và ghi âm phần luận giải riêng cho bạn.',
      '- Bước 5: Nhận file ghi âm và tài liệu qua email.',
    ]);
    expect(steps).toMatch(
      /\n\nBạn có thể nghe lại bất cứ lúc nào và dành thời gian để thực hành những điều đã nhận ra\.$/,
    );
  });

  it('đoạn chọn Reader bằng trực giác giữ nguyên văn brief (F-P02)', async () => {
    const text = await siteContent('reader_choice_guidance');
    expect(text).toBe(
      'Chọn Reader mà bạn được chạm vì bất cứ điều gì:\n\n' +
        '*Bí quyết là chú ý vào cảm nhận của trực giác và trái tim ngay lập tức thay vì dùng lý trí ' +
        'để cân nhắc lựa chọn. Bởi vì đôi khi điều bạn nghĩ mình cần ban đầu lại chưa thực sự là ' +
        'điều mà bạn tìm kiếm. Vì thế hãy để vũ trụ dẫn dắt bạn từng bước và tin rằng mọi thứ đều ' +
        'chính xác và ích lợi*',
    );
  });

  it('tagline viết hoa đầu câu, ba dòng theo ba vế (DS-123)', async () => {
    expect(await siteContent('tagline')).toBe(
      'Bạn đang ở đúng nơi,\nlàm đúng việc bạn cần làm,\nvà gặp đúng người mà bạn cần gặp.',
    );
  });
});

describe('hướng dẫn trải bài (F-D03, Q-M05)', () => {
  it('Tarot có số lá theo chủ đề giữ nguyên văn brief; bản đồ sao và Kinh Dịch chưa có nội dung', async () => {
    const rows = await all<{
      method: string;
      title: string;
      author: string | null;
      option_reader_draws: string | null;
      option_self_draw: string | null;
      body: string | null;
    }>('select * from draw_guides order by method');
    const byMethod = Object.fromEntries(rows.map((r) => [r.method, r]));

    const tarot = byMethod.tarot;
    expect(vi(tarot.title)).toBe('Tarot');
    expect(vi(tarot.option_reader_draws)).toBe('Reader rút bài cho bạn.');
    const selfDraw = vi(tarot.option_self_draw) ?? '';
    expect(selfDraw.split('\n')).toEqual(
      expect.arrayContaining([
        '1. Công việc – tài chính: 4 số tương ứng với 4 lá',
        '2. Mối quan hệ: 5 số tương ứng với 5 lá',
        '3. Phát triển bản thân: 7 số tương ứng với 7 lá',
        'Lưu ý: không chọn hai con số trùng nhau cho cùng một chủ đề xem.',
      ]),
    );

    expect(byMethod.astrology).toMatchObject({
      author: 'UP',
      option_reader_draws: null,
      option_self_draw: null,
      body: null,
    });
    expect(vi(byMethod.astrology.title)).toBe('Bản đồ sao');
    expect(byMethod.i_ching).toMatchObject({
      author: 'Mèo',
      option_reader_draws: null,
      option_self_draw: null,
      body: null,
    });
    expect(vi(byMethod.i_ching.title)).toBe('Kinh Dịch');
  });
});

describe('tên không được lên website (Q-C01, Q-C02)', () => {
  it('không có chuỗi "Hiền Minh", "Minh Thư" trong mọi bảng', async () => {
    const tables = await all<{ name: string }>(
      `select name from sqlite_master
       where type = 'table' and name not like 'sqlite_%' and name not like '_cf_%'`,
    );
    expect(tables.length).toBeGreaterThanOrEqual(18);
    const forbidden = ['hiền minh', 'minh thư'];
    for (const { name } of tables) {
      const rows = await all<Record<string, unknown>>(`select * from "${name}"`);
      for (const row of rows) {
        for (const value of Object.values(row)) {
          if (typeof value !== 'string') continue;
          // Giải mã JSON để không lọt chuỗi bị escape dạng \uXXXX.
          let text = value;
          try {
            text += JSON.stringify(JSON.parse(value));
          } catch {
            // không phải JSON
          }
          const normalized = text.normalize('NFC').toLowerCase();
          for (const f of forbidden) expect(normalized, `${name}: ${value}`).not.toContain(f);
        }
      }
    }
  });
});
