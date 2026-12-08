// formReducer và các hàm thuần của bộ form quản trị (T5.8; CMP-56, CMP-67, CMP-84; DS-137; D-19).
import { describe, expect, expectTypeOf, it, vi } from 'vitest';
import type { ApiFailure } from '../../src/components/admin/lib/api';
import {
  actionForFailure,
  blocksUnload,
  changedTexts,
  fieldErrorFor,
  fieldId,
  formReducer,
  getAt,
  initialFormState,
  reloadLatest,
  saveBarView,
  setAt,
  type FailReason,
  type FormState,
  type Path,
  type PathValue,
} from '../../src/components/admin/lib/form-state';
import type { ApiErrorBody } from '../../src/shared/api-types';

type Bio = { display_name: string; short_bio: { vi: string; en?: string }; tool_ids: string[] };

const INITIAL: Bio = { display_name: 'Mèo', short_bio: { vi: 'Cũ' }, tool_ids: ['buddha'] };
const EDITED: Bio = { ...INITIAL, short_bio: { vi: 'Mới' } };

function dirty(): FormState<Bio> {
  return formReducer(initialFormState(INITIAL), { type: 'edit', value: EDITED });
}

describe('formReducer: chưa sửa → có thay đổi → đang lưu', () => {
  it('mở form: idle, Lưu tắt', () => {
    const s = initialFormState(INITIAL);
    expect(s).toMatchObject({ status: 'idle', value: INITIAL, baseline: INITIAL, canSave: false });
  });

  it('sửa → dirty, Lưu bật; sửa trở lại như cũ → idle', () => {
    const s = dirty();
    expect(s).toMatchObject({ status: 'dirty', value: EDITED, canSave: true });
    const back = formReducer(s, { type: 'edit', value: structuredClone(INITIAL) });
    expect(back).toMatchObject({ status: 'idle', canSave: false });
  });

  it('save khi dirty → saving, Lưu tắt, xoá lỗi cũ', () => {
    const s = formReducer(dirty(), { type: 'save' });
    expect(s).toMatchObject({ status: 'saving', canSave: false, errors: [], failure: null });
  });

  it('đang lưu thì bỏ qua thay đổi (fieldset đang khoá)', () => {
    const saving = formReducer(dirty(), { type: 'save' });
    expect(formReducer(saving, { type: 'edit', value: INITIAL })).toBe(saving);
  });

  it.each(['idle', 'saving', 'saved'] as const)('save khi %s → không đổi', (status) => {
    let s: FormState<Bio> = initialFormState(INITIAL);
    if (status !== 'idle') s = formReducer(dirty(), { type: 'save' });
    if (status === 'saved') s = formReducer(s, { type: 'hydrate', value: EDITED, savedAt: 1 });
    expect(formReducer(s, { type: 'save' })).toBe(s);
  });
});

describe('formReducer: lỗi dữ liệu', () => {
  const errors = [
    { path: 'short_bio.vi', code: 'required' as const, message: 'Không được để trống.' },
  ];

  it('invalid → giữ giá trị đang sửa, có lỗi, Lưu tắt', () => {
    const s = formReducer(dirty(), { type: 'invalid', errors });
    expect(s).toMatchObject({ status: 'invalid', value: EDITED, errors, canSave: false });
  });

  it('save khi invalid → không đổi trạng thái', () => {
    const s = formReducer(dirty(), { type: 'invalid', errors });
    expect(formReducer(s, { type: 'save' })).toBe(s);
  });

  it('sửa tiếp sau invalid → dirty, Lưu bật, lỗi vẫn hiện tới lần lưu sau', () => {
    const invalid = formReducer(dirty(), { type: 'invalid', errors });
    const s = formReducer(invalid, { type: 'edit', value: { ...EDITED, display_name: 'Mèo 2' } });
    expect(s).toMatchObject({ status: 'dirty', canSave: true, errors });
    expect(formReducer(s, { type: 'save' }).errors).toEqual([]);
  });

  it('sửa trở về đúng bản đã lưu → idle, bỏ thông báo lỗi cũ', () => {
    const invalid = formReducer(dirty(), { type: 'invalid', errors, message: 'x' });
    const s = formReducer(invalid, { type: 'edit', value: structuredClone(INITIAL) });
    expect(s).toMatchObject({ status: 'idle', canSave: false, errors: [], message: null });
  });

  it('lỗi không gắn trường (413) → một thông báo chung', () => {
    const s = formReducer(dirty(), { type: 'invalid', errors: [], message: 'Dữ liệu quá lớn.' });
    expect(s).toMatchObject({ status: 'invalid', errors: [], message: 'Dữ liệu quá lớn.' });
  });
});

describe('formReducer: đụng độ 409 STALE_WRITE (DS-137, Review Focus 1)', () => {
  it('stale → draftSnapshot là giá trị đang sửa, Lưu khoá', () => {
    const saving = formReducer(dirty(), { type: 'save' });
    const s = formReducer(saving, { type: 'stale' });
    expect(s).toMatchObject({ status: 'stale', draftSnapshot: EDITED, canSave: false });
  });

  it('sửa tiếp khi stale: vẫn stale, Lưu vẫn khoá, draftSnapshot giữ nguyên', () => {
    const stale = formReducer(formReducer(dirty(), { type: 'save' }), { type: 'stale' });
    const s = formReducer(stale, { type: 'edit', value: INITIAL });
    expect(s).toMatchObject({ status: 'stale', canSave: false, draftSnapshot: EDITED });
    expect(formReducer(s, { type: 'save' })).toBe(s);
  });
});

describe('formReducer: hydrate', () => {
  it('hydrate từ props server → giá trị mới, idle, Lưu tắt tới khi sửa tiếp', () => {
    const s = formReducer(dirty(), { type: 'hydrate', value: EDITED });
    expect(s).toMatchObject({ status: 'idle', value: EDITED, baseline: EDITED, canSave: false });
    const next = formReducer(s, { type: 'edit', value: { ...EDITED, display_name: 'Mèo 3' } });
    expect(next).toMatchObject({ status: 'dirty', canSave: true });
  });

  it('hydrate kết quả PUT (có savedAt) → saved, xoá lỗi, bỏ bản nháp', () => {
    const saving = formReducer(dirty(), { type: 'save' });
    const fromServer = { ...EDITED, display_name: 'Mèo' };
    const s = formReducer(saving, { type: 'hydrate', value: fromServer, savedAt: 1700000000000 });
    expect(s).toMatchObject({
      status: 'saved',
      value: fromServer,
      baseline: fromServer,
      canSave: false,
      savedAt: 1700000000000,
      errors: [],
      failure: null,
      draftSnapshot: null,
    });
  });
});

describe('formReducer: không lưu được', () => {
  it.each([
    ['network', null],
    ['server', 'req-7f3a9c2e'],
    ['session', null],
    ['not_found', 'req-404'],
  ] as const)('failed %s giữ đúng requestId, giữ giá trị đang sửa', (reason, requestId) => {
    const saving = formReducer(dirty(), { type: 'save' });
    const s = formReducer(saving, { type: 'failed', reason, requestId });
    expect(s).toMatchObject({ status: 'failed', value: EDITED, failure: { reason, requestId } });
  });

  it('mất mạng, lỗi máy chủ, hết phiên → Lưu lại được; không tìm thấy → không', () => {
    const fail = (reason: FailReason) =>
      formReducer(formReducer(dirty(), { type: 'save' }), {
        type: 'failed',
        reason,
        requestId: null,
      });
    expect(fail('network').canSave).toBe(true);
    expect(fail('server').canSave).toBe(true);
    expect(fail('session').canSave).toBe(true);
    expect(fail('not_found').canSave).toBe(false);
    const retry = formReducer(fail('network'), { type: 'save' });
    expect(retry).toMatchObject({ status: 'saving', failure: null });
  });

  it('sửa tiếp sau lỗi mạng → dirty, thông báo lỗi vẫn giữ (DS-84)', () => {
    const failed = formReducer(formReducer(dirty(), { type: 'save' }), {
      type: 'failed',
      reason: 'network',
      requestId: null,
    });
    const s = formReducer(failed, { type: 'edit', value: { ...EDITED, display_name: 'X' } });
    expect(s).toMatchObject({ status: 'dirty', failure: { reason: 'network' }, canSave: true });
  });

  it('mỗi kết quả lưu tăng seq (thông báo mới lấy lại focus)', () => {
    const saving = formReducer(dirty(), { type: 'save' });
    const a = formReducer(saving, { type: 'failed', reason: 'network', requestId: null });
    const b = formReducer(formReducer(a, { type: 'save' }), {
      type: 'failed',
      reason: 'network',
      requestId: null,
    });
    expect(b.seq).toBeGreaterThan(a.seq);
  });
});

describe('actionForFailure: kết quả API → action của form', () => {
  function failure(
    kind: ApiFailure['kind'],
    error: ApiErrorBody | null = null,
    requestId: string | null = null,
  ): ApiFailure {
    return { ok: false, kind, error, requestId };
  }

  it('validation có fields → invalid với lỗi trường từ server', () => {
    const fields = [
      { path: 'short_bio.vi', code: 'required' as const, message: 'Không được để trống.' },
    ];
    const a = actionForFailure(
      failure('validation', { error: { code: 'VALIDATION_FAILED', message: 'm', fields } }),
    );
    expect(a).toEqual({ type: 'invalid', errors: fields, message: null });
  });

  it('validation không có fields (413) → invalid, một thông báo chung theo mã', () => {
    const a = actionForFailure(
      failure('validation', { error: { code: 'PAYLOAD_TOO_LARGE', message: 'm' } }),
    );
    expect(a).toEqual({ type: 'invalid', errors: [], message: 'Dữ liệu gửi lên quá lớn.' });
  });

  it('stale → stale; auth → failed session; not_found, network, server giữ requestId', () => {
    expect(actionForFailure(failure('stale'))).toEqual({ type: 'stale' });
    expect(actionForFailure(failure('auth', null, 'r1'))).toEqual({
      type: 'failed',
      reason: 'session',
      requestId: 'r1',
    });
    expect(actionForFailure(failure('not_found', null, 'r2'))).toMatchObject({
      reason: 'not_found',
      requestId: 'r2',
    });
    expect(actionForFailure(failure('network'))).toMatchObject({ reason: 'network' });
    expect(actionForFailure(failure('server', null, 'req-9'))).toMatchObject({
      reason: 'server',
      requestId: 'req-9',
    });
  });

  it('conflict (vd. LAST_ACTIVE_BLESSING), forbidden → invalid với câu theo mã', () => {
    expect(
      actionForFailure(
        failure('conflict', { error: { code: 'LAST_ACTIVE_BLESSING', message: 'm' } }),
      ),
    ).toEqual({
      type: 'invalid',
      errors: [],
      message: 'Phải còn ít nhất một thông điệp đang bật.',
    });
    expect(
      actionForFailure(failure('forbidden', { error: { code: 'ORIGIN_MISMATCH', message: 'm' } })),
    ).toMatchObject({
      type: 'invalid',
      message: 'Không lưu được từ trang này. Mở lại trang quản trị rồi thử lại.',
    });
  });
});

describe('Lỗi fields gắn vào trường theo path', () => {
  const errors = [
    { path: 'short_bio.vi', code: 'required' as const, message: 'Không được để trống.' },
    { path: 'specialties.vi.2', code: 'too_long' as const, message: 'Tối đa 120 ký tự.' },
  ];

  it('đúng path → đúng câu; path khác hoặc path cha → không có', () => {
    expect(fieldErrorFor(errors, 'short_bio.vi')).toBe('Không được để trống.');
    expect(fieldErrorFor(errors, 'specialties.vi.2')).toBe('Tối đa 120 ký tự.');
    expect(fieldErrorFor(errors, 'short_bio.en')).toBeUndefined();
    expect(fieldErrorFor(errors, 'short_bio')).toBeUndefined();
  });

  it('fieldId: path dạng chấm → id phần tử (ô và link trong tóm tắt lỗi dùng chung)', () => {
    expect(fieldId('short_bio.vi')).toBe('f-short_bio-vi');
    expect(fieldId('id')).toBe('f-id');
  });
});

describe('getAt, setAt, changedTexts', () => {
  it('getAt đọc theo path; setAt trả bản mới, không sửa bản cũ', () => {
    expect(getAt(INITIAL, 'short_bio.vi')).toBe('Cũ');
    expect(getAt(INITIAL, 'tool_ids.0')).toBe('buddha');
    expect(getAt(INITIAL, 'full_bio.vi')).toBeUndefined();
    const next = setAt(INITIAL, 'short_bio.vi', 'Mới');
    expect(next).toEqual(EDITED);
    expect(INITIAL.short_bio.vi).toBe('Cũ');
    expect(next.tool_ids).toBe(INITIAL.tool_ids);
  });

  it('changedTexts: chỉ trường chữ đã khai báo và đã đổi; danh sách nối bằng xuống dòng', () => {
    const baseline = { name: 'A', bio: { vi: 'x' }, items: { vi: ['1'] }, lineage_id: 'hy-lap' };
    const draft = { name: 'A', bio: { vi: 'y' }, items: { vi: ['1', '2'] }, lineage_id: 'ai-cap' };
    const fields = [
      { path: 'name', label: 'Tên', copy: true },
      { path: 'bio.vi', label: 'Mô tả ngắn', copy: true },
      { path: 'items.vi', label: 'Sở trường', copy: true },
      { path: 'lineage_id', label: 'Dòng chảy' },
    ];
    expect(changedTexts(draft, baseline, fields)).toEqual([
      { label: 'Mô tả ngắn', text: 'y' },
      { label: 'Sở trường', text: '1\n2' },
    ]);
  });

  it('changedTexts: ô số (giá, số câu hỏi; PG-14 409) sao chép được; trống hoặc chữ sai thì bỏ', () => {
    const fields = [
      { path: 'price_vnd', label: 'Giá', copy: true },
      { path: 'max_questions', label: 'Số câu hỏi tối đa', copy: true },
    ];
    const baseline: { price_vnd: number | null; max_questions: number | null } = {
      price_vnd: 99000,
      max_questions: 3,
    };
    expect(changedTexts({ price_vnd: 120000, max_questions: 3 }, baseline, fields)).toEqual([
      { label: 'Giá', text: '120000' },
    ]);
    expect(changedTexts({ price_vnd: null, max_questions: Number.NaN }, baseline, fields)).toEqual(
      [],
    );
  });

  it('changedTexts: `format` của trường đổi cách hiện giá trị (giá "120.000đ")', () => {
    const fields = [
      {
        path: 'price_vnd',
        label: 'Giá',
        copy: true,
        format: (v: unknown) => `${String(v)} đồng`,
      },
    ];
    expect(changedTexts({ price_vnd: 120000 }, { price_vnd: 99000 }, fields)).toEqual([
      { label: 'Giá', text: '120000 đồng' },
    ]);
    // Ô trống hoặc chữ sai thì vẫn bỏ, không gọi `format`.
    expect(changedTexts({ price_vnd: Number.NaN }, { price_vnd: 99000 }, fields)).toEqual([]);
  });
});

describe('saveBarView (CMP-67)', () => {
  it('chữ và tone theo trạng thái', () => {
    const s = initialFormState(INITIAL);
    expect(saveBarView(s)).toEqual({ tone: '', text: 'Chưa có thay đổi' });
    expect(saveBarView(dirty())).toEqual({ tone: 'dirty', text: 'Có thay đổi chưa lưu' });
    const saving = formReducer(dirty(), { type: 'save' });
    expect(saveBarView(saving)).toEqual({ tone: '', text: 'Đang lưu…' });
    // 08:42:00Z là 15:42 giờ Việt Nam.
    const saved = formReducer(saving, {
      type: 'hydrate',
      value: EDITED,
      savedAt: Date.parse('2026-12-07T08:42:00Z'),
    });
    expect(saveBarView(saved)).toEqual({ tone: 'ok', text: 'Đã lưu lúc 15:42' });
    expect(saveBarView(formReducer(saving, { type: 'stale' }))).toEqual({
      tone: 'error',
      text: 'Chưa lưu: có bản mới hơn',
    });
    const errors = [{ path: 'a', code: 'required' as const, message: 'x' }];
    expect(saveBarView(formReducer(saving, { type: 'invalid', errors }))).toEqual({
      tone: 'error',
      text: 'Có 1 chỗ cần sửa',
    });
    expect(
      saveBarView(formReducer(saving, { type: 'failed', reason: 'network', requestId: null })),
    ).toEqual({ tone: 'error', text: 'Chưa lưu được: mất mạng' });
    expect(
      saveBarView(formReducer(saving, { type: 'failed', reason: 'session', requestId: null })).text,
    ).toBe('Chưa lưu được: hết phiên');
  });
});

describe('blocksUnload và reloadLatest (D-19)', () => {
  it('chặn rời trang khi còn thay đổi chưa lưu, kể cả lúc lỗi hay đụng độ', () => {
    expect(blocksUnload(initialFormState(INITIAL))).toBe(false);
    expect(blocksUnload(dirty())).toBe(true);
    const saving = formReducer(dirty(), { type: 'save' });
    expect(blocksUnload(saving)).toBe(true);
    expect(blocksUnload(formReducer(saving, { type: 'stale' }))).toBe(true);
    expect(blocksUnload(formReducer(saving, { type: 'hydrate', value: EDITED, savedAt: 1 }))).toBe(
      false,
    );
  });

  it('reloadLatest tắt chặn beforeunload trước rồi mới tải lại trang', () => {
    const calls: string[] = [];
    const disableUnloadGuard = vi.fn(() => calls.push('guard'));
    const reload = vi.fn(() => calls.push('reload'));
    reloadLatest({ disableUnloadGuard, reload });
    expect(calls).toEqual(['guard', 'reload']);
  });
});

describe('actionForFailure: 413/415 không có body JSON', () => {
  it('mã suy từ status → câu đúng theo mã, không phải "thử lại sau"', () => {
    const r: ApiFailure = {
      ok: false,
      kind: 'validation',
      error: { error: { code: 'PAYLOAD_TOO_LARGE', message: 'x' } },
      requestId: null,
    };
    expect(actionForFailure(r)).toEqual({
      type: 'invalid',
      errors: [],
      message: 'Dữ liệu gửi lên quá lớn.',
    });
  });
});

describe('formReducer: lỗi của thao tác khác trên form (xoá) — actionFailed', () => {
  const failure = (kind: ApiFailure['kind'], extra: Partial<ApiFailure> = {}): ApiFailure => ({
    ok: false,
    kind,
    error: null,
    requestId: null,
    ...extra,
  });

  it('giữ trạng thái lưu và bản đang sửa; thông báo riêng có seq riêng', () => {
    const before = dirty();
    const after = formReducer(before, {
      type: 'actionFailed',
      title: 'Chưa xoá được',
      result: failure('conflict', {
        error: { error: { code: 'ACTIVE_CANNOT_DELETE', message: 'x' } },
      }),
    });
    expect(after).toMatchObject({ status: 'dirty', canSave: true, value: EDITED });
    expect(after.actionError).toEqual({
      title: 'Chưa xoá được',
      message: 'Cần tắt trước khi xoá.',
      requestId: null,
      session: false,
      seq: 1,
    });
    // Thông báo của lần lưu không gắn lại (vd. ConflictNotice sau 409 giữ nguyên, không lấy focus).
    expect(after.seq).toBe(before.seq);
    const again = formReducer(after, {
      type: 'actionFailed',
      title: 'Chưa xoá được',
      result: failure('network'),
    });
    expect(again.actionError?.seq).toBe(2);
  });

  it('mất mạng, lỗi máy chủ (kèm mã), hết phiên → câu riêng của thao tác', () => {
    const s = initialFormState(INITIAL);
    const net = formReducer(s, { type: 'actionFailed', title: 'T', result: failure('network') });
    expect(net.actionError?.message).toContain('wifi hoặc 4G');
    const srv = formReducer(s, {
      type: 'actionFailed',
      title: 'T',
      result: failure('server', { requestId: 'req-9' }),
    });
    expect(srv.actionError?.requestId).toBe('req-9');
    const auth = formReducer(s, { type: 'actionFailed', title: 'T', result: failure('auth') });
    expect(auth.actionError?.session).toBe(true);
    expect(auth.status).toBe('idle');
  });

  it('bấm Lưu hoặc có kết quả lưu mới → bỏ thông báo của thao tác cũ', () => {
    const failed = formReducer(dirty(), {
      type: 'actionFailed',
      title: 'T',
      result: failure('network'),
    });
    expect(formReducer(failed, { type: 'save' }).actionError).toBeNull();
  });
});

describe('Path, PathValue: set(path, value) có kiểu', () => {
  type Pkg = {
    name: { vi: string; en: string | null };
    price_vnd: number | null;
    reader_ids: string[];
    lines: { vi: string[] };
  };

  it('path hợp lệ và kiểu giá trị theo path', () => {
    expectTypeOf<'name.vi'>().toExtend<Path<Pkg>>();
    expectTypeOf<'lines.vi.2'>().toExtend<Path<Pkg>>();
    expectTypeOf<'reader_ids'>().toExtend<Path<Pkg>>();
    expectTypeOf<PathValue<Pkg, 'name.vi'>>().toEqualTypeOf<string>();
    expectTypeOf<PathValue<Pkg, 'name.en'>>().toEqualTypeOf<string | null>();
    expectTypeOf<PathValue<Pkg, 'price_vnd'>>().toEqualTypeOf<number | null>();
    expectTypeOf<PathValue<Pkg, 'lines.vi.2'>>().toEqualTypeOf<string>();
    expectTypeOf<PathValue<Pkg, 'reader_ids'>>().toEqualTypeOf<string[]>();
    // @ts-expect-error path không có trong kiểu
    expectTypeOf<'name.fr'>().toExtend<Path<Pkg>>();
  });
});
