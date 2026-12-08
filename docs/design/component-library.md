# Thư viện component

**Dự án:** The Masters Tarot, website giới thiệu dịch vụ trải bài
**Phiên bản:** v1.0 · đã duyệt nội bộ 02/12/2026 · chờ khách góp ý (Q-M15)
**Tài liệu cùng bộ:** [design-summary.md](design-summary.md) (bản tóm tắt cho khách) · [design-system.md](design-system.md) (quy tắc thiết kế, mã `DS-`) · [page-specifications.md](page-specifications.md) (thiết kế từng trang, mã `PG-`)
**Bản mẫu:** [prototype/home.html](prototype/home.html) (trang công khai) · [prototype/admin/index.html](prototype/admin/index.html) (trang quản trị) · CSS dùng chung [public.css](prototype/assets/public.css), [admin.css](prototype/assets/admin.css)
**Nguồn:** [feature-list.md](../requirements/feature-list.md), [user-flows.md](../requirements/user-flows.md), [data-model.md](../requirements/data-model.md), [system-architecture.md](../architecture/system-architecture.md), [database-design.md](../architecture/database-design.md), [api-specification.md](../architecture/api-specification.md), kế hoạch [public-site-foundation](../superpowers/plans/2026-11-30-public-site-foundation.md)

## Cách đọc

- Mỗi component có mã `CMP-`. Tiền tố này mới, dùng cho tài liệu thiết kế. Các mã yêu cầu (F-, EX-, Q-, VAL-, BR-, NFR-, TD-...) giữ nguyên nghĩa như trong `docs/requirements/` và `docs/architecture/`.
- Bản mẫu HTML trong [prototype/](prototype/) là nguồn đúng về hình dáng và lớp CSS. Tài liệu này mô tả lại để người triển khai dựng component Astro hoặc island Preact, không phải chép nguyên HTML bản mẫu.
- Nhãn: **GĐ** là giả định thiết kế, chờ người dùng hoặc khách xác nhận. Ngày 02/12/2026 người bảo trì kỹ thuật duyệt nội bộ bộ tài liệu này; quyết định đã duyệt ghi **GĐ · đã duyệt nội bộ 02/12/2026** (khách còn góp ý, Q-M15), quyết định không được duyệt giữ mã và mang dấu **Bỏ** ([design-system.md](design-system.md) mục 17); **ĐX** là đề xuất ngoài brief, **không làm** khi chưa được duyệt. Chỗ nào không ghi nhãn là làm theo yêu cầu đã có (XN) hoặc theo kiến trúc đã duyệt.
- **File dự kiến.** Component trang công khai: `src/components/public/<Tên>.astro`, không có JavaScript phía trình duyệt trừ năm chỗ ghi rõ ở mục 9 (AudioPlayer, BlessingBlock, mở `<details>` theo anchor, menu điện thoại, VideoEmbed). Component quản trị cần tương tác: island Preact `src/components/admin/<Tên>.tsx`; phần tĩnh của quản trị: `src/components/admin/<Tên>.astro` (GĐ: kiến trúc chỉ nêu thư mục `admin/` là island, chưa nói phần tĩnh đặt đâu). Layout: `src/layouts/`. Tên trùng tên trong kế hoạch Foundation và [system-architecture.md](../architecture/system-architecture.md) mục 4.3 khi tên đó đã có; tên khác là tên đề xuất.
- **Dữ liệu (props).** Ghi theo kiểu dữ liệu xem (`ReaderView`, `PackagePageView`...) của kế hoạch Foundation, kèm cột D1 nguồn theo [database-design.md](../architecture/database-design.md). Prop có ghi "(mới)" là trường kế hoạch chưa có, cần thêm khi duyệt thiết kế.
- **Trạng thái.** Mỗi component nêu đủ năm trạng thái chung: Đang tải, Trống, Lỗi, Thành công, Tắt (disabled). Trạng thái không có nghĩa với component đó thì ghi "không áp dụng" và lý do. Trạng thái riêng (đang phát, có thay đổi, đụng độ...) ghi thêm bên dưới.
- Trang công khai render phía server (Astro trên Worker), nên phần lớn component công khai không có trạng thái "đang tải" phía trình duyệt. Lỗi đọc D1 làm cả trang rơi về trang 500 ([CMP-47](#cmp-47-errorpage)).
- Mọi chuỗi hiển thị nằm trong `src/i18n/*.json`; chữ trích trong tài liệu này là chữ tiếng Việt của bản mẫu.
- **Lớp CSS.** Dòng này ghi lớp theo bản mẫu; "CSS riêng của trang" là CSS riêng của file bản mẫu. Ở bản thật, lớp dùng chung cho nhiều component công khai nằm trong `src/styles/public.css` (quản trị: `src/styles/admin.css`); lớp chỉ một component dùng nằm trong `<style>` (scoped) của component đó.
- Màu, cỡ chữ, khoảng cách luôn dùng token (`--paper`, `--lilac-*`, `--gold-*`, `--ink`, `--ink-soft`, `--fs-*`, `--sp-*`, `--r-*`). Quy tắc dùng token và các điều cấm nằm ở [design-system.md](design-system.md): vàng không bao giờ là màu chữ (DS-11), nền vàng chỉ cho một loại nút chính (DS-12), chỉ lá bài có bóng (DS-45), một khoảnh khắc nổi bật duy nhất (DS-05, DS-60), vùng chạm ≥ 44 px (DS-70), trạng thái trống và tắt (DS-80 đến DS-84), trợ năng (DS-90 đến DS-101).

## 1. Mục lục

Cột "Dùng ở" ghi đường dẫn thật của trang. Mã trang và bản mẫu tương ứng (chi tiết ở [page-specifications.md](page-specifications.md) mục 1.1):

| Đường dẫn | Trang | Bản mẫu | Đường dẫn | Trang | Bản mẫu |
|---|---|---|---|---|---|
| `/` | PG-01 | [home.html](prototype/home.html) | `/admin/catalog` | PG-15 | [catalog.html](prototype/admin/catalog.html) |
| `/ve-chung-toi` | PG-02 | [ve-chung-toi.html](prototype/ve-chung-toi.html) | `/admin/topics` | PG-16 | [topics.html](prototype/admin/topics.html) |
| `/dich-vu` | PG-03 | [dich-vu.html](prototype/dich-vu.html) | `/admin/guides` | PG-17 | [guides.html](prototype/admin/guides.html) |
| `/dich-vu/{id}` | PG-04 | [dich-vu-goi.html](prototype/dich-vu-goi.html) | `/admin/guides/[method]` | PG-18 | [guide-edit.html](prototype/admin/guide-edit.html) |
| `/quy-trinh` | PG-05 | [quy-trinh.html](prototype/quy-trinh.html) | `/admin/content` | PG-19 | [content.html](prototype/admin/content.html) |
| `/huong-dan-trai-bai` | PG-06 | [huong-dan-trai-bai.html](prototype/huong-dan-trai-bai.html) | `/admin/blessings` | PG-20 | [blessings.html](prototype/admin/blessings.html) |
| `/thong-diep-vu-tru` | PG-07 | [thong-diep-vu-tru.html](prototype/thong-diep-vu-tru.html) | `/admin/media` | PG-21 | [media.html](prototype/admin/media.html) |
| 404, 500 | PG-08 | [loi.html](prototype/loi.html) | `/admin/settings` | PG-22 | [settings.html](prototype/admin/settings.html) |
| `/admin` | PG-10 | [index.html](prototype/admin/index.html) | `/admin/history` | PG-23 | [history.html](prototype/admin/history.html) |
| `/admin/readers` | PG-11 | [readers.html](prototype/admin/readers.html) | 401, 403, 404, 500 quản trị | PG-24 | [admin/loi.html](prototype/admin/loi.html) |
| `/admin/readers/[id]` | PG-12 | [reader-edit.html](prototype/admin/reader-edit.html) | `/admin/packages/[id]` | PG-14 | [package-edit.html](prototype/admin/package-edit.html) |
| `/admin/packages` | PG-13 | [packages.html](prototype/admin/packages.html) | | | |

| Mã | Component | Nhóm | File dự kiến | Dùng ở |
|---|---|---|---|---|
| CMP-01 | PublicLayout | Nền tảng | `src/layouts/PublicLayout.astro` | Mọi trang công khai |
| CMP-02 | AdminLayout | Nền tảng | `src/layouts/AdminLayout.astro` | Mọi trang `/admin*` |
| CMP-03 | Section (bố cục khối) | Nền tảng | lớp tiện ích trong `src/styles/global.css` | Mọi trang công khai |
| CMP-04 | Button | Nền tảng | lớp CSS dùng chung (không tách file) | Mọi trang |
| CMP-05 | TextLink | Nền tảng | lớp CSS dùng chung | Mọi trang |
| CMP-06 | Icon | Nền tảng | `src/components/public/Icon.astro`, sprite trong layout | Mọi trang |
| CMP-07 | TarotFrame | Nền tảng | `src/components/public/TarotFrame.astro` | `/`, `/ve-chung-toi`, `/dich-vu/{id}`, trang lỗi |
| CMP-08 | CardBack | Nền tảng | `src/components/public/CardBack.astro` | Trang lỗi |
| CMP-09 | MiniCard | Nền tảng | `src/components/public/MiniCard.astro` | `/`, `/quy-trinh`, `/huong-dan-trai-bai` |
| CMP-10 | GiltList | Nền tảng | lớp CSS `.gilt-list` | `/ve-chung-toi`, `/dich-vu/{id}` |
| CMP-11 | SiteHeader | Điều hướng | `src/components/public/SiteHeader.astro` | Mọi trang công khai |
| CMP-12 | SiteFooter | Điều hướng | `src/components/public/SiteFooter.astro` | Mọi trang công khai |
| CMP-13 | Breadcrumb | Điều hướng | `src/components/public/Breadcrumb.astro` | `/dich-vu/{id}` |
| CMP-14 | NextLinks | Điều hướng | `src/components/public/NextLinks.astro` | `/quy-trinh`, `/thong-diep-vu-tru`, trang lỗi |
| CMP-15 | BookingButton | Điều hướng | `src/components/public/BookingButton.astro` | `/ve-chung-toi`, `/dich-vu/{id}` |
| CMP-16 | ReaderListLink | Điều hướng | `src/components/public/ReaderListLink.astro` | `/`, `/dich-vu`, `/quy-trinh`, `/huong-dan-trai-bai` |
| CMP-17 | AdminNav | Điều hướng | `src/components/admin/AdminNav.astro` (link, render phía server) + `src/components/admin/AdminNavMenu.tsx` (island nút Menu) | Mọi trang `/admin*` |
| CMP-18 | AdminPageHead | Điều hướng | `src/components/admin/AdminPageHead.astro` | Mọi trang `/admin*` |
| CMP-19 | AdminSectionList | Điều hướng | `src/components/admin/AdminSectionList.astro` | `/admin` |
| CMP-20 | PageIntro | Nội dung công khai | `src/components/public/PageIntro.astro` | Mọi trang con công khai |
| CMP-21 | Prose | Nội dung công khai | `src/components/public/Prose.astro` | `/ve-chung-toi`, `/dich-vu/{id}`, `/quy-trinh`, `/huong-dan-trai-bai` |
| CMP-22 | InlineList | Nội dung công khai | `src/components/public/InlineList.astro` | `/ve-chung-toi`, `/dich-vu`, `/dich-vu/{id}` |
| CMP-23 | FactList | Nội dung công khai | `src/components/public/FactList.astro` | `/`, `/ve-chung-toi`, `/dich-vu`, `/dich-vu/{id}` |
| CMP-24 | MoreDetails | Nội dung công khai | `src/components/public/MoreDetails.astro` | `/ve-chung-toi` |
| CMP-25 | HomeHero | Nội dung công khai | phần của `HomeContent.astro` | `/` |
| CMP-26 | ReaderSummary | Nội dung công khai | `src/components/public/ReaderSummary.astro` | `/` |
| CMP-27 | ReaderCard | Nội dung công khai | `src/components/public/ReaderCard.astro` | `/ve-chung-toi` |
| CMP-28 | AboutValues | Nội dung công khai | phần của `AboutContent.astro` | `/ve-chung-toi` |
| CMP-29 | PackageCard | Nội dung công khai | `src/components/public/PackageCard.astro` | `/`, `/dich-vu` |
| CMP-30 | PriceTag | Nội dung công khai | `src/components/public/PriceTag.astro` | `/dich-vu`, `/dich-vu/{id}` |
| CMP-31 | ComingSoon | Nội dung công khai | `src/components/public/ComingSoon.astro` | `/dich-vu`, `/dich-vu/{id}` |
| CMP-32 | ReaderChips | Nội dung công khai | `src/components/public/ReaderChips.astro` | `/dich-vu` |
| CMP-33 | PackageDetail | Nội dung công khai | `src/components/public/PackageDetail.astro` | `/dich-vu/{id}` |
| CMP-34 | PackageKeyFacts | Nội dung công khai | `src/components/public/PackageKeyFacts.astro` | `/dich-vu/{id}` |
| CMP-35 | Deliverables | Nội dung công khai | `src/components/public/Deliverables.astro` | `/dich-vu/{id}` |
| CMP-36 | PackageReaderBlock | Nội dung công khai | `src/components/public/PackageReaderBlock.astro` | `/dich-vu/{id}` |
| CMP-37 | TopicList | Nội dung công khai | `src/components/public/TopicList.astro` | `/`, `/dich-vu`, `/dich-vu/{id}` |
| CMP-38 | ProcessSteps | Nội dung công khai | `src/components/public/ProcessSteps.astro` | `/`, `/quy-trinh`, `/huong-dan-trai-bai` |
| CMP-39 | ReaderChoice | Nội dung công khai | phần của `ProcessContent.astro` | `/`, `/quy-trinh` |
| CMP-40 | Chapter | Nội dung công khai | `src/components/public/Chapter.astro` | `/quy-trinh` |
| CMP-41 | AskMessenger | Nội dung công khai | `src/components/public/AskMessenger.astro` | `/quy-trinh` |
| CMP-42 | StartBlock | Nội dung công khai | phần của `ProcessContent.astro` | `/quy-trinh` |
| CMP-43 | GuideSection | Nội dung công khai | `src/components/public/GuideSection.astro` | `/`, `/huong-dan-trai-bai` |
| CMP-44 | TopicCountList | Nội dung công khai | `src/components/public/TopicCountList.astro` | `/`, `/huong-dan-trai-bai` |
| CMP-45 | GuideAside | Nội dung công khai | phần của trang `huong-dan-trai-bai.astro` | `/huong-dan-trai-bai` |
| CMP-46 | BlessingBlock | Nội dung công khai | `src/components/public/BlessingBlock.astro` + `src/scripts/blessing.ts` | `/`, `/thong-diep-vu-tru` |
| CMP-47 | ErrorPage | Nội dung công khai | `src/components/public/ErrorPage.astro` | `404.astro`, `500.astro` |
| CMP-48 | AudioPlayer | Media | `src/components/public/AudioPlayer.astro` + script nhỏ | `/`, `/ve-chung-toi`, `/dich-vu/{id}` |
| CMP-49 | DeckPhotos | Media | `src/components/public/DeckPhotos.astro` | `/ve-chung-toi` |
| CMP-50 | GuideInfographics | Media | `src/components/public/GuideInfographics.astro` | `/huong-dan-trai-bai` |
| CMP-51 | VideoEmbed | Media | `src/shared/markdown.ts` (markup) + `src/scripts/video.ts` (không có file `.astro`; F26) | `/dich-vu/{id}` (bản mẫu), mọi khối Prose |
| CMP-52 | MediaPicker | Media | `src/components/admin/MediaPicker.tsx` | `/admin/readers/[id]` |
| CMP-53 | PhotoRows | Media | `src/components/admin/PhotoRows.tsx` | `/admin/readers/[id]`, `/admin/catalog`, `/admin/guides/[method]` |
| CMP-54 | MediaLibrary | Media | `src/components/admin/MediaLibrary.tsx` | `/admin/media` |
| CMP-55 | UploadQueue | Media | `src/components/admin/UploadQueue.tsx` | `/admin/media` |
| CMP-56 | EntityForm | Biểu mẫu và quản trị | `src/components/admin/EntityForm.tsx` | Mọi màn hình sửa một bản ghi |
| CMP-57 | TextField | Biểu mẫu và quản trị | `src/components/admin/TextField.tsx` | Mọi form quản trị |
| CMP-58 | SelectField | Biểu mẫu và quản trị | `src/components/admin/SelectField.tsx` | `/admin/readers/[id]`, `/admin/packages/[id]`, `/admin/catalog`, `/admin/history` |
| CMP-59 | NumberField | Biểu mẫu và quản trị | `src/components/admin/NumberField.tsx` | `/admin/packages/[id]` |
| CMP-60 | RangeField | Biểu mẫu và quản trị | `src/components/admin/RangeField.tsx` | `/admin/packages/[id]` |
| CMP-61 | UrlField | Biểu mẫu và quản trị | `src/components/admin/UrlField.tsx` | `/admin/settings` |
| CMP-62 | ChoiceList | Biểu mẫu và quản trị | `src/components/admin/ChoiceList.tsx` | `/admin/readers/[id]`, `/admin/packages/[id]` |
| CMP-63 | EnglishFieldDisclosure | Biểu mẫu và quản trị | `src/components/admin/EnglishFieldDisclosure.tsx` | Mọi trường đa ngôn ngữ |
| CMP-64 | MarkdownEditor | Biểu mẫu và quản trị | `src/components/admin/MarkdownEditor.tsx` | Reader, gói, nội dung chung, hướng dẫn |
| CMP-65 | ListEditor | Biểu mẫu và quản trị | `src/components/admin/ListEditor.tsx` | `/admin/readers/[id]` |
| CMP-66 | ActiveToggle | Biểu mẫu và quản trị | `src/components/admin/ActiveToggle.tsx` | `/admin/readers/[id]`, `/admin/packages/[id]` |
| CMP-67 | SaveBar | Biểu mẫu và quản trị | `src/components/admin/SaveBar.tsx` | Form có thanh lưu, `/admin/readers`, `/admin/packages` |
| CMP-68 | ConfirmDialog | Biểu mẫu và quản trị | `src/components/admin/ConfirmDialog.tsx` | Reader, gói, danh mục, chủ đề, thông điệp, media |
| CMP-69 | DangerZone | Biểu mẫu và quản trị | `src/components/admin/DangerZone.tsx` (dùng trong form Reader và gói) | `/admin/readers/[id]`, `/admin/packages/[id]` |
| CMP-70 | EntityList | Biểu mẫu và quản trị | `src/components/admin/EntityList.tsx` | `/admin/readers`, `/admin/packages` |
| CMP-71 | BlockList | Biểu mẫu và quản trị | `src/components/admin/BlockList.astro` | `/admin/content`, `/admin/guides` |
| CMP-72 | CatalogList | Biểu mẫu và quản trị | `src/components/admin/CatalogList.tsx` | `/admin/catalog`, `/admin/topics` |
| CMP-73 | SegmentedFilter | Biểu mẫu và quản trị | `src/components/admin/SegmentedFilter.tsx` | `/admin/catalog`, `/admin/blessings`, `/admin/media`, `/admin/history` |
| CMP-74 | RuleMessage | Biểu mẫu và quản trị | `src/components/admin/RuleMessage.tsx` (dùng trong `CatalogList`) | `/admin/topics` |
| CMP-75 | BoundaryNote | Biểu mẫu và quản trị | `src/components/admin/BoundaryNote.astro` | `/admin/topics` |
| CMP-76 | MyProfileCard | Biểu mẫu và quản trị | `src/components/admin/MyProfileCard.astro` | `/admin` |
| CMP-77 | BlessingList | Biểu mẫu và quản trị | `src/components/admin/BlessingList.tsx` | `/admin/blessings` |
| CMP-78 | BulkBlessingAdd | Biểu mẫu và quản trị | `src/components/admin/BulkBlessingAdd.tsx` | `/admin/blessings` |
| CMP-79 | AuditLog | Biểu mẫu và quản trị | `src/components/admin/AuditLog.astro` + bộ lọc | `/admin/history` |
| CMP-80 | ListSection | Biểu mẫu và quản trị | lớp CSS bố cục | `/admin/blessings`, `/admin/media` |
| CMP-81 | LoadMore | Biểu mẫu và quản trị | `src/components/admin/LoadMore.tsx` | `/admin/blessings`, `/admin/media`, `/admin/history` |
| CMP-82 | AccessGate | Biểu mẫu và quản trị | `src/components/admin/AccessGate.astro` | Trang chặn 401, 403, 500; 404 quản trị; Cài đặt chung với vai trò reader |
| CMP-83 | Snackbar | Phản hồi | `src/components/admin/Snackbar.tsx` | Mọi trang quản trị |
| CMP-84 | FormNotice | Phản hồi | `src/components/admin/FormNotice.tsx` | Mọi form và danh sách quản trị |
| CMP-85 | LoadError | Phản hồi | phần của `FormNotice` | `/admin/readers`, `/admin/packages`, `/admin/catalog`, `/admin/topics`, `/admin/content`, `/admin/guides`, `/admin/blessings`, `/admin/media`, `/admin/history` |
| CMP-86 | Skeleton | Phản hồi | `src/components/admin/Skeleton.tsx`; công khai trong BlessingBlock | `/`, `/thong-diep-vu-tru`, mọi trang quản trị |
| CMP-87 | EmptyState | Phản hồi | `src/components/public/EmptyState.astro`, `src/components/admin/AdminEmptyState.tsx` | Nhiều trang |
| CMP-88 | RuleNote | Phản hồi | `src/components/public/RuleNote.astro` | `/`, `/huong-dan-trai-bai` |
| CMP-89 | StatusPill và Tag | Phản hồi | lớp CSS quản trị | Nhiều trang quản trị |

## 2. Nền tảng

### CMP-01. PublicLayout

| | |
|---|---|
| File dự kiến | `src/layouts/PublicLayout.astro` (tên trong kế hoạch Foundation) |
| Mục đích | Khung HTML chung của trang công khai: `<html lang="vi">`, `<head>` (title, description, CSS, font), skip link, sprite icon, SiteHeader, `<main id="main">`, SiteFooter |
| Dùng ở | Mọi trang công khai |
| Bản mẫu | [prototype/_template.html](prototype/_template.html) |
| Yêu cầu | F-G01, F-G03, F-G04, NFR-01 |

- **Cấu tạo.** `a.skip-link` → sprite SVG ẩn → SiteHeader (CMP-11) → `<main>` chứa slot → SiteFooter (CMP-12). Trang lỗi có thêm `<meta name="robots" content="noindex">`.
- **Dữ liệu.** `title: string`, `description?: string`, `links: SiteLinks | null` (kế hoạch). `SiteLinks` lấy từ `site_settings`: `booking_form_url`, `fanpage_url`, `messenger_url`, `contact_email`. `links = null` khi trang 500 không đọc được D1. Thêm (mới) `current?: string` để đánh dấu mục điều hướng hiện tại, và `noindex?: boolean`.
- **Trạng thái.** Đang tải: không áp dụng (render phía server). Trống: không áp dụng. Lỗi: `links = null` thì SiteFooter ẩn hàng Messenger, fanpage, email (GĐ, xem CMP-47). Thành công: khung đầy đủ. Tắt: không áp dụng.
- **Responsive.** Không tự đặt bố cục; khoảng lề ngang theo `--gutter` (16–40 px). `html` có `scroll-padding-top: calc(var(--header-h) + 12px)` để anchor `#reader-<id>` không bị header dính che.
- **Truy cập.** Một `<h1>` mỗi trang (do nội dung trang đặt). Skip link hiện khi focus. `[hidden] { display: none !important }` là luật chung, để thuộc tính `hidden` thắng `display` của component.
- **Lớp CSS.** `.skip-link`, `.sr-only`, `.no-scroll` (khoá cuộn khi menu mở).
- **GĐ.** Sprite SVG đặt một lần trong layout, chứa mọi icon và hình tượng dòng chảy. Bản mẫu chép sprite vào từng file; bản thật dùng chung.

### CMP-02. AdminLayout

| | |
|---|---|
| File dự kiến | `src/layouts/AdminLayout.astro` (tên trong system-architecture mục 4.3) |
| Mục đích | Khung mọi trang `/admin*`: thanh trên, menu (CMP-17), vùng nội dung, Snackbar |
| Dùng ở | Mọi trang quản trị |
| Bản mẫu | [prototype/admin/_template.html](prototype/admin/_template.html), [prototype/admin/index.html](prototype/admin/index.html) |
| Yêu cầu | F-AD01, NFR-01, TD-12 |

- **Cấu tạo.** `.admin-bar` (cao 56 px, dính đầu trang): `.brand` gồm `.wordmark` và nhãn `.brand-tag` "Quản trị"; `.bar-user` (`.user-email`, `.user-role`); `.bar-logout` (tới `/cdn-cgi/access/logout`); `.menu-btn`. Dưới đó `.admin-shell` gồm `#admin-nav` và `.admin-main > .page` (hoặc `.page--wide`).
- **Dữ liệu.** `me` từ `GET /api/admin/me`: `admin_users.email`, `display_name`, `role` (`owner` | `reader`), `reader_id`. `current: string` (mục đang mở). `wide?: boolean`.
- **Biến thể.** `.page` rộng tối đa 46rem (form); `.page--wide` 52rem (thư viện media, nhật ký). `body.is-gated`: trang chặn, thanh trên chỉ còn wordmark.
- **Trạng thái.** Đang tải: không áp dụng (render phía server). Trống: không áp dụng. Lỗi: 401, 403, 500 thay cả khung bằng AccessGate (CMP-82). Thành công: khung đầy đủ. Tắt: không áp dụng. Riêng: vai trò `owner` thấy mục Cài đặt chung; vai trò `reader` không thấy mục này và thấy "Hồ sơ của tôi" (F-AD10, TD-12).
- **Responsive.** Dưới 768 px: thanh trên chỉ có wordmark, "Quản trị", nút Menu; email và vai trò nằm ở chân menu. 768–1023 px: email và vai trò lên thanh trên, menu vẫn là sheet. Từ 1024 px: menu thành cột trái 264 px (`--admin-nav-w`) dính khi cuộn, nền trắng; cột nội dung nền `--lilac-50`; Đăng xuất lên thanh trên; nút Menu ẩn. Dưới 390 px wordmark nhỏ lại để vừa 360 px.
- **Truy cập.** Skip link tới `#main`; landmark `header`, `nav`, `main`; link mở tab mới có chữ ẩn "(mở tab mới)".
- **Lớp CSS.** `.admin-bar .admin-bar-row .brand .wordmark .brand-tag .bar-user .user-email .user-role .bar-logout .menu-btn .admin-shell .admin-main .page .page--wide`, `body.is-gated`, `body.has-savebar`.
- **GĐ.** Trang quản trị không trang trí lá bài; vàng chỉ dùng cho nút Lưu chính, icon nhỏ `--gold-700` và vạch mục đang chọn. Token riêng của quản trị (thêm trong admin.css): `--line-strong` (#857C93, viền ô nhập 3,9:1), `--danger-700/50`, `--success-700/50`, `--gold-50`, `--r-field`, `--admin-nav-w`, `--savebar-h`, `--overlay`, `--shadow-bar`, `--shadow-dialog`.

### CMP-03. Section (bố cục khối)

| | |
|---|---|
| File dự kiến | Lớp tiện ích trong `src/styles/global.css`; không tách component |
| Mục đích | Khung một khối nội dung: lề ngang, khoảng cách trên dưới, dải nền lilac, đầu khối |
| Dùng ở | Mọi trang công khai |
| Bản mẫu | [prototype/home.html](prototype/home.html) |
| Yêu cầu | F-G01, F-G02 |

- **Cấu tạo.** `section.section[.band] > .wrap > .section-head (h2.h2 + p.lead)` rồi nội dung.
- **Biến thể.** `.band`: nền `--lilac-50`. Trên `.band`, các khối nền lilac bên trong (`.audio`, `.empty`, `.rule-note`) tự đổi sang nền giấy để không chìm.
- **Trạng thái.** Năm trạng thái chung: không áp dụng (khung tĩnh). Khối có nội dung `NULL` thì server không render cả section.
- **Responsive.** `.wrap` tối đa 72rem, lề `--gutter`; `.section` đệm `--section-y` (56–112 px). `.section-head` tối đa `--measure` (36rem).
- **Lớp CSS.** `.wrap .section .band .section-head .h2 .h3 .value-title .lead .meta .measure`.

### CMP-04. Button

| | |
|---|---|
| File dự kiến | Lớp CSS dùng chung; không tách component (BookingButton, ReaderListLink là component riêng dùng lớp này) |
| Mục đích | Nút chính, nút phụ, nút nguy hiểm |
| Dùng ở | Mọi trang |
| Bản mẫu | [prototype/home.html](prototype/home.html), [prototype/admin/reader-edit.html](prototype/admin/reader-edit.html) |
| Yêu cầu | F-G02, NFR-01 |

- **Biến thể công khai.** `.btn-gold`: nút chính, nền `--gold-500`, chữ mực. Trên trang công khai, nút vàng chỉ dành cho hành động đặt lịch (BookingButton, ReaderListLink) và CTA chính của trang Hướng dẫn. `.btn-outline`: nền giấy, viền mực (Messenger, Thử lại, Tải lại trang). `.btn-sm`: cao 44 px. `.btn-block`: rộng hết cột dưới 600 px, rộng tự nhiên từ 600 px.
- **Biến thể quản trị.** `.btn-gold` chỉ cho nút Lưu chính; `.btn-ink` (nền mực, chữ trắng) cho hành động chính khác (Sửa hồ sơ, Tải lại bản mới nhất, Đã hiểu); `.btn-outline`; `.btn-ghost` (nền trong, gạch chân lilac); `.btn-danger` (viền đỏ); `.btn-danger-solid` (nền `--danger-700`, nút xác nhận xoá); `.btn-text` (nút trông như link trong câu); `.icon-btn` 44×44 (lên, xuống, gỡ), `.icon-btn--danger`.
- **Trạng thái.** Đang tải: chỉ quản trị, `aria-busy="true"` hiện vòng quay trước chữ và đổi chữ ("Đang lưu"). Trống: không áp dụng. Lỗi: không áp dụng (lỗi hiện ở FormNotice). Thành công: không áp dụng. Tắt: `:disabled` hoặc `aria-disabled="true"`, nền `--lilac-100`, chữ `--ink-soft`, con trỏ not-allowed. Riêng: hover `.btn-gold` nền `--gold-400`, active `--gold-600`; `.btn-outline` hover nền `--lilac-50`.
- **Kích thước.** Công khai cao 52 px, quản trị 48 px, `.btn-sm` 44 px; bo `--r-pill`. Chữ 16/600.
- **Truy cập.** Vùng chạm ≥ 44 px. Focus: viền mực 2 px, lệch 3 px. Nút lặp lại trên trang có `aria-label` nêu đối tượng ("Đặt lịch với Mèo").
- **Lớp CSS.** `.btn .btn-gold .btn-outline .btn-sm .btn-block` (public.css); thêm `.btn-ink .btn-ghost .btn-danger .btn-danger-solid .btn-text .icon-btn .icon-btn--danger` (admin.css).

### CMP-05. TextLink

| | |
|---|---|
| File dự kiến | Lớp CSS `.link` |
| Mục đích | Link trong câu hoặc đứng riêng, gạch chân vàng dày 2 px |
| Dùng ở | Mọi trang |
| Bản mẫu | [prototype/ve-chung-toi.html](prototype/ve-chung-toi.html) |
| Yêu cầu | F-G03 |

- **Cấu tạo.** Chữ đậm 500, `text-decoration-color: var(--gold-500)`, dày 2 px, lệch 5 px; hover đổi gạch chân sang mực. Đây là chỗ duy nhất vàng nằm cạnh chữ: vàng là đường kẻ, chữ vẫn màu mực.
- **Trạng thái.** Năm trạng thái chung: không áp dụng. Riêng: hover, focus (viền mực).
- **Truy cập.** Không thêm mũi tên vào cuối chữ link. Mọi link mở tab mới (`target="_blank"`) báo "tab mới" trong tên truy cập: link không có `aria-label` thêm chữ ẩn `<span class="sr-only"> (mở ở tab mới)</span>`; link có `aria-label` nối " (mở ở tab mới)" vào cuối nhãn (vd. "Liên hệ qua Messenger để hỏi giá gói Tarot chuyên sâu (mở ở tab mới)"). Icon `i-external` chỉ thêm khi link chưa có icon riêng (BookingButton, ảnh gốc, video); nút Messenger giữ icon `i-chat`.
- **Vùng chạm.** Link nằm trong câu được thấp hơn 44 px (DS-71). Link đứng riêng (một mình một dòng, trong hàng link nhảy, cạnh nút) là `inline-flex` cao tối thiểu 44 px (DS-70): `.hero-actions .link`, `.reader-more`, `.about-more .link`, `.guides-more .link`, `.page-intro-links .link`, `.choose-links .link`, `.start-actions .link`, `.after-links .link`, `.guide-aside-actions .link`, `.empty .link`, `.video-link .link`, `.preader-profile a`. Ở bản thật, link đứng riêng mang thêm lớp `.link--standalone` (`src/styles/public.css`; vd. HomeContent, PageIntro, ProcessContent, PackageDetail, EmptyState, `.reader-more`).
- **Lớp CSS.** `.link`, `.link--standalone` (link đứng riêng, vùng chạm 44 px); trong Markdown là `.prose a` (cùng kiểu).

### CMP-06. Icon

| | |
|---|---|
| File dự kiến | `src/components/public/Icon.astro` (đề xuất) đọc symbol trong sprite của layout; quản trị dùng sprite riêng trong AdminLayout |
| Mục đích | Icon nét 24 px và hình tượng dòng chảy làm ảnh tạm |
| Dùng ở | Mọi trang |
| Bản mẫu | sprite trong [prototype/_template.html](prototype/_template.html) và [prototype/admin/_template.html](prototype/admin/_template.html) |

- **Bộ icon công khai.** `i-menu i-close i-play i-pause i-chevron-right i-chevron-down i-chat i-page i-mail i-external i-boundary i-info i-wave i-spread`. Hình tượng: `art-greek`, `art-egyptian`, `art-chinese` (theo dòng chảy), `art-tarot` (ba lá xoè), `ph-deck` (ảnh tạm bộ bài).
- **Bộ icon quản trị (41 symbol).** `i-menu i-close i-chevron-right i-chevron-left i-chevron-down i-arrow-up i-arrow-down i-user i-tag i-layers i-list i-book i-page i-quote i-image i-music i-settings i-history i-logout i-external i-check i-dot i-alert i-info i-plus i-trash i-upload i-play i-pause i-lock i-link i-copy i-refresh i-eye i-home i-pencil i-reorder i-boundary` và ba hình tượng dòng chảy.
- **Dữ liệu.** `name: string`, `size?: 16 | 20 | 24`, `label?: string` (có label thì `role="img"`, không có thì `aria-hidden="true"`).
- **Trạng thái.** Năm trạng thái chung: không áp dụng.
- **Quy tắc.** Icon trang trí luôn `aria-hidden`. Icon nhỏ cạnh chữ dùng `--gold-700` (5:1 trên nền trắng); không dùng `--gold-500` cho icon mang nghĩa. Không có sao, trăng, tia lấp lánh.
- **Lớp CSS.** `.icon` (24 px), `.icon-lg` (quản trị).

### CMP-07. TarotFrame

| | |
|---|---|
| File dự kiến | `src/components/public/TarotFrame.astro` |
| Mục đích | Lá bài 7:12 viền vàng hai lớp, khung cho ảnh đại diện Reader và các lá trang trí |
| Dùng ở | `/` (ba lá ở hero, ReaderSummary), `/ve-chung-toi` (ReaderCard), `/dich-vu/{id}` (PackageReaderBlock), trang lỗi (CardBack) |
| Bản mẫu | [prototype/ve-chung-toi.html#reader-meo](prototype/ve-chung-toi.html#reader-meo) |
| Yêu cầu | F-A03, BR-13, Q-M15 |

- **Cấu tạo.** `.tcard` (viền `--gold-500`, bo `--r-card`, đệm 7 px) có `::before` là viền trong `--gold-300` cách 3 px; `.tcard-art` (nền `--lilac-200`, bo `--r-card-inner`) chứa ảnh; tuỳ chọn `.tcard-cap` (`.tcard-name`, `.tcard-lineage`).
- **Dữ liệu.** `image: ImageView | null` (`readers.thumbnail_id` → `media`; URL ghép từ `MEDIA_BASE_URL` + `r2_key`, kèm `width`, `height`), `alt: string` ("Ảnh đại diện của <tên>", khoá i18n `reader.thumbnailAlt`), `lineageId` để chọn hình tượng tạm, `caption?: { name, lineage }`, `lazy?: boolean`.
- **Biến thể.** Có chú thích (hero Trang chủ) / `.tcard--art-only` (chỉ ảnh). Kích thước do component cha đặt qua `width`.
- **Trạng thái.** Đang tải: không áp dụng (ảnh có `width`/`height` nên không nhảy bố cục). Trống: không có ảnh thì hiện hình tượng dòng chảy (`art-*`) trên nền lilac; theo VAL-13, Reader đang hiện luôn có ảnh nên trường hợp này chỉ gặp ở bản mẫu. Lỗi: ảnh không tải được thì trình duyệt để trống khung lilac (không thiết kế thêm). Thành công: ảnh cắt giữa, lấp khung. Tắt: không áp dụng.
- **Truy cập.** Ảnh có `alt` nêu tên Reader; lá trang trí `aria-hidden`. Ảnh đầu tiên của trang không `loading="lazy"`.
- **Lớp CSS.** `.tcard .tcard-art .tcard-cap .tcard-name .tcard-lineage .tcard--art-only`. Bóng `--shadow-lying` hoặc `--shadow-lifted` chỉ đặt trên lá bài.

### CMP-08. CardBack

| | |
|---|---|
| File dự kiến | `src/components/public/CardBack.astro` |
| Mục đích | Mặt lưng lá bài (lá úp): nền lilac, viền vàng nhạt bên trong, hai hình thoi lồng nhau |
| Dùng ở | Trang lỗi 404, 500 |
| Bản mẫu | [prototype/loi.html](prototype/loi.html) |

- **Cấu tạo.** `.tcard.tcard--art-only > .tcard-art.cback > .cback-face`. Hình thoi vẽ bằng `::before` (viền `--gold-700`) và `::after` (lõi `--gold-500`).
- **Trạng thái.** Năm trạng thái chung: không áp dụng (tĩnh, trang trí).
- **Truy cập.** `aria-hidden="true"`.
- **Ghi chú.** Dùng lại được cho trạng thái trống khác. Trên trang lỗi lá nghiêng -4°, không có hiệu ứng.

### CMP-09. MiniCard

| | |
|---|---|
| File dự kiến | `src/components/public/MiniCard.astro` |
| Mục đích | Lá bài nhỏ mang một con số: số bước, số thứ tự cách bốc bài, hai đầu dải 0–77, ví dụ số đã chọn |
| Dùng ở | `/`, `/quy-trinh`, `/huong-dan-trai-bai` |
| Bản mẫu | [prototype/huong-dan-trai-bai.html#tarot](prototype/huong-dan-trai-bai.html#tarot) |
| Yêu cầu | F-P01, F-D02, F-D03 |

- **Cấu tạo.** Khung cao 56 px, rộng tối thiểu 34 px và nới theo số hai chữ số; viền `--gold-500`, bo `--r-mini`; số Fraunces 21 px màu `--gold-700`.
- **Dữ liệu.** `value: string | number`, `shadow?: boolean`.
- **Trạng thái.** Năm trạng thái chung: không áp dụng (tĩnh).
- **Truy cập.** Luôn `aria-hidden`; nghĩa của số đọc bằng chữ ẩn đi kèm ("Bước 1:", "Cách 2:").
- **Lớp CSS.** `.mini-card` và `.step-no` dùng chung một luật.

### CMP-10. GiltList

| | |
|---|---|
| File dự kiến | Lớp CSS `.gilt-list`; dùng trên `<ul>` của ReaderCard và PackageReaderBlock |
| Mục đích | Ngăn các mục lớn bằng hai đường mạ vàng (vàng đậm ngoài, vàng nhạt trong, cách 3 px), như viền lá bài, thay cho hộp bo tròn |
| Dùng ở | `/ve-chung-toi`, `/dich-vu/{id}` |
| Bản mẫu | [prototype/ve-chung-toi.html#reader](prototype/ve-chung-toi.html#reader) |

- **Dữ liệu.** Biến CSS `--gilt-gap` (mặc định `--sp-8`).
- **Trạng thái.** Năm trạng thái chung: không áp dụng. Mục bị ẩn không để lại đường kẻ thừa vì kẻ đặt trên `li + li`.

## 3. Điều hướng

### CMP-11. SiteHeader

| | |
|---|---|
| File dự kiến | `src/components/public/SiteHeader.astro` (tên trong kế hoạch) |
| Mục đích | Thanh đầu trang dính: wordmark, menu máy tính, nút Menu và sheet menu điện thoại |
| Dùng ở | Mọi trang công khai |
| Bản mẫu | [prototype/_template.html](prototype/_template.html) |
| Yêu cầu | F-G03, F-G08, Q-A03 |

- **Cấu tạo.** `.site-header > .wrap.header-row`: `.wordmark` (logo chữ, không logo đồ hoạ, Q-M15) trỏ `/`; `nav.nav-desktop` với 5 mục; `button.menu-btn` (icon `i-menu`/`i-close`, chữ "Menu"). `nav.nav-sheet` toàn màn hình dưới header: các `a.nav-item` chữ Fraunces 24 px, cao 60 px, chevron `--gold-700`; chân sheet `.nav-sheet-foot` có nút Messenger.
- **Dữ liệu.** `current: string` (đường dẫn hiện tại), `messengerUrl: string | null` (`site_settings.messenger_url`). Năm mục cố định: `/ve-chung-toi` (Về chúng tôi), `/dich-vu` (Gói dịch vụ), `/quy-trinh` (nhãn "Cách đăng ký"), `/huong-dan-trai-bai`, `/thong-diep-vu-tru`; wordmark trỏ về `/` nên Trang chủ không có mục riêng (F52).
- **Trạng thái.** Đang tải, Trống, Lỗi, Thành công: không áp dụng. Tắt: không áp dụng. Riêng: menu mở/đóng (`aria-expanded`), mục hiện tại (`aria-current="page"` ở đúng trang, `aria-current="true"` ở trang con như `/dich-vu/{id}`) có gạch vàng đậm `--gold-700` (menu máy tính; rê chuột là gạch `--gold-500`, nên hai trạng thái khác nhau và gạch mục hiện tại đạt 3:1) hoặc vạch vàng trái (sheet). `messenger_url` NULL thì ẩn nút Messenger trong sheet.
- **Responsive.** Dưới 1024 px: nút Menu và sheet; từ 1024 px: menu ngang, nút Menu ẩn. Header cao `--header-h` 56 px, nền trắng 95% có làm mờ nền (ngoại lệ duy nhất cho độ trong).
- **Truy cập.** Hai `nav` cùng nhãn "Điều hướng chính"; nút Menu có `aria-expanded`, `aria-controls`; Esc đóng sheet; mở sheet thì khoá cuộn `body`. Hiệu ứng mở sheet tắt khi `prefers-reduced-motion`. Link menu ngang trong bản mẫu cao khoảng 39 px; nâng lên 44 px khi làm thật (DS-72).
- **Lớp CSS.** `.site-header .header-row .wordmark .nav-desktop .menu-btn .nav-sheet .nav-item .nav-sheet-foot`.

### CMP-12. SiteFooter

| | |
|---|---|
| File dự kiến | `src/components/public/SiteFooter.astro` (tên trong kế hoạch) |
| Mục đích | Chân trang: wordmark lớn, lời mời hỏi qua Messenger, điều hướng, liên hệ |
| Dùng ở | Mọi trang công khai |
| Bản mẫu | [prototype/_template.html](prototype/_template.html) |
| Yêu cầu | F-G04, F-G08, Q-A02, Q-A03 |

- **Cấu tạo.** Mép trên hai đường vàng (`--gold-500` và `--gold-300`). `.footer-grid`: `.footer-brand` (`.wordmark` cỡ lớn, đặt trong `<style>` của SiteFooter; bản mẫu dùng `.wordmark--lg`), `.footer-ask` (câu hỏi + nút Messenger `.btn-outline`), `nav.footer-nav`, `.footer-contact` (fanpage, email; icon `--gold-700`), `.footer-fine`.
- **Dữ liệu.** `links: SiteLinks` (`fanpage_url`, `messenger_url`, `contact_email`).
- **Trạng thái.** Đang tải: không áp dụng. Trống: từng link NULL thì ẩn dòng đó; cả ba NULL thì ẩn `.footer-ask` và `.footer-contact`. Lỗi: `links = null` (trang 500) thì ẩn mọi link liên hệ. Thành công: đủ cột. Tắt: không áp dụng.
- **Responsive.** Một cột dưới 768 px; 768 px: lưới 1.4fr/1fr/1fr, `.footer-ask` xuống hàng 2; từ 1024 px: bốn cột.
- **Truy cập.** `nav` nhãn "Chân trang"; mục hiện tại `aria-current` in đậm. Link ngoài mở tab mới, `rel="noopener"`. Link chân trang trong bản mẫu cao 36 px; nâng lên 44 px khi làm thật (DS-72).
- **Lớp CSS.** `.site-footer .footer-grid .footer-brand .wordmark .footer-ask .footer-nav .footer-contact .footer-fine` (bản mẫu: `.wordmark--lg`).

### CMP-13. Breadcrumb

| | |
|---|---|
| File dự kiến | `src/components/public/Breadcrumb.astro` |
| Mục đích | Đường quay về mục cha: "Gói dịch vụ > <tên gói>" |
| Dùng ở | `/dich-vu/{id}` |
| Bản mẫu | [prototype/dich-vu-goi.html](prototype/dich-vu-goi.html) |
| Yêu cầu | F-S02, F-G03 |

- **Dữ liệu.** `items: { label: string; href?: string }[]`; mục cuối không có `href`.
- **Trạng thái.** Năm trạng thái chung: không áp dụng.
- **Responsive.** Một hàng, xuống dòng khi tên gói dài.
- **Truy cập.** `nav aria-label="Vị trí trang"`, `<ol>`; mục cuối `aria-current="page"` màu `--ink-soft`; chevron `aria-hidden`; link cao 44 px.
- **Lớp CSS.** `.crumbs`.

### CMP-14. NextLinks

| | |
|---|---|
| File dự kiến | `src/components/public/NextLinks.astro` |
| Mục đích | Hàng link đi tiếp sang trang khác, cùng dáng hàng trong bảng giá: tiêu đề Fraunces, một dòng mô tả, chevron |
| Dùng ở | `/quy-trinh` (bước kết nối năng lượng), `/thong-diep-vu-tru`, trang lỗi |
| Bản mẫu | [prototype/thong-diep-vu-tru.html](prototype/thong-diep-vu-tru.html), [prototype/quy-trinh.html#ket-noi](prototype/quy-trinh.html#ket-noi) |
| Yêu cầu | F-P04, F-U01 |

- **Cấu tạo.** `ul.next-list` (kẻ vàng phía trên) > `li > a.next-row` (`.next-title`, `.next-desc`, `svg.chev`). Kẻ lilac giữa các hàng đặt trên `li + li`.
- **Dữ liệu.** `items: { title: string; desc?: string; href: string; icon?: string; external?: boolean }[]`.
- **Biến thể.** `.next-row--icon`: có icon `--gold-700` đầu hàng (trang Quy trình). Link ra ngoài (Messenger) dùng `i-external` thay chevron, mở tab mới.
- **Trạng thái.** Đang tải, Lỗi, Thành công, Tắt: không áp dụng. Trống: mục có link NULL (Messenger) thì không render hàng đó; không còn hàng nào thì không render component. Riêng: hover gạch chân vàng tiêu đề, chevron dịch 3 px; focus viền mực.
- **Truy cập.** Mỗi hàng là một link cao ≥ 64 px, tên link gồm tiêu đề và mô tả; trang lỗi bọc trong `nav aria-label="Đi tiếp"`.
- **Lớp CSS.** `.next-list .next-row .next-row--icon .next-title .next-desc .chev`.
- **Ghi chú.** Gộp từ GoList của trang Quy trình và hai bản chép ở trang Thông điệp và trang lỗi.

### CMP-15. BookingButton

| | |
|---|---|
| File dự kiến | `src/components/public/BookingButton.astro` (tên trong kế hoạch) |
| Mục đích | Nút "Đặt lịch" mở Google Form chung ở tab mới, không điền sẵn |
| Dùng ở | `/ve-chung-toi` (mỗi ReaderCard), `/dich-vu/{id}` (mỗi PackageReaderBlock) |
| Bản mẫu | [prototype/ve-chung-toi.html#reader-meo](prototype/ve-chung-toi.html#reader-meo), [prototype/dich-vu-goi.html](prototype/dich-vu-goi.html) |
| Yêu cầu | F-A06, F-S03, Q-M22, VAL-23, INT-03, system-architecture mục 5.6 |

- **Cấu tạo.** `.booking > a.btn.btn-gold.btn-block` (chữ "Đặt lịch" + icon `i-external`). Chỉ có nút, không có dòng chữ phụ bên dưới.
- **Dữ liệu.** `href: string` = `site_settings.booking_form_url` (kế hoạch). Thêm (kế hoạch Task 11 đã thêm): `readerName: string`, `packageName?: string`, chỉ dùng cho `aria-label`.
- **Biến thể.** Thẻ Reader và trang gói chỉ khác `aria-label` (trang gói nêu thêm tên gói). Dòng phụ dưới nút ("Form đăng ký dùng chung cho cả nhóm. Bạn chọn <tên> ngay trong form.") đã bỏ: DS-126, GĐ · Bỏ (02/12/2026).
- **Trạng thái.** Đang tải: không áp dụng. Trống: không áp dụng (link form là trường bắt buộc, VAL-23). Lỗi: không áp dụng (website không kiểm tra form còn mở; form đóng là EX-20, khách tự xử lý). Thành công: mở form ở tab mới. Tắt: không có trạng thái tắt; gói không có Reader (EX-10) thì không render nút.
- **Responsive.** Rộng hết cột dưới 600 px; từ 600 px rộng theo nội dung, tối thiểu 12rem.
- **Truy cập.** Chữ hiển thị đúng "Đặt lịch" (test của kế hoạch so khớp chữ này). `aria-label` bắt đầu bằng chữ hiển thị: "Đặt lịch với Mèo (mở form đăng ký ở tab mới)", trên trang gói "Đặt lịch với Mèo, gói Tarot basic (mở form đăng ký ở tab mới)". `target="_blank" rel="noopener"`.
- **Lớp CSS.** `.booking` (giữ vì là vùng lưới của `.rcard` và `.preader`), `.btn.btn-gold.btn-block`, `.i-external`.

### CMP-16. ReaderListLink

| | |
|---|---|
| File dự kiến | `src/components/public/ReaderListLink.astro` (tên trong kế hoạch) |
| Mục đích | Nút đặt lịch ở trang không gắn với một Reader, dẫn tới danh sách Reader `/ve-chung-toi#reader` |
| Dùng ở | `/` (hero, khối quy trình), `/dich-vu` (khối cuối), `/quy-trinh` (khối các bước, StartBlock), `/huong-dan-trai-bai` (dạng link trong GuideAside) |
| Bản mẫu | [prototype/home.html](prototype/home.html), [prototype/quy-trinh.html#bat-dau](prototype/quy-trinh.html#bat-dau) |
| Yêu cầu | Q-M22, F-H04, F-P01 |

- **Cấu tạo.** `a.btn.btn-gold.btn-block href="/ve-chung-toi#reader"`, chữ "Chọn Reader và đặt lịch". Trên trang Hướng dẫn dùng dạng `.link` (CTA vàng của trang đó là "Xem cách đăng ký").
- **Dữ liệu.** `variant?: 'button' | 'link'` (mới). Không nhận `bookingFormUrl`: test của kế hoạch chứng minh Trang chủ không dùng link form.
- **Trạng thái.** Năm trạng thái chung: không áp dụng (link nội bộ cố định).
- **Truy cập.** Link nội bộ, cùng tab.
- **GĐ · đã duyệt nội bộ 02/12/2026** (DS-122). Nhãn thống nhất "Chọn Reader và đặt lịch" ở mọi trang. Kế hoạch Foundation đã sửa khoá i18n `booking.readerListCta` và test `ReaderListLink` theo nhãn này (mục 10).

### CMP-17. AdminNav

| | |
|---|---|
| File dự kiến | `src/components/admin/AdminNav.astro` (danh sách link, render phía server) + `src/components/admin/AdminNavMenu.tsx` (island nhỏ cho nút Menu) |
| Mục đích | Menu các mục quản trị |
| Dùng ở | Mọi trang quản trị |
| Bản mẫu | [prototype/admin/index.html](prototype/admin/index.html) |
| Yêu cầu | F-AD01 đến F-AD07, F-AD10, TR-18, system-architecture mục 4.4 |

- **Cấu tạo.** Một `nav#admin-nav.admin-nav` duy nhất. Mục "Trang đầu" (`i-home`), "Hồ sơ của tôi" (chỉ vai trò reader), rồi ba nhóm (`.nav-group-title`): **Reader và gói** (Reader, Gói dịch vụ, Danh mục), **Nội dung trang** (Chủ đề, Hướng dẫn trải bài, Nội dung chung, Thông điệp vũ trụ), **Tệp và hệ thống** (Thư viện ảnh và audio, Cài đặt chung [owner], Nhật ký thay đổi). Chân menu `.nav-foot`: `.nav-user` (email, vai trò; chỉ dưới 768 px), "Xem website" (tab mới), "Đăng xuất".
- **Dữ liệu.** `current: string`, `role: 'owner' | 'reader'`, `readerId: string | null` (`admin_users.reader_id`).
- **Trạng thái.** Đang tải, Trống, Lỗi, Thành công: không áp dụng. Tắt: không áp dụng (không có mục bị tắt; mục không có quyền thì không render). Riêng: mục hiện tại nền `--lilac-100` và vạch vàng trái; sheet mở/đóng.
- **Responsive.** Sheet toàn màn hình dưới 1024 px; sidebar 264 px dính từ 1024 px.
- **Truy cập.** `aria-current="page"`; nút Menu `aria-expanded`, `aria-controls`; mở sheet thì focus vào link đầu, Esc đóng, khoá cuộn `body`.
- **Lớp CSS.** `.admin-nav .is-open .nav-group-title .nav-list .nav-link .nav-foot .nav-user`; thuộc tính `data-owner-only`, `data-reader-only`.

### CMP-18. AdminPageHead

| | |
|---|---|
| File dự kiến | `src/components/admin/AdminPageHead.astro` |
| Mục đích | Đầu mỗi trang quản trị: link quay lại, `<h1>`, câu dẫn, dòng "Lưu lần cuối ... bởi ..." |
| Dùng ở | Mọi trang quản trị |
| Bản mẫu | [prototype/admin/reader-edit.html](prototype/admin/reader-edit.html) |

- **Dữ liệu.** `title`, `lead?`, `back?: { label, href }`, `lastSaved?: { at: string; by: string }` (dòng mới nhất của `audit_log` cho bản ghi: `occurred_at` đổi sang giờ Việt Nam, `actor_email` → `admin_users.display_name`).
- **Trạng thái.** Năm trạng thái chung: không áp dụng. Bản ghi mới (chưa lưu) không có dòng lưu lần cuối.
- **Lớp CSS.** `.page-head .back .page-title .page-lead`; chân trang `.page-foot .page-note`.
- **Vấn đề mở.** Nhãn link quay lại chưa cùng quy ước ("Danh sách Reader", "Danh sách gói" so với "Nội dung chung", "Hướng dẫn trải bài").

### CMP-19. AdminSectionList

| | |
|---|---|
| File dự kiến | `src/components/admin/AdminSectionList.astro` |
| Mục đích | Danh sách các mục quản trị ở `/admin`, mỗi mục một dòng có mô tả |
| Dùng ở | `/admin` |
| Bản mẫu | [prototype/admin/index.html](prototype/admin/index.html) |
| Yêu cầu | F-AD01, F-AD10 |

- **Cấu tạo.** `.sections > section.sec-group (h2.sec-group-title + ul.sec-list > li > a.sec-link (.sec-icon, .sec-text > .sec-title + .sec-desc, .tag))`. Ba nhóm như AdminNav; Cài đặt chung có thẻ "Chỉ chủ dự án".
- **Dữ liệu.** `role`.
- **Trạng thái.** Năm trạng thái chung: không áp dụng. Riêng: vai trò reader không thấy Cài đặt chung; hover gạch chân vàng tiêu đề.
- **Truy cập.** Mỗi nhóm là `section` có `h2`; cả dòng là một link cao ≥ 72 px.

## 4. Nội dung công khai

### CMP-20. PageIntro

| | |
|---|---|
| File dự kiến | `src/components/public/PageIntro.astro` |
| Mục đích | Khối tiêu đề đầu trang con: `<h1>` duy nhất, câu dẫn, link nhảy trong trang; mép dưới hai đường mạ vàng |
| Dùng ở | `/ve-chung-toi`, `/dich-vu`, `/dich-vu/{id}` (biến thể gói, CMP-33), `/quy-trinh`, `/huong-dan-trai-bai`. `/thong-diep-vu-tru` và trang lỗi chỉ dùng lại `.page-title`, `.page-lead`, không có khung |
| Bản mẫu | [prototype/ve-chung-toi.html](prototype/ve-chung-toi.html) |
| Yêu cầu | F-G03 |

- **Cấu tạo.** `section.page-intro > .wrap > h1.page-title + p.page-lead + p.page-intro-links (a.link)`.
- **Dữ liệu.** `title: string`, `lead?: string` (chuỗi i18n), `links?: { label: string; href: string; contentKey?: string }[]`.
- **Trạng thái.** Đang tải, Lỗi, Thành công, Tắt: không áp dụng. Trống: link nhảy tới mục đang NULL thì ẩn (`contentKey` là khoá `site_content` của mục đó); còn dưới hai link thì bỏ cả hàng (trang Hướng dẫn).
- **Responsive.** `h1` Fraunces 340, cỡ clamp 36–56 px; câu dẫn 18 px, rộng tối đa `--measure`. Đệm trên 48 px, 64 px từ 1024 px.
- **Truy cập.** `h1` có `id`; `section aria-labelledby` trỏ tới `h1`.
- **Lớp CSS.** `.page-intro .page-title .page-lead .page-intro-links`.

### CMP-21. Prose

| | |
|---|---|
| File dự kiến | `src/components/public/Prose.astro` (nhận HTML đã render từ Markdown bằng `markdown-it`, HTML thô tắt, TD-10) |
| Mục đích | Hiển thị nội dung Markdown do admin nhập |
| Dùng ở | Sứ mệnh, triết lý, mô tả dài Reader (`/ve-chung-toi`), mô tả gói (`/dich-vu/{id}`), các mục Quy trình, phần hướng dẫn |
| Bản mẫu | [prototype/ve-chung-toi.html](prototype/ve-chung-toi.html), [prototype/quy-trinh.html#thanh-toan](prototype/quy-trinh.html#thanh-toan) |
| Yêu cầu | F-A01, F-A02, F-A04, F-S02, F-P01 đến F-P05 |

- **Dữ liệu.** `html: string | null` (từ `site_content.value`, `readers.full_bio`, `packages.description`, `draw_guides.*`), `variant?: 'default' | 'lead' | 'policy'`.
- **Biến thể.** `.prose--lead` chữ 18 px. `.prose.policy` (PolicyLedger, dùng cho `payment_summary`): đoạn mở 18 px, mỗi dòng danh sách dạng `- **Nhãn:** câu` thành một hàng kẻ lilac; chữ đậm đầu dòng là cột nhãn 14 px `--ink-soft` (nằm trên câu dưới 600 px, thành cột trái 8.5rem từ 600 px).
- **Trạng thái.** Đang tải, Lỗi, Thành công, Tắt: không áp dụng. Trống: `html = null` thì không render khối và ẩn cả tiêu đề phần.
- **Responsive.** Rộng tối đa `--measure`. Marker danh sách `--gold-700`; `h3`, `h4`, `h5` Fraunces 21 px. `#`, `##` thành `h3`, từ `###` thành `h4`; riêng mô tả dài trong ReaderCard (dưới tên Reader `h3`) lùi một cấp: `h4`, `h5` (`headingBase: 4`).
- **Truy cập.** Nội dung là HTML ngữ nghĩa từ Markdown; link trong nội dung dùng kiểu TextLink.
- **Link tự nhận.** Link http(s) viết trần và địa chỉ email viết trần (vd. `abc@gmail.com`) tự thành link; email thành link `mailto:` (`linkify` của `markdown-it`, giữ `fuzzyEmail`; phán quyết của controller khi review toàn nhánh, 08/12/2026).
- **Lớp CSS.** `.prose .prose--lead .policy`.
- **ĐX.** Định dạng seed của `payment_summary` thành danh sách có nhãn (`- **Hạn thanh toán:** ...`, `- **Hoàn tiền:** ...`) để hiện như sổ quy định; câu quy định giữ nguyên văn Q-M08. Seed trong kế hoạch hiện là hai đoạn văn. Nếu không duyệt, `.policy` vẫn hiện Markdown thường đúng.

### CMP-22. InlineList

| | |
|---|---|
| File dự kiến | `src/components/public/InlineList.astro` |
| Mục đích | Danh sách ngắn trên một dòng, ngăn bằng dấu phẩy chèn bằng CSS, vẫn là `<ul>` cho trình đọc màn hình |
| Dùng ở | Công cụ, đối tượng phù hợp (ReaderCard, PackageReaderBlock), kết quả nhận được (PackageCard) |
| Bản mẫu | [prototype/ve-chung-toi.html#reader-meo](prototype/ve-chung-toi.html#reader-meo) |

- **Dữ liệu.** `items: string[]` (vd. `reader_tools` → `tools.name`; `readers.suited_audience`).
- **Trạng thái.** Năm trạng thái chung: không áp dụng, trừ Trống: danh sách rỗng thì component cha bỏ cả dòng `dt`/`dd`, không in tiêu đề rỗng.
- **Lớp CSS.** `.inline-list`.

### CMP-23. FactList

| | |
|---|---|
| File dự kiến | `src/components/public/FactList.astro` |
| Mục đích | Sổ thông tin nhanh dạng `dl`: nhãn nhỏ màu `--ink-soft`, giá trị chữ thường, kẻ lilac giữa các hàng |
| Dùng ở | Thông tin nhanh của Reader (Công cụ, Sở trường, Phù hợp với) ở `/ve-chung-toi` và `/dich-vu/{id}` |
| Bản mẫu | [prototype/ve-chung-toi.html#reader-meo](prototype/ve-chung-toi.html#reader-meo) |

- **Dữ liệu.** `rows: { label: string; value: string | string[] }[]`; giá trị mảng render bằng InlineList.
- **Biến thể.** `.facts` (kẻ hàng; nhãn và giá trị thành hai cột 9.5rem từ 600 px; trong thẻ Reader 7.5rem); `.kv` (bản gọn không kẻ, dùng trong ReaderSummary).
- **Trạng thái.** Năm trạng thái chung: không áp dụng, trừ Trống: hàng có giá trị rỗng thì bỏ hàng.
- **Lớp CSS.** `.facts`, `.kv`.
- **GĐ.** Thứ tự thông tin nhanh của Reader thống nhất ở mọi trang: Công cụ, Sở trường, Phù hợp với.
- **Không dùng cho quy định.** Khối kết quả và quy định ở `/` và `/dich-vu` không còn là FactList viết cứng: hai trang render cùng khoá `site_content.result_delivery` (Prose) và `payment_summary` (Prose `.policy`) như `/quy-trinh`, bọc trong `.terms`, để quy định huỷ và hoàn tiền chỉ có một nguồn (Q-M08).

### CMP-24. MoreDetails

| | |
|---|---|
| File dự kiến | `src/components/public/MoreDetails.astro` |
| Mục đích | Nút mở rộng "Chi tiết" bằng `<details>`/`<summary>` |
| Dùng ở | ReaderCard (`/ve-chung-toi`); dùng lại được ở trang gói |
| Bản mẫu | [prototype/ve-chung-toi.html#reader-meo](prototype/ve-chung-toi.html#reader-meo) |
| Yêu cầu | F-A04, F-G06, BR-13 |

- **Cấu tạo.** `details.more > summary (span.more-closed "Chi tiết", span.more-open "Thu gọn", svg chevron) + div.more-body`. Trong thân dùng `.sub-block` (`h4.sub-title` + nội dung).
- **Dữ liệu.** `subject: string` (tên Reader cho chữ ẩn), `open?: boolean`, slot nội dung.
- **Trạng thái.** Đang tải, Trống, Lỗi, Thành công: không áp dụng. Tắt: không áp dụng. Riêng: đóng (chevron xuống) / mở (chữ đổi "Thu gọn", chevron xoay 180°, thân hiện dần 0,3 s, tắt khi `prefers-reduced-motion`); hover gạch chân vàng; mở tự động khi URL có anchor trùng `id` của `<details>` (xem mục 9).
- **Responsive.** Cao 52 px, kẻ lilac trên và dưới, rộng hết cột.
- **Truy cập.** Chữ ẩn " về Mèo" / " phần chi tiết về Mèo" để ba nút trên trang không trùng tên. Không có JS vẫn mở được.
- **Lớp CSS.** `.more .more-closed .more-open .more-body .sub-block .sub-title`.
- **GĐ · đã duyệt nội bộ 02/12/2026** (DS-125). "Chi tiết" viết hoa đầu câu (brief viết thường), mở ra đổi thành "Thu gọn". Kế hoạch đã đổi khoá `reader.details` thành "Chi tiết", thêm `reader.collapse` "Thu gọn" cùng chữ ẩn `reader.detailsHidden`, `reader.collapseHidden`, và sửa test chữ trong `summary`.

### CMP-25. HomeHero

| | |
|---|---|
| File dự kiến | Phần của `src/components/public/HomeContent.astro` (kế hoạch) |
| Mục đích | Khối mở đầu Trang chủ: tagline, câu dẫn, ba lá bài xoè (ba Reader), ReaderListLink. Đây là "khoảnh khắc đậm" duy nhất của website |
| Dùng ở | `/` |
| Bản mẫu | [prototype/home.html](prototype/home.html) |
| Yêu cầu | F-H01, Q-M15 |

- **Cấu tạo.** `.hero > .wrap.hero-grid`: `.hero-copy` (`h1.tagline` mỗi dòng một `span` khối, thụt treo 0,9em như bản mẫu; `p.hero-lead`), `.spread-wrap > .spread` (ba TarotFrame có chú thích, nghiêng -7°/0°/7°, bóng `--shadow-lifted`), `.hero-actions` (ReaderListLink + link phụ).
- **Dữ liệu.** `taglineLines: string[] | null` (`site_content.tagline`, chữ thường như ô nhập của trang quản trị, không render Markdown để `h1` không chứa khối; mỗi dòng có chữ là một phần tử, bỏ dòng trống); ba lá lấy từ Reader đang hiện theo `readers.sort_order` (tên, `lineages.name`, ảnh); mỗi lá link tới `/ve-chung-toi#reader-<id>`.
- **Trạng thái.** Đang tải, Lỗi, Tắt: không áp dụng. Trống: `tagline` NULL thì dùng chuỗi i18n mặc định (GĐ) hoặc ẩn `h1` phụ; không có Reader thì bỏ `.spread-wrap`, `.hero-grid[data-readers="0"]` thành một cột (chữ rồi nút). Thành công: hiệu ứng chia bài 0,7 s, lá sau trễ 110 ms; tắt hoàn toàn khi `prefers-reduced-motion`. Riêng: số lá theo số Reader đang bật, tối đa 3 Reader đầu theo `sort_order` (`.spread[data-count]`); một Reader thì lá đứng thẳng, không nghiêng (bản mẫu: bảng Bản mẫu "Số Reader đang bật", hoặc `home.html?readers=1`, `?readers=0`).
- **Responsive.** Điện thoại: chữ, rồi ba lá (rộng 98–196 px), rồi nút. Từ 1024 px: hai cột 13fr/11fr, lá 120–160 px.
- **Truy cập.** Lá bài là link có tên Reader; hover/focus nhấc lá 10 px (chỉ khi không bật giảm chuyển động).
- **Lớp CSS.** `.hero .hero-grid .hero-copy .tagline .hero-lead .spread-wrap .spread .hero-actions`.
- **Ghi chú.** Số Reader thay đổi được (CON-14). Bộ bài lấy tối đa 3 Reader đầu theo `sort_order` (GĐ); 2 Reader nghiêng -7°/7°, 1 Reader đứng thẳng, 0 Reader bỏ bộ bài.

### CMP-26. ReaderSummary

| | |
|---|---|
| File dự kiến | `src/components/public/ReaderSummary.astro` |
| Mục đích | Tóm tắt một Reader ở Trang chủ: lá bài, tên, dòng chảy, công cụ, audio giới thiệu, link "Xem hồ sơ và đặt lịch" |
| Dùng ở | `/` |
| Bản mẫu | [prototype/home.html](prototype/home.html) |
| Yêu cầu | F-H02, F-A05 |

- **Cấu tạo.** `ul.reader-list > li.reader`: TarotFrame 92 px, `.reader-body` (`.reader-name`, `dl.kv`, AudioPlayer, `a.link.reader-more` tới `/ve-chung-toi#reader-<id>`).
- **Dữ liệu.** `reader: ReaderView` (dùng `id`, `displayName`, `lineageName`, `lineageFigure`, `tools`, `thumbnail`, `introAudio`).
- **Trạng thái.** Đang tải, Lỗi, Tắt: không áp dụng (audio có trạng thái riêng, CMP-48). Trống: không có Reader thì thay danh sách bằng EmptyState "Các Reader đang chuẩn bị hồ sơ." như `/ve-chung-toi` (nút Messenger; Messenger NULL thì chỉ còn câu giải thích, không nhắc Messenger). Thành công: như trên.
- **Responsive.** Lá 92 px bên trái dưới 600 px, 120 px từ 600 px; từ 1024 px ba cột, lá 140 px trên cùng.
- **Truy cập.** Link "Xem hồ sơ và đặt lịch" có `aria-label` nêu tên Reader, cao 44 px. Nút phát có `aria-label` "Nghe phần giới thiệu của {tên}" (cùng chuỗi i18n với CMP-48) đặt trên nút tự dựng sau khi script nâng cấp; khi chưa có JavaScript thì dùng `<audio controls>` gốc của trình duyệt (D-06, theo quyết định của người bảo trì kỹ thuật (02/12/2026)).
- **Lớp CSS.** `.reader-list .reader .reader-body .reader-name .kv .reader-more`.

### CMP-27. ReaderCard

| | |
|---|---|
| File dự kiến | `src/components/public/ReaderCard.astro` (tên trong kế hoạch) |
| Mục đích | Hồ sơ đầy đủ một Reader. Không đóng hộp: mỗi Reader là một "trang" trong cuốn sách nhỏ của bộ bài, ngăn bằng GiltList |
| Dùng ở | `/ve-chung-toi` (danh sách `#reader`, mỗi thẻ `#reader-<id>`) |
| Bản mẫu | [prototype/ve-chung-toi.html#reader](prototype/ve-chung-toi.html#reader) |
| Yêu cầu | F-A03, F-A04, F-A05, F-A06, F-P04, BR-13, BR-14, Q-A11, Q-A14, CON-14 |

- **Cấu tạo.** `ul.rcard-list.gilt-list > li > article.rcard#reader-<id>`:
  1. `.tcard.tcard--art-only.rcard-art`: ảnh đại diện (TarotFrame).
  2. `.rcard-main`: `.rcard-head` (`h3.rcard-name`, `p.rcard-lineage` gồm `.rcard-lineage-name` "Dòng chảy Trung Hoa" và `.rcard-figure` "Đạo Trương Quả Lão" Fraunces nghiêng), `.rcard-voice` (AudioPlayer giới thiệu), `p.rcard-bio`.
  3. `dl.facts`: Công cụ, Sở trường, Phù hợp với.
  4. MoreDetails: mô tả dài (Prose), "Các bộ bài" (DeckPhotos), "Hướng dẫn kết nối" (AudioPlayer biến thể kết nối).
  5. BookingButton (chỉ có nút, không có dòng phụ; DS-126 đã bỏ).
- **Dữ liệu.** `reader: ReaderView`, `bookingFormUrl: string` (kế hoạch). Nguồn D1: `id` (`readers.id`), `displayName` (`display_name`), `lineageName`, `lineageFigure` (`lineages.name`, `figure`), `shortBio` (`short_bio`), `fullBioHtml` (`full_bio`), `specialties`, `suitedAudience` (`suited_audience`), `tools` (`reader_tools` → `tools.name`), `thumbnail` (`thumbnail_id` → `media`), `introAudio` (`intro_audio_id`), `connectionAudio` (`connection_audio_id`), `deckPhotos` (`tool_photos` của các công cụ, rồi `reader_deck_photos`; ảnh có mặt nhiều lần chỉ hiện một lần, ở vị trí đầu tiên). Thêm (kế hoạch Task 8 đã thêm): `introIsConnection: boolean`, đúng khi `connection_audio_id = intro_audio_id`.
- **Biến thể.** Không có biến thể theo Reader. Ba trường hợp audio kết nối (Q-A14): file riêng thì hai trình phát (giới thiệu ở đầu thẻ, kết nối trong Chi tiết); cùng file thì một trình phát `data-kind="both"` nhãn "Nghe giới thiệu và hướng dẫn kết nối", và trong Chi tiết có một RuleNote báo hướng dẫn kết nối nằm chung trong file giới thiệu; chưa có file thì không có trình phát thứ hai.
- **Trạng thái.** Đang tải: không áp dụng (render phía server). Trống: không có Reader nào đang hiện thì giữ tiêu đề "Các Reader" và hiện EmptyState `.empty.empty--wide` "Các Reader đang chuẩn bị hồ sơ." kèm nút Messenger, không có nút Đặt lịch (GĐ, chưa có mã EX). `messenger_url` NULL thì bỏ nút và câu nhắc Messenger, thay bằng link "Xem các gói dịch vụ" (bản mẫu: công tắc "Có link Messenger"). Từng trường danh sách rỗng thì bỏ dòng đó. Lỗi: lỗi đọc D1 thì trang 500; lỗi phát audio thuộc AudioPlayer. Thành công: như cấu tạo. Tắt: không áp dụng.
- **Responsive.** Dưới 600 px: lá 104 px bên trái tên, dòng chảy và audio; mô tả, thông tin nhanh, Chi tiết, Đặt lịch xếp dọc hết bề rộng. 600–1023 px: lá thành cột trái (136 px; 168 px từ 768 px), mọi nội dung ở cột phải, thông tin nhanh hai cột. Từ 1024 px: ba cột, lá 216 px | tên, audio, mô tả | thông tin nhanh (15–19rem); Chi tiết và Đặt lịch trải cột 2–3. Các Reader luôn xếp dọc, không thành lưới ba ô.
- **Truy cập.** `article aria-labelledby` trỏ tới `h3`; ảnh đại diện `role="img"` có `aria-label`; anchor có khoảng đệm cho header dính.
- **Lớp CSS.** `.rcard-list .rcard .rcard-art .rcard-main .rcard-head .rcard-name .rcard-lineage .rcard-lineage-name .rcard-figure .rcard-voice .rcard-bio` cùng `.facts .more .booking .gilt-list`.
- **GĐ · đã duyệt nội bộ 02/12/2026** (DS-127, DS-128). Công cụ, Sở trường, Phù hợp với hiện ngay trên thẻ, không giấu trong Chi tiết, để Querent tự quyết định mà không phải hỏi thêm; kế hoạch Task 12 đã sửa theo. Audio cùng một file: một trình phát nhãn "Nghe giới thiệu và hướng dẫn kết nối". "Phù hợp với" hiện theo phương án mặc định của Q-A11 (còn mở với khách).

### CMP-28. AboutValues

| | |
|---|---|
| File dự kiến | Phần của `src/components/public/AboutContent.astro` (kế hoạch) |
| Mục đích | Sứ mệnh và triết lý trải bài của nhóm trên dải lilac |
| Dùng ở | `/ve-chung-toi` |
| Bản mẫu | [prototype/ve-chung-toi.html](prototype/ve-chung-toi.html) |
| Yêu cầu | F-A01, F-A02 |

- **Cấu tạo.** `section.section.band.about-values > .wrap > .value (h2.value-title "Mục đích phục vụ" + .prose)` và `.value.value--rule` (triết lý, có đường vàng trái).
- **Dữ liệu.** `missionHtml`, `philosophyHtml` (`site_content.mission`, `philosophy`).
- **Trạng thái.** Đang tải, Lỗi, Thành công, Tắt: không áp dụng. Trống: mỗi phần NULL thì ẩn phần đó; cả hai NULL thì ẩn cả khối.
- **Responsive.** Xếp dọc; từ 1024 px hai cột.
- **Lớp CSS.** `.about-values .value .value--rule .value-title`.
- **GĐ.** Tiêu đề "Mục đích phục vụ", "Triết lý trải bài" là chuỗi i18n do nhóm thiết kế viết.

### CMP-29. PackageCard

| | |
|---|---|
| File dự kiến | `src/components/public/PackageCard.astro` (tên trong kế hoạch) |
| Mục đích | Một dòng trong bảng giá: tên gói, giá, mô tả ngắn, Reader nhận gói; dẫn tới trang gói |
| Dùng ở | `/` (bản gọn), `/dich-vu` (bản đầy đủ) |
| Bản mẫu | [prototype/home.html](prototype/home.html), [prototype/dich-vu.html#goi](prototype/dich-vu.html#goi) |
| Yêu cầu | F-H03, F-S01, Q-C07, EX-10, EX-11 |

- **Cấu tạo bản gọn.** `article.pkg[aria-labelledby]`: `h3.pkg-name > a.pkg-link` (lớp phủ `::after` làm cả dòng bấm được, tới `/dich-vu/<id>`) | PriceTag cỡ dòng (`.pkg-price`, hoặc `a.link.pkg-contact` "Liên hệ" tới Messenger, hoặc `.pkg-price[data-empty]` khi Messenger NULL, hoặc ComingSoon), `p.pkg-desc`, `p.pkg-readers` ("Reader: Mèo, Lan Uyên, Jane" hoặc "Chưa có Reader nhận gói này."), chevron `--gold-700`. Cùng cơ chế lớp phủ với bản đầy đủ nên "Liên hệ" là link riêng, không lồng `<a>`.
- **Cấu tạo bản đầy đủ.** `article.pkg.pkg--entry`: `h3.pkg-name > a.pkg-link` (lớp phủ `::after` làm cả dòng bấm được), `.price-slot` (PriceTag), `p.pkg-desc` (`summary`), `dl.pkg-facts` gồm "Bạn nhận được" (`deliverables`, InlineList) và `.facts-readers` "Reader nhận gói" (ReaderChips, hoặc `p.pkg-noreader` "Chưa có Reader nhận gói này."), chevron. Link Reader và "Liên hệ" nằm trên lớp phủ (`z-index: 1`) nên không lồng thẻ `<a>`.
- **Nhóm.** `.pkg-group` (kẻ vàng trên) > `p.pkg-group-title` + `ul[aria-labelledby]` (cả Trang chủ và `/dich-vu`; tên gói là `h3`). Tên nhóm (`categories.name`) chỉ hiện khi nhóm có từ hai gói đang bật; tên vẫn nằm trong DOM để `<ul aria-labelledby>` dùng (GĐ, áp dụng cho cả Trang chủ và `/dich-vu`).
- **Dữ liệu.** `pkg: PackageCardView`, `messengerUrl: string | null` (kế hoạch: `id`, `name`, `summary`, `priceVnd`). Thêm (mới) cho bản đầy đủ: `maxQuestions` (`max_questions`), `deliverables` (nhãn i18n `deliverable.*`), `readers: { id, displayName, thumbnail, lineageId }[]` (offering đang bật của Reader đang bật, theo `readers.sort_order`), `variant: 'compact' | 'entry'`.
- **Trạng thái.** Đang tải, Tắt: không áp dụng. Trống: không có gói nào đang bật thì danh mục hiện EmptyState "Các gói đang được cập nhật." kèm lời mời nhắn Messenger; Messenger NULL thì câu không nhắc Messenger và thao tác là link "Xem cách đăng ký"; nhóm rỗng bị bỏ. Lỗi: không áp dụng (lỗi D1 thì trang 500). Thành công: như cấu tạo. Riêng: chưa có giá (EX-11) thì PriceTag "Liên hệ"; không có Reader (EX-10) thì ComingSoon thay giá và dòng Reader thành câu "Chưa có Reader nhận gói này.", gói vẫn dẫn tới trang gói; nội dung chưa có thì mô tả trung tính "Mô tả gói đang được cập nhật." (không bịa nội dung; cùng một `summary` đọc giống nhau ở `/`, `/dich-vu` và `/dich-vu/{id}`). EX-10 và EX-11 có ở cả hai bản (bản mẫu Trang chủ: `home.html?soon=1&msg=off`).
- **Responsive.** Tên | giá trên một hàng; `dt` nằm trên `dd` dưới 600 px, thành cột 8rem | nội dung từ 600 px; chip Reader tự xuống dòng.
- **Truy cập.** Mỗi gói là `<article aria-labelledby>` với `<h3>`; viền focus bao cả dòng (qua `::after`); link "Liên hệ" có `aria-label` chứa chữ hiển thị ("Liên hệ qua Messenger để hỏi giá gói ... (mở ở tab mới)").
- **Lớp CSS.** `.pkg-groups .pkg-group .pkg-group-title .pkg .pkg--entry .pkg-link .pkg-name .pkg-price .pkg-desc .pkg-readers .pkg-facts .facts-readers .pkg-noreader .chev`; vị trí chevron qua `--chev-top`, `--chev-shift`.
- **Đã thống nhất.** Trang chủ và `/dich-vu` cùng theo EX-11 và api-specification mục 4: "Liên hệ" là link Messenger riêng trong dòng gói, không còn ngoại lệ "một đích bấm mỗi dòng" ở Trang chủ.

### CMP-30. PriceTag

| | |
|---|---|
| File dự kiến | `src/components/public/PriceTag.astro` (tên trong kế hoạch) |
| Mục đích | Giá gói, hoặc "Liên hệ" khi chưa có giá |
| Dùng ở | `/dich-vu` (trong dòng gói), `/dich-vu/{id}` (PackageKeyFacts) |
| Bản mẫu | [prototype/dich-vu.html](prototype/dich-vu.html), [prototype/dich-vu-goi.html](prototype/dich-vu-goi.html) |
| Yêu cầu | VAL-14, VAL-22, EX-11, BR-02 |

- **Dữ liệu.** `priceVnd: number | null` (`packages.price_vnd`), `messengerUrl: string | null` (kế hoạch). Thêm (mới): `maxQuestions?: number | null`, `size?: 'row' | 'page'`, mặc định `'row'` (F53). Giá định dạng `formatVnd` ("99.000đ").
- **Biến thể.** Dòng gói (`.price-slot`): giá đậm cỡ thường, đơn vị nhỏ "Tối đa 3 câu hỏi" (`.pkg-unit`, khoá i18n `package.maxQuestions`). Đơn vị chỉ phụ thuộc `max_questions` (VAL-22): ẩn khi NULL, vẫn hiện dưới "Liên hệ" hay "Sắp ra mắt" nếu gói có số câu hỏi. Trang gói (`.price-tag`): số tiền Fraunces 30 px, số đều cột.
- **Trạng thái.** Đang tải, Lỗi, Tắt: không áp dụng. Trống: `price_vnd` NULL và có `messenger_url` thì "Liên hệ" là link Messenger (dòng gói: `a.link.pkg-contact` có icon `i-chat`; trang gói: `a.price-contact` gồm "Liên hệ" gạch chân vàng + gợi ý "Hỏi giá qua Messenger"); `messenger_url` cũng NULL thì "Liên hệ" là chữ thường `--ink-soft`, không sinh `<a>` (khớp "Review Focus 1" của kế hoạch). Thành công: hiện giá. Riêng: gói không có Reader thì component cha thay PriceTag bằng ComingSoon.
- **Truy cập.** Link "Liên hệ" cao ≥ 44 px (dòng gói dùng `min-height` + lề âm để không làm dòng cao thêm), mở tab mới, `rel="noopener"`. Không dùng chữ vàng.
- **Lớp CSS.** `.price-slot .pkg-price .pkg-price[data-empty] .pkg-unit .pkg-contact .price-tag .price-tag--contact .price-tag--plain .price-contact .price-contact-hint`.
- **Vấn đề mở.** Tarot basic: data model lưu `max_questions = 3` ("Tối đa 3 câu hỏi"), brief ghi "1–3 câu hỏi đơn giản và ngắn" (câu này nằm trong `summary`). Cần thống nhất nhãn `package.maxQuestions`.

### CMP-31. ComingSoon

| | |
|---|---|
| File dự kiến | `src/components/public/ComingSoon.astro` |
| Mục đích | Nhãn "Sắp ra mắt" cho gói chưa có Reader nào đang nhận |
| Dùng ở | `/dich-vu` (thay chỗ giá), `/dich-vu/{id}` (dưới tên gói) |
| Bản mẫu | [prototype/dich-vu-goi.html?goi=tarot-chuyen-sau&readers=none](prototype/dich-vu-goi.html?goi=tarot-chuyen-sau&readers=none) |
| Yêu cầu | EX-10 |

- **Cấu tạo.** Viên thuốc nền giấy, viền `--gold-500`, chữ mực đậm 14 px, không icon. Một kiểu duy nhất cho cả hai trang.
- **Trạng thái.** Năm trạng thái chung: không áp dụng; component chỉ render khi gói không có offering đang bật của Reader đang bật.
- **Truy cập.** Là chữ thường, đọc được; không chỉ dựa vào màu.
- **Lớp CSS.** `.soon`.
- **Ghi chú.** EX-10 vẫn là GĐ trong user-flows.md; thiết kế theo phương án mặc định ("Sắp ra mắt", không có nút Đặt lịch).

### CMP-32. ReaderChips

| | |
|---|---|
| File dự kiến | `src/components/public/ReaderChips.astro` |
| Mục đích | Reader nhận gói: lá bài thu nhỏ 26 px (7:12) + tên, dẫn tới hồ sơ Reader |
| Dùng ở | `/dich-vu` (dòng gói đầy đủ) |
| Bản mẫu | [prototype/dich-vu.html#goi](prototype/dich-vu.html#goi) |
| Yêu cầu | F-S01, F-S03 |

- **Cấu tạo.** `ul.rchips > li > a.rchip` (`span.rchip-card > span.rchip-art` chứa ảnh, `span.rchip-name`, chữ ẩn ", xem hồ sơ"). Link tới `/ve-chung-toi#reader-<id>`.
- **Dữ liệu.** `readers: { id, displayName, thumbnail, lineageId }[]`.
- **Trạng thái.** Đang tải, Lỗi, Thành công, Tắt: không áp dụng. Trống: danh sách rỗng thì component cha thay bằng câu "Chưa có Reader nhận gói này.". Riêng: hover gạch chân vàng tên.
- **Truy cập.** Vùng chạm cao 48 px; ảnh thu nhỏ `aria-hidden` vì tên đã có.
- **Lớp CSS.** `.rchips .rchip .rchip-card .rchip-art .rchip-name`. Không có bóng (giữ trang yên tĩnh).

### CMP-33. PackageDetail

| | |
|---|---|
| File dự kiến | `src/components/public/PackageDetail.astro` (tên trong kế hoạch) |
| Mục đích | Thân trang gói: phần mở đầu (biến thể của PageIntro), "Bạn nhận được gì", "Về gói này", chủ đề, danh sách Reader nhận gói, bước tiếp theo |
| Dùng ở | `/dich-vu/{id}` |
| Bản mẫu | [prototype/dich-vu-goi.html](prototype/dich-vu-goi.html) (thêm `?goi=<id>` cho từng gói) |
| Yêu cầu | F-S02, F-S03, F-G11, F-P04, Q-C05, Q-C07, EX-10, EX-11 |

- **Cấu tạo.**
  1. `section.page-intro.pkg-intro > .wrap.pkg-intro-grid`: `.pkg-intro-copy` (Breadcrumb, `h1.page-title` = tên gói, `p.pkg-group-line` "Thuộc nhóm: ..." chỉ khi nhóm có hơn một gói, ComingSoon `[data-soon]`, `p.page-lead` = `summary`, link "Xem N Reader nhận gói này" tới `#reader-goi`) và PackageKeyFacts.
  2. Khối thân `.pkg-body`: Deliverables (CMP-35), `.pkg-about` ("Về gói này", Prose của `description`), TopicList kèm ranh giới.
  3. `section.band#reader-goi` "Reader nhận gói này": câu dẫn ("N Reader nhận gói này." hoặc "Hiện chỉ Lan Uyên nhận gói này.") (không có câu nhắc form dùng chung; DS-126 đã bỏ), PackageReaderBlock, `.pkg-next` (đoạn kết nối năng lượng nguyên văn như Trang chủ + link "Xem hướng dẫn bốc bài", "Xem cách đăng ký").
- **Dữ liệu.** `view: PackagePageView` (kế hoạch): `id`, `name`, `categoryName`, `descriptionHtml`, `priceVnd`, `maxQuestions`, `deliverables`, `turnaroundMin`, `turnaroundMax`, `followUpScope`, `readers`, `links`. Thêm (mới): `summary`, `categoryPackageCount` (để quyết định dòng "Thuộc nhóm"), `topics`, `scopeDisclaimerHtml`.
- **Trạng thái.** Đang tải: không áp dụng. Trống: không có Reader (EX-10) thì hiện ComingSoon, ẩn link nhảy và `.pkg-next`, vùng Reader là EmptyState "Gói này sắp ra mắt." với nút Messenger (không có Messenger thì link "Xem các gói đang nhận" về `/dich-vu`), không có nút Đặt lịch. `follow_up_scope` NULL thì không có dòng "Đồng hành sau trải nghiệm" trong Deliverables (dữ liệu thật đang NULL, Q-M14; bản mẫu Tarot basic có câu mẫu `data-ph`). Messenger NULL: câu trống EX-10 đổi sang "Trong lúc chờ, bạn có thể xem các gói đang nhận đặt lịch.", ẩn khối Messenger ở menu và chân trang. Lỗi: gói không tồn tại hoặc `is_active = 0` thì trả HTTP 404 với trang lỗi chung biến thể gói (CMP-47); bản mẫu chuyển sang `loi.html?ma=404&loai=goi`. Thành công: như cấu tạo. Tắt: không áp dụng.
- **Responsive.** Điện thoại một cột. Từ 1024 px: phần mở đầu hai cột 7fr/5fr (khối giá căn đáy); thân hai cột (mô tả và chủ đề bên trái, "Bạn nhận được gì" bên phải).
- **Truy cập.** Một `h1`; mục Gói dịch vụ trong ba vùng điều hướng mang `aria-current="true"` (trang con của mục).
- **Lớp CSS.** `.pkg-intro .pkg-intro-grid .pkg-intro-copy .pkg-group-line .pkg-body .pkg-about .pkg-next` (CSS riêng của trang) cùng các lớp dùng chung.
- **Vấn đề mở.** Ràng buộc `packages_active_complete` buộc `summary`, `description` và ít nhất một deliverable mới bật được gói; lúc ra mắt có thể chỉ Tarot basic hiện. Bản mẫu vẫn minh hoạ đủ 5 gói với nội dung tạm (`data-ph`).

### CMP-34. PackageKeyFacts

| | |
|---|---|
| File dự kiến | `src/components/public/PackageKeyFacts.astro` |
| Mục đích | Ba thông tin chính ở đầu trang gói, như một dòng bảng giá: Giá, Số câu hỏi, Nhận kết quả |
| Dùng ở | `/dich-vu/{id}` |
| Bản mẫu | [prototype/dich-vu-goi.html](prototype/dich-vu-goi.html) |
| Yêu cầu | VAL-14, VAL-21, VAL-22, Q-A09, BR-10 |

- **Cấu tạo.** `dl.pkg-key` (kẻ vàng trên, kẻ lilac giữa các dòng) > `div (dt + dd)`. Giá: PriceTag cỡ trang. Số câu hỏi: "Tối đa {n} câu hỏi". Nhận kết quả: "3–5 ngày kể từ ngày hoàn thành thanh toán" (`turnaround_days_min`, `turnaround_days_max`, khoá i18n `package.turnaround`).
- **Trạng thái.** Năm trạng thái chung: không áp dụng, trừ Trống: `max_questions` NULL thì bỏ dòng Số câu hỏi.
- **Responsive.** Cột nhãn 6.5rem trên điện thoại, 9.5rem từ 600 px.
- **Truy cập.** `dl` có `aria-label="Thông tin chính của gói"`.
- **Lớp CSS.** `.pkg-key`.

### CMP-35. Deliverables

| | |
|---|---|
| File dự kiến | `src/components/public/Deliverables.astro` |
| Mục đích | Mục "Bạn nhận được gì" của trang gói |
| Dùng ở | `/dich-vu/{id}` |
| Bản mẫu | [prototype/dich-vu-goi.html](prototype/dich-vu-goi.html) |
| Yêu cầu | Q-C05, F-P03, F-S02, F-O05, Q-M14, BR-10 |

- **Cấu tạo.** `.pkg-receive` (nền `--lilac-50`, bo `--r-panel`) > `h2.h3` + `ul.deliver-list > li (svg.icon + span)` + `p.pkg-receive-note` (gửi qua email) + `.pkg-followup` (kẻ lilac trên, `h3.pkg-followup-title` "Đồng hành sau trải nghiệm" + đoạn `follow_up_scope`; F-S02, F-O05, Q-M14). Icon `--gold-700`: `i-wave` (ghi âm), `i-spread` (ảnh trải bài), `i-page` (PDF, bản tổng kết).
- **Dữ liệu.** `deliverables: Deliverable[]` (`packages.deliverables`: `audio`, `pdf`, `spread_photo`, `summary`, `meditation`) → nhãn i18n `deliverable.*` ("File ghi âm MP3", "Tài liệu PDF", "Ảnh trải bài", "Bản tổng kết", "Bài thực hành thiền"); `followUpScope: string | null` (`packages.follow_up_scope`, chữ thường, giữ xuống dòng, tối đa 600 ký tự theo api-specification mục 3.8).
- **Trạng thái.** Đang tải, Lỗi, Tắt: không áp dụng. Trống: mảng rỗng (chỉ gặp ở bản mẫu, vì gói đang hiện luôn có ít nhất một mục) thì khung `.empty` nền giấy "Nội dung bạn nhận được ở gói này đang được cập nhật." kèm câu chung "audio hoặc PDF tuỳ gói, kèm ảnh trải bài". Thành công: danh sách. `follow_up_scope` NULL thì không render `.pkg-followup` (bản mẫu: công tắc "Có phạm vi đồng hành", `?follow=1`).
- **Truy cập.** Icon `aria-hidden`; nhãn là chữ.
- **Lớp CSS.** `.pkg-receive .deliver-list .pkg-receive-note .pkg-followup .pkg-followup-title`.

### CMP-36. PackageReaderBlock

| | |
|---|---|
| File dự kiến | `src/components/public/PackageReaderBlock.astro` (tên trong kế hoạch) |
| Mục đích | Một Reader nhận gói trên trang gói: ảnh, tên, dòng chảy, link hồ sơ, audio giới thiệu và audio kết nối, thông tin nhanh, nút Đặt lịch |
| Dùng ở | `/dich-vu/{id}` |
| Bản mẫu | [prototype/dich-vu-goi.html#reader-goi](prototype/dich-vu-goi.html#reader-goi), một Reader: [?goi=ban-do-sao-co-ban](prototype/dich-vu-goi.html?goi=ban-do-sao-co-ban) |
| Yêu cầu | F-S03, F-P04, BR-12, BR-14, Q-A14, Q-M22 |

- **Cấu tạo.** `ul.preader-list.gilt-list[data-count][style="--n:N"] > li > article.preader#goi-reader-<id>`: `.tcard.tcard--art-only.preader-art`, `.preader-head` (`h3.preader-name`, `p.rcard-lineage`, `p.preader-profile > a.link` "Xem hồ sơ đầy đủ"), `.preader-voice` (AudioPlayer giới thiệu, và AudioPlayer kết nối hoặc một trình phát `data-kind="both"` nhãn "Nghe giới thiệu và hướng dẫn kết nối"), `dl.facts`, BookingButton (chỉ có nút, không có dòng phụ; DS-126 đã bỏ).
- **Dữ liệu.** `reader: ReaderView`, `bookingFormUrl: string` (kế hoạch). Thêm (kế hoạch Task 13 đã thêm): `packageName` cho `aria-label` của nút, `introIsConnection`.
- **Biến thể.** `data-count="1"`: bố cục ngang, rộng tối đa 52rem (vd. Bản đồ sao cơ bản chỉ Lan Uyên). Từ hai Reader, ở 1024 px: mỗi Reader một cột như các lá bài đặt cạnh nhau, các phần thẳng hàng giữa các cột nhờ `subgrid`.
- **Trạng thái.** Đang tải, Lỗi: không áp dụng (audio có trạng thái riêng). Trống: không có Reader thì không render danh sách (PackageDetail hiện EmptyState). Sở trường trống thì bỏ dòng. Thành công: như cấu tạo. Tắt: không áp dụng.
- **Responsive.** Dưới 600 px: lá 92 px bên trái tên; audio, thông tin nhanh, nút xếp dọc, nút rộng hết hàng. 600 px: lá thành cột trái 136 px (160 px từ 768 px). 1024 px: các cột như trên.
- **Truy cập.** `article aria-labelledby`; nút audio nêu tên Reader; nút Đặt lịch `aria-label` nêu Reader và gói; link hồ sơ có chữ ẩn "của Mèo".
- **Lớp CSS.** `.preader-list .preader .preader-art .preader-head .preader-name .preader-profile .preader-voice` cùng `.rcard-lineage .facts .booking .gilt-list`.
- **GĐ.** Không có mô tả dài, ảnh bộ bài hay Chi tiết trong khối này; thay bằng link "Xem hồ sơ đầy đủ" tới `/ve-chung-toi#reader-<id>` để trang gói gọn. Audio giới thiệu và kết nối hiện thẳng trong khối (api-specification mục 4).

### CMP-37. TopicList

| | |
|---|---|
| File dự kiến | `src/components/public/TopicList.astro` |
| Mục đích | Sáu chủ đề áp dụng cho mọi gói, kèm ghi chú ranh giới không xem về tình cảm |
| Dùng ở | `/` (khối gói), `/dich-vu` (cột chủ đề), `/dich-vu/{id}` |
| Bản mẫu | [prototype/dich-vu.html#chu-de](prototype/dich-vu.html#chu-de) |
| Yêu cầu | F-G11, BR-01, VAL-15, Q-A16, Q-A01 |

- **Cấu tạo.** `.topics > h2.h3` "Chủ đề bạn có thể hỏi" + `ul.topic-list` (mỗi mục có hình thoi `--gold-500` nhỏ đầu dòng) + `div.boundary[role="note"]` (icon `i-boundary` + đoạn ranh giới).
- **Dữ liệu.** `topics: string[]` (`topics.name` theo `sort_order`, đã lọc lại bằng `isRomanceTopic`), `scopeDisclaimerHtml: string | null` (`site_content.scope_disclaimer`).
- **Trạng thái.** Đang tải, Lỗi, Thành công, Tắt: không áp dụng. Trống: không có chủ đề thì ẩn danh sách, vẫn hiện ranh giới. `scope_disclaimer` NULL thì dùng câu mặc định trong i18n (`topics.boundaryDefault`: "**Không xem về tình cảm.** Chúng mình xem về quan hệ gia đình, bạn bè, đồng nghiệp. Không xem về người yêu và hẹn hò."), nên ranh giới F-G11 không bao giờ mất. Đây là ngoại lệ của quy tắc "khoá NULL thì ẩn", đã ghi vào api-specification mục 4 và database-design mục 5.14 (theo quyết định của người bảo trì kỹ thuật (02/12/2026)). Áp dụng ở cả ba nơi dùng.
- **Responsive.** Hai cột chủ đề trên điện thoại; ở `/dich-vu` từ 1024 px là cột trái dính khi cuộn, mỗi chủ đề một dòng. Trên `/dich-vu` điện thoại, khối chủ đề đứng trước danh sách gói (GĐ: theo thứ tự brief và để Querent thấy ranh giới trước khi chọn).
- **Truy cập.** Ranh giới là `role="note"`; không nói gì về quan hệ vợ chồng (Q-A01 còn mở).
- **Lớp CSS.** `.topics .topic-list .boundary`.

### CMP-38. ProcessSteps

| | |
|---|---|
| File dự kiến | `src/components/public/ProcessSteps.astro` (dùng trong `ProcessContent.astro` và `HomeContent.astro` của kế hoạch) |
| Mục đích | Năm bước đăng ký nguyên văn, nối bằng sợi chỉ vàng giữa các MiniCard |
| Dùng ở | `/`, `/quy-trinh`; dạng 3 bước ở GuideAside (`/huong-dan-trai-bai`) |
| Bản mẫu | [prototype/quy-trinh.html#cac-buoc](prototype/quy-trinh.html#cac-buoc) |
| Yêu cầu | F-P01, F-H04, BR-17 |

- **Cấu tạo.** `ol.steps > li.step (span.step-no + p.step-text)` + `p.steps-after`. Sợi chỉ là `::before` 1 px `--gold-500` từ thẻ số này tới thẻ số sau.
- **Dữ liệu.** `processStepsHtml: string | null` (`site_content.process_steps`). Nội dung nguyên văn, bước 1 là "Chọn gói trải nghiệm, reader và điền form đăng ký." (câu khách sửa).
- **Trạng thái.** Đang tải, Lỗi, Thành công, Tắt: không áp dụng. Trống: NULL thì ẩn cột bước; trang Quy trình ẩn luôn thẻ số tham chiếu bước ở các Chapter.
- **Truy cập.** Mỗi bước có chữ ẩn "Bước n:"; thẻ số `aria-hidden`.
- **Lớp CSS.** `.steps .step .step-no .step-text .steps-after`.
- **Quy ước Markdown (D-07, theo quyết định của người bảo trì kỹ thuật (02/12/2026)).** Parser chấp nhận cách viết của dữ liệu khởi tạo (giữ nguyên văn brief). Danh sách (`1.` hoặc `-`) trong `process_steps` thành khối `.steps`, bỏ tiền tố `Bước N:` ở đầu mục; đoạn sau danh sách thành `.steps-after`; không có danh sách thì hiện văn xuôi (`parseSteps`, T4.4).

### CMP-39. ReaderChoice

| | |
|---|---|
| File dự kiến | Phần của `ProcessContent.astro` (kế hoạch) |
| Mục đích | Đoạn hướng dẫn chọn Reader bằng trực giác (nguyên văn brief) và nút đi tới danh sách Reader |
| Dùng ở | `/`, `/quy-trinh` |
| Bản mẫu | [prototype/quy-trinh.html#cac-buoc](prototype/quy-trinh.html#cac-buoc) |
| Yêu cầu | F-P02, Q-M22 |

- **Cấu tạo.** `.choose > figure.intuition (figcaption + blockquote nghiêng Fraunces 21 px, viền vàng trái 2 px)` + `.choose-links` (ReaderListLink + link "Xem các gói trước" tới `/dich-vu`).
- **Dữ liệu.** `readerChoiceGuidanceHtml` (`site_content.reader_choice_guidance`).
- **Trạng thái.** Đang tải, Lỗi, Thành công, Tắt: không áp dụng. Trống: NULL thì ẩn `figure`, nút vẫn hiện.
- **Lớp CSS.** `.choose .intuition .choose-links`.
- **Quy ước Markdown (D-07, theo quyết định của người bảo trì kỹ thuật (02/12/2026)).** Cả khối `reader_choice_guidance` (đoạn mở + đoạn in nghiêng) được bọc trong `figure.intuition`.

### CMP-40. Chapter

| | |
|---|---|
| File dự kiến | `src/components/public/Chapter.astro` |
| Mục đích | Khung một mục nội dung chung gắn với một bước: thẻ số nhỏ cho biết mục thuộc bước nào |
| Dùng ở | `/quy-trinh` (`#ket-noi` bước 1, `#thanh-toan` bước 3, `#nhan-ket-qua` bước 5) |
| Bản mẫu | [prototype/quy-trinh.html#ket-noi](prototype/quy-trinh.html#ket-noi) |
| Yêu cầu | F-P03, F-P04, F-P05 |

- **Cấu tạo.** `section.section[data-content] > .wrap.chapter > .chapter-head (span.step-no.chapter-mark + .chapter-titles > h2.h2 + p.chapter-step.chapter-mark) + .chapter-body`.
- **Dữ liệu.** `title`, `step?: number`, `stepLabel?: string` ("Bước 3, sau khi gửi form"), slot nội dung (Prose của `energy_connection`, `payment_summary`, `result_delivery`).
- **Biến thể.** Nền giấy hoặc `.band` xen kẽ theo thứ tự các mục đang hiện (bản thật làm trong template khi bỏ mục NULL).
- **Trạng thái.** Đang tải, Lỗi, Thành công, Tắt: không áp dụng. Trống: giá trị NULL thì không render cả section. `process_steps` NULL thì ẩn `.chapter-mark`, chỉ còn tiêu đề.
- **Responsive.** Điện thoại: đầu mục rồi nội dung. Từ 1024 px: lưới 5fr/7fr, `h2` hạ xuống `--fs-36`. Con của `.chapter-body` rộng tối đa `--measure`.
- **Truy cập.** Thẻ số `aria-hidden`; nghĩa nằm ở dòng chữ "Bước 3, ...".
- **Lớp CSS.** `.chapter .chapter-head .chapter-mark .chapter-titles .chapter-step .chapter-body` (CSS riêng của trang).
- **GĐ.** Gắn kết nối năng lượng với bước 1, thanh toán với bước 3, nhận kết quả với bước 5 (brief mục IV.4.3, UF-01); cần khách xác nhận cách diễn đạt.

### CMP-41. AskMessenger

| | |
|---|---|
| File dự kiến | `src/components/public/AskMessenger.astro` |
| Mục đích | Một câu hỏi + nút "Hỏi qua Messenger" đặt cạnh phần thanh toán, nơi Querent hay có thắc mắc |
| Dùng ở | `/quy-trinh#thanh-toan` |
| Bản mẫu | [prototype/quy-trinh.html#thanh-toan](prototype/quy-trinh.html#thanh-toan) |
| Yêu cầu | F-G08, BR-08, UF-05 |

- **Dữ liệu.** `messengerUrl: string | null`.
- **Trạng thái.** Đang tải, Lỗi, Thành công, Tắt: không áp dụng. Trống: `messenger_url` NULL thì không render.
- **Truy cập.** Nút `.btn-outline.btn-sm` cao 44 px, icon `i-chat`, mở tab mới.
- **Lớp CSS.** `.ask` (CSS riêng của trang).

### CMP-42. StartBlock

| | |
|---|---|
| File dự kiến | Phần của `ProcessContent.astro` |
| Mục đích | Khối cuối trang Quy trình luôn hiện, để trang luôn có nút đặt lịch kể cả khi mọi nội dung chung còn NULL |
| Dùng ở | `/quy-trinh#bat-dau` |
| Bản mẫu | [prototype/quy-trinh.html#bat-dau](prototype/quy-trinh.html#bat-dau) |
| Yêu cầu | F-P01, Q-M22 |

- **Cấu tạo.** `section#bat-dau.section.start > .wrap > .start-text (h2.h2 "Sẵn sàng chọn Reader?" + p.lead) + .start-actions (ReaderListLink + link "Xem các gói")`.
- **Trạng thái.** Năm trạng thái chung: không áp dụng (luôn hiện). Khi mọi mục khác NULL, trang chỉ còn PageIntro và khối này.
- **Responsive.** Nút rộng hết hàng trên điện thoại; từ 600 px nút và link cùng hàng.
- **Lớp CSS.** `.start .start-text .start-actions` (CSS riêng của trang).

### CMP-43. GuideSection

| | |
|---|---|
| File dự kiến | `src/components/public/GuideSection.astro` (tên trong kế hoạch) |
| Mục đích | Một phương pháp trải bài (một dòng `draw_guides`) dạng mở rộng được, kèm hai cách bốc bài |
| Dùng ở | `/huong-dan-trai-bai` (bản đầy đủ), `/` (bản gọn) |
| Bản mẫu | [prototype/huong-dan-trai-bai.html](prototype/huong-dan-trai-bai.html), có nội dung: [?astro=filled&iching=filled&open=all](prototype/huong-dan-trai-bai.html?astro=filled&iching=filled&open=all) |
| Yêu cầu | F-D01, F-D02, F-D03, F-D04, F-D06, BR-03, BR-04, BR-05, Q-M05, EX-16 |

- **Cấu tạo.** `details.xp#tarot|#ban-do-sao|#kinh-dich[data-guide]` > `summary` (`.xp-lead`: `.xp-card` lá nhỏ 32×55 px mang hình tượng; `.xp-name`: `.xp-title`; `.xp-side`: chevron `--gold-700`) + `.xp-body`: dòng người viết (`.guide-author`), Cách 1, chữ "hoặc", Cách 2, phần mở đầu (Prose), GuideInfographics.
- **DrawOption (một cách bốc).** `.opt > span.mini-card` (số cách, `aria-hidden`) + `.opt-body > h3.opt-title` (tiền tố ẩn "Cách 1: ") + Prose. Hai cách ngăn bằng `p.opt-or` "hoặc" giữa hai đường lilac, không nối bằng sợi chỉ như các bước (hai lựa chọn, không phải hai bước). Trang chủ dùng bản gọn `.option` (tiêu đề `h4`).
- **Dữ liệu.** `guide: GuideView` (kế hoạch): `method`, `anchor`, `title`, `optionReaderDrawsHtml`, `optionSelfDrawHtml`, `bodyHtml`, `infographics`. Nguồn: `draw_guides` (`title`, `author`, `option_reader_draws`, `option_self_draw`, `body`), `draw_guide_infographics`. Thêm (mới, kế hoạch chưa có): `author: string | null`. Không có trường trạng thái: hướng dẫn có `option_reader_draws` NULL bị loader bỏ (kế hoạch Task 10, `toGuideViews`).
- **Biến thể.** Tarot (có TopicCountList trong Cách 2); Bản đồ sao (Cách 1 + phần mở đầu); Kinh Dịch (đủ hai cách + ảnh). Hình tượng: Tarot `art-tarot`, Bản đồ sao `art-greek`, Kinh Dịch `art-chinese` (trang trí, `aria-hidden`).
- **Trạng thái.** Đang tải: không áp dụng. Trống (database-design mục 5.11): mục chưa có nội dung không render, kèm link nhảy tới mục đó; còn dưới hai mục thì bỏ hàng link nhảy. Không có nhãn "Đang cập nhật" hay khung trống cho mục chưa viết. Trang chủ (bản gọn) theo cùng quy tắc: chỉ hiện phương pháp có nội dung (hiện nay chỉ Tarot). Lỗi: không áp dụng. Thành công: nội dung đầy đủ. Tắt: không áp dụng. Riêng: đóng (mặc định), mở; mở tự động khi URL có `#tarot`, `#ban-do-sao`, `#kinh-dich` (cả khi bấm lại link anchor đang ở).
- **Responsive.** `summary` cao 84 px; thân thụt 50 px sau lá số ở điện thoại. Từ 1024 px tên mục Fraunces tới 30 px.
- **Truy cập.** Một `<details>`/`<summary>` mỗi mục; `h2` ẩn "Hướng dẫn theo từng phương pháp" giữ thứ tự tiêu đề; không có JavaScript vẫn bấm mở được.
- **Lớp CSS.** `.xp-list .xp .xp-lead .xp-card .xp-name .xp-title .xp-side .xp-body .option` (public.css); `.opt .opt-body .opt-title .opt-or .guide-author` (CSS riêng của trang).
- **ĐX · Bỏ (02/12/2026)** (DS-134). Phương án hiện "Đang cập nhật" cho mục chưa có nội dung không được duyệt. Bản mẫu đã gỡ lựa chọn này (`?pending=1`, lớp `.xp-state`, khối `.empty` trong thân); database-design mục 5.11 giữ nguyên.
- **GĐ.** Dòng người viết "Hướng dẫn do Mèo viết."; với Bản đồ sao chưa biết tên hiển thị công khai ("UP" là nhãn nội bộ). Câu Cách 1 của Tarot theo UF-04: "trong form đăng ký hoặc khi trao đổi với Reader qua email".

### CMP-44. TopicCountList

| | |
|---|---|
| File dự kiến | `src/components/public/TopicCountList.astro` |
| Mục đích | Số con số cần chọn theo chủ đề khi tự bốc Tarot, vẽ thành N lá bài nhỏ; kèm dải 0–77 và lưu ý không trùng số |
| Dùng ở | Cách 2 của Tarot (`/huong-dan-trai-bai`, bản gọn ở `/`) |
| Bản mẫu | [prototype/huong-dan-trai-bai.html#tarot](prototype/huong-dan-trai-bai.html#tarot) |
| Yêu cầu | F-D03, BR-03, BR-04, BR-05, Q-C04, Q-A16, EX-16 |

- **Cấu tạo.** `p.deck-range` (MiniCard "0", `.deck-range-line` "78 lá", MiniCard "77"; trang trí, `aria-hidden`) → `ul.count-list > li` (`.count-topic`, `.count-cards > i` × N, `.count-n` "4 số") → `p.count-note` → RuleNote "Không chọn trùng số trong cùng một chủ đề." → `figure.draw-example` (ĐX, mặc định không render).
- **Dữ liệu.** Dựng từ Markdown `draw_guides.option_self_draw` (Tarot): mỗi dòng bắt đầu bằng `-`, `*` hoặc `N.` có dạng `{chủ đề}: N số` (cho phép chữ hoặc dấu câu sau `số`, vd. `5 số.`) thành một hàng; dòng không khớp mẫu hiện thành chữ thường đúng chỗ admin viết: chữ trước dòng đếm đầu tiên ở trên danh sách, chữ sau (vd. câu "Lưu ý") ở dưới (`parseTopicCounts`, T4.4; quy ước D-07, theo quyết định của người bảo trì kỹ thuật (02/12/2026); Q-A16 đã bỏ trường số lá có cấu trúc). Số đã biết: Công việc – tài chính 4, Mối quan hệ 5, Phát triển bản thân 7. Chữ Cách 2 đã có câu quy tắc (trong một câu, không qua ranh giới đoạn, mục danh sách hay xuống dòng (`breaks: true` hiện mỗi lần xuống dòng thành dòng riêng): "không", tối đa một từ, "chọn", rồi "trùng"; `hasRepeatRule`) thì không thêm RuleNote để không nói hai lần.
- **Trạng thái.** Đang tải, Lỗi, Tắt: không áp dụng. Trống: chủ đề chưa có số (Kinh doanh, Gia đình, Q-C04) hiện "Đang cập nhật" (`.count-n--pending`), không vẽ lá, kèm câu "Reader sẽ trao đổi với bạn qua email" (EX-16); phương án "chưa đưa vào nội dung" (bỏ hai dòng, như seed hiện tại) cũng có trong bảng Bản mẫu. Thành công: các hàng có lá.
- **Responsive.** Dưới 600 px mỗi hàng hai tầng (tên + số, rồi hàng lá); từ 600 px một hàng 13rem | lá | số.
- **Truy cập.** Lá nhỏ là trang trí; con số đọc bằng chữ trong `.count-n`.
- **Lớp CSS.** `.count-list .count-topic .count-cards .count-n` (public.css); `.count-n--pending .count-note .deck-range .deck-range-line .draw-example .draw-example-cards` (CSS riêng của trang).
- **ĐX (chưa duyệt).** Ví dụ minh hoạ 5 số cho Mối quan hệ (7, 22, 35, 51, 68) bằng lá nhỏ (`.draw-example`, `data-ph`). Mặc định tắt; xem bằng công tắc "Ví dụ bốc số (ĐX)" hoặc `?example=1`. Website không nhận và không kiểm tra số (F-D05 đã Bỏ).

### CMP-45. GuideAside

| | |
|---|---|
| File dự kiến | Phần của trang `huong-dan-trai-bai.astro` |
| Mục đích | Cột "Trước và sau khi bốc bài": nghe hướng dẫn kết nối, bốc theo trang này, gửi số cho Reader; ghi chú website không nhận số; CTA |
| Dùng ở | `/huong-dan-trai-bai` |
| Bản mẫu | [prototype/huong-dan-trai-bai.html](prototype/huong-dan-trai-bai.html) |
| Yêu cầu | BR-14, UF-03, UF-04, Q-M22 |

- **Cấu tạo.** `aside.guide-aside > h2.guide-aside-title + ol.steps` (ProcessSteps 3 bước) `+ p.guide-aside-note + .guide-aside-actions` (`a.btn.btn-gold` "Xem cách đăng ký" tới `/quy-trinh`, ReaderListLink dạng link).
- **Trạng thái.** Năm trạng thái chung: không áp dụng (tĩnh).
- **Responsive.** Dưới 1024 px: khối `--lilac-50` bo 10 px nằm dưới danh sách mục, nút vàng rộng hết hàng. Từ 1024 px: cột phải dính khi cuộn, lưới 7fr/4fr.
- **Lớp CSS.** `.guide-aside .guide-aside-title .guide-aside-note .guide-aside-actions .guide-layout` (CSS riêng của trang).
- **ĐX (chưa duyệt).** Toàn bộ khối là đề xuất (cột tóm tắt BR-14 và UF-03). Mặc định không render; khi không có khối này, `.guide-layout[data-aside="off"]` là một cột rộng tối đa 48rem. Xem bằng công tắc "Khối Trước và sau khi bốc bài (ĐX)" hoặc `?aside=1`. Bước 3 "gửi số trong form đăng ký, hoặc khi Reader liên hệ qua email" là GĐ (có trường số trên form hay không là việc khách tự làm, F-B03).

### CMP-46. BlessingBlock

| | |
|---|---|
| File dự kiến | `src/components/public/BlessingBlock.astro` + script `src/scripts/blessing.ts` (kế hoạch Task 15) |
| Mục đích | Thông điệp vũ trụ của ngày, trình bày như một lá bài |
| Dùng ở | `/` (khối trong dải lilac), `/thong-diep-vu-tru` (trang riêng) |
| Bản mẫu | [prototype/home.html#thong-diep](prototype/home.html#thong-diep), [prototype/thong-diep-vu-tru.html](prototype/thong-diep-vu-tru.html) |
| Yêu cầu | F-H05, F-U01, BR-15, Q-A08, Q-A22, EX-13, api-specification mục 5.1 |

- **Cấu tạo.** `section.blessing[data-blessing] > .wrap > figure.bcard[data-state][data-length]`: `.bcard-main` gồm `blockquote.bcard-text`, `.bcard-skel` (3 vạch), `p.bcard-status` ("Đang mở thông điệp hôm nay"), `.bcard-error` (câu lỗi + `button.btn.btn-outline.btn-sm.bcard-retry` "Thử lại"), `.bcard-empty` (`p.bcard-empty-title` + `p.meta`), `<noscript>`; `figcaption.bcard-foot` "Thông điệp ngày <span.bcard-date>".
- **Dữ liệu.** Không nhận dữ liệu từ server lúc render; script gọi `GET /api/blessing/today` (trả `{ date, blessing: { id, text } | null }`), lưu `localStorage` khoá `tmt.blessing`, `tmt.seed` (đọc ghi trong `try/catch`). Props: `variant: 'home' | 'page'` (kế hoạch Task 15): `home` ẩn khối khi trống, `page` hiện lá trống.
- **Biến thể.** `.bcard` (Trang chủ, rộng tối đa 30rem, bóng `--shadow-lying`); `.bcard--page` (trang riêng: lá 7:12, bóng `--shadow-lifted`, `.bcard-no` số La Mã ngày trong tháng ở đầu lá, dòng giải thích bên dưới).
- **Trạng thái.**
  - Đang tải: `data-state="loading"`, khung xương 3 vạch nhấp nháy và dòng trạng thái; `aria-busy`.
  - Trống (EX-13): Trang chủ ẩn cả khối (`data-blessing="hide-empty"`); trang riêng giữ lá bài, số La Mã chuyển `--ink-soft`, chữ "Hôm nay chưa có thông điệp mới." + "Các Reader đang chuẩn bị những thông điệp tiếp theo. Bạn quay lại sau nhé."
  - Lỗi: `data-state="error"`, "Chưa tải được thông điệp hôm nay. Kiểm tra kết nối mạng rồi thử lại." + nút Thử lại (gọi lại API). Không có ngày của API nên ẩn chân lá (ngày) và số La Mã, không lấy ngày theo đồng hồ máy.
  - Thành công: `data-state="ready"`, chữ Fraunces nghiêng hiện dần 0,6 s (tắt khi `prefers-reduced-motion`).
  - Tắt: không áp dụng.
  - Riêng: không có JavaScript thì dừng ở trạng thái tải, kèm dòng `noscript` nhắc bật JavaScript. Cỡ chữ theo độ dài (`data-length`, đặt khi điền chữ): `short` ≤ 160 ký tự cỡ lớn; `medium` ≤ 420 cỡ 21 px; `long` (tới 1.000 ký tự) lá nới tới 34rem, bỏ tỉ lệ 7:12, chữ 18 px đứng, canh trái.
- **Responsive.** Trang riêng: lá 19rem ở 360 px, 21rem ở 768 px, 22rem từ 1024 px.
- **Truy cập.** `figure aria-live="polite"`; nút Thử lại là `button` thật ≥ 44 px; số La Mã `aria-hidden` (ngày đầy đủ ở `figcaption`).
- **Lớp CSS.** `.blessing .bcard .bcard-main .bcard-text .bcard-skel .bcard-status .bcard-error .bcard-retry .bcard-foot .bcard-date .bcard-empty .bcard-empty-title` (public.css); `.bcard--page .bcard-no .bless-page .bless-intro .bless-note` (CSS riêng của trang).
- **GĐ · đã duyệt nội bộ 02/12/2026** (DS-133). Trang riêng hiện trạng thái trống thay vì ẩn (ẩn sẽ để lại trang rỗng); ngoại lệ đã ghi vào EX-13 (user-flows) và api-specification mục 4, 5.1. Số La Mã là đề xuất trang trí, bỏ được (Q-M15). Câu chữ không nói thông điệp chung hay riêng từng người (Q-A22).

### CMP-47. ErrorPage

| | |
|---|---|
| File dự kiến | `src/components/public/ErrorPage.astro`, dùng trong `src/pages/404.astro` và `500.astro` |
| Mục đích | Khung chung của trang lỗi: lá bài úp, mã lỗi nhỏ, tiêu đề, một câu giải thích không đổ lỗi, đường đi tiếp |
| Dùng ở | Mọi đường dẫn không có (404), `/dich-vu/{id}` không có hoặc đã tắt (404 biến thể gói), lỗi server (500) |
| Bản mẫu | [prototype/loi.html?ma=404](prototype/loi.html?ma=404), [?ma=404&loai=goi](prototype/loi.html?ma=404&loai=goi), [?ma=500](prototype/loi.html?ma=500) |
| Yêu cầu | api-specification mục 3, 4; kế hoạch Task 16 |

- **Cấu tạo.** `section.err > .wrap.err-grid`: CardBack nghiêng -4° (`.err-card`), `.err-copy` (`p.err-code.meta` "Mã lỗi 404", `h1.page-title.err-title`, `p.page-lead`, với 500 thêm `.err-retry`: nút `.btn-outline` "Tải lại trang" + mã sự cố `code.err-ref`), `nav.err-next` (NextLinks: Trang chủ, Gói dịch vụ, Nhắn qua Messenger).
- **Dữ liệu.** `kind: 'not_found' | 'package' | 'server'` (mã 404 hay 500 suy ra từ `kind`), `requestId?: string` (header `X-Request-Id`, chỉ trang 500), `links: SiteLinks | null`.
- **Biến thể.** 404 trang: "Không tìm thấy trang này". 404 gói (đường dẫn dưới `/dich-vu/`): "Gói này hiện không có trên website", Gói dịch vụ lên đầu hàng link; không in lại đường dẫn người xem đã gõ. 500: "Trang chưa tải được", câu "không phải do thao tác của bạn", nút Tải lại, mã sự cố để gửi kèm khi nhắn Messenger.
- **Trạng thái.** Đang tải, Trống, Thành công, Tắt: không áp dụng. Lỗi: chính là trạng thái của component. Riêng: 500 khi không đọc được `site_settings` (`links = null`) thì ẩn hàng Messenger và link liên hệ ở chân trang, câu cuối đổi thành "bạn quay lại sau ít phút nhé"; nút Tải lại và mã sự cố vẫn hiện.
- **Responsive.** 360 px: lá 84 px ở trên, rồi chữ, rồi hàng link; nút rộng hết dòng. 768 px: hai cột, lá 128 px. Từ 1024 px: lá 184 px | chữ tối đa 36rem.
- **Truy cập.** Một `h1`; lá `aria-hidden`; nút Tải lại là `button`; `meta robots noindex`. Header không đánh dấu mục hiện tại.
- **Lớp CSS.** `.err .err-grid .err-card .err-copy .err-code .err-title .err-retry .err-ref .err-next` (CSS riêng của loi.html; nên chuyển vào CSS chung khi triển khai).
- **GĐ.** Không dùng nút vàng ở trang lỗi (nút vàng dành cho đặt lịch).

## 5. Media

### CMP-48. AudioPlayer

| | |
|---|---|
| File dự kiến | `src/components/public/AudioPlayer.astro` (tên trong kế hoạch) + script nhỏ nâng cấp và điều khiển `<audio>` |
| Mục đích | Nút phát audio giới thiệu và audio hướng dẫn kết nối, có thanh tiến trình và thời gian |
| Dùng ở | `/` (ReaderSummary), `/ve-chung-toi` (ReaderCard), `/dich-vu/{id}` (PackageReaderBlock) |
| Bản mẫu | [prototype/ve-chung-toi.html#reader](prototype/ve-chung-toi.html#reader) (Mèo hai file, Lan Uyên một file, Jane chưa có file kết nối) |
| Yêu cầu | F-G05, F-A05, F-P04, BR-14, Q-A14, EX-12 |

- **Cấu tạo.** `div.audio[data-state][data-kind]` > `button.audio-btn` 44 px (icon `i-play`/`i-pause`) + `.audio-body` (`.audio-label`, `.audio-track > .audio-fill`, `.audio-time`, `.audio-error[role="alert"]`). Nâng cấp dần (D-06, theo quyết định của người bảo trì kỹ thuật (02/12/2026)): server render `<audio controls preload="none">` dùng được khi không có JavaScript; script thay bằng cấu tạo tự dựng ở trên và ẩn `controls` gốc. Test cả hai trạng thái (chưa nâng cấp có `controls`; đã nâng cấp có nút tự dựng).
- **Dữ liệu.** `src: string`, `label: string` (kế hoạch). Thêm (kế hoạch Task 11 đã thêm): `kind: 'intro' | 'connect' | 'both'` là prop bắt buộc, không có giá trị mặc định (D-06; bỏ mặc định `'intro'` của kế hoạch Foundation), `readerName: string` (cho `aria-label`). `src` ghép từ `MEDIA_BASE_URL` + `media.r2_key` của `intro_audio_id` hoặc `connection_audio_id`.
- **Biến thể.** Giới thiệu (`data-kind="intro"`, nền `--lilac-100`, nút đặc mực, nhãn "Nghe giới thiệu"); kết nối (`.audio--connect`, `data-kind="connect"`, nền giấy viền `--lilac-300`, nút viền mực, nhãn "Nghe hướng dẫn kết nối"); gộp (`data-kind="both"`, nhãn "Nghe giới thiệu và hướng dẫn kết nối") khi hai trường cùng một file. Trên `.band` trình phát giới thiệu đổi nền giấy.
- **Trạng thái.**
  - Đang tải: `data-state="loading"`, vòng quay `--gold-600` quanh nút.
  - Trống: Reader chưa có file kết nối thì không render trình phát thứ hai; `intro_audio_id` luôn có ở Reader đang hiện (VAL-13).
  - Lỗi: `data-state="error"`, nút xám `--ink-soft`, ẩn thanh và thời gian, hiện "Chưa phát được. Kiểm tra kết nối rồi bấm phát lại."
  - Thành công: `playing` (nút tạm dừng, thanh tiến trình `--gold-700`), `paused`, `idle`.
  - Tắt: không áp dụng.
  - Riêng: mỗi lúc chỉ phát một file; bấm trình phát khác thì trình phát đang chạy dừng lại.
- **Responsive.** Rộng tối đa 22rem; trong ReaderCard và PackageReaderBlock rộng hết cột.
- **Truy cập.** `aria-label` của nút đổi theo trạng thái và nêu tên Reader ("Nghe phần giới thiệu của Mèo", "Tạm dừng ...", "Nghe hướng dẫn kết nối của Mèo"); dòng lỗi `role="alert"`; thanh tiến trình `aria-hidden`.
- **Lớp CSS.** `.audio .audio--connect .audio-btn .audio-body .audio-label .audio-track .audio-fill .audio-time .audio-error .i-play .i-pause`.
- **Vấn đề mở.** EX-12 (kèm link mở file trực tiếp khi không phát được) là ĐX nên dòng lỗi chưa có link. Việc test kiểm tra `controls` so với nút tự dựng đã chốt theo D-06 (nâng cấp dần, test cả hai trạng thái). Nhãn gộp khi trùng file đã có cờ `introIsConnection` (DS-128, kế hoạch Task 8).

### CMP-49. DeckPhotos

| | |
|---|---|
| File dự kiến | `src/components/public/DeckPhotos.astro` |
| Mục đích | Ảnh các bộ bài Reader dùng trong phần Chi tiết; bấm mở ảnh gốc ở tab mới, không lightbox |
| Dùng ở | `/ve-chung-toi` (trong MoreDetails của ReaderCard) |
| Bản mẫu | [prototype/ve-chung-toi.html#reader-meo](prototype/ve-chung-toi.html#reader-meo) (mở Chi tiết) |
| Yêu cầu | F-A04, BR-13, VAL-13 |

- **Cấu tạo.** `ul.deck-photos > li > a.deck-photo` (`img` hoặc ảnh tạm `span.deck-ph`, huy hiệu `span.deck-photo-open` icon `i-external` ở góc, chữ ẩn "(mở ảnh gốc ở tab mới)") + `p.meta` "Bấm vào ảnh để xem ảnh gốc."
- **Dữ liệu.** `photos: ImageView[]`: ảnh công cụ trước (`reader_tools` → `tool_photos`, theo `sort_order`), ảnh riêng sau (`reader_deck_photos`); ảnh có mặt nhiều lần (cùng file, vd. hai công cụ dùng chung ảnh hoặc ảnh công cụ cũng là ảnh riêng) chỉ hiện một lần, ở vị trí đầu tiên; `readerName` cho `alt`.
- **Trạng thái.** Đang tải: ảnh `loading="lazy"` có `width`/`height`, khung nền `--lilac-100` giữ chỗ. Trống: không áp dụng (Reader đang hiện luôn có ít nhất một ảnh, VAL-13). Lỗi: ảnh hỏng để lại khung lilac (không thiết kế thêm). Thành công: lưới ảnh cắt khung 4:5. Tắt: không áp dụng. Riêng: hover viền `--gold-500`.
- **Responsive.** 2 cột dưới 600 px, 3 cột từ 600 px, 4 cột từ 1024 px.
- **Truy cập.** `alt` "Ảnh bộ bài của <tên>" (bảng `media` không có cột alt).
- **Lớp CSS.** `.deck-photos .deck-photo .deck-ph .deck-ph--own .deck-photo-open`.
- **GĐ.** Không lightbox (không cần JS, người xem vẫn thấy cả ảnh). **ĐX:** ghi tên công cụ dưới ảnh công cụ (cần thêm tên công cụ vào `ImageView`); lightbox xem ảnh trong trang.

### CMP-50. GuideInfographics

| | |
|---|---|
| File dự kiến | `src/components/public/GuideInfographics.astro` |
| Mục đích | Ảnh hướng dẫn bốc bài của một phương pháp; không cắt ảnh vì ảnh có chữ |
| Dùng ở | `/huong-dan-trai-bai` (trong GuideSection) |
| Bản mẫu | [prototype/huong-dan-trai-bai.html?open=tarot](prototype/huong-dan-trai-bai.html?open=tarot), lỗi: [?info=error&open=tarot](prototype/huong-dan-trai-bai.html?info=error&open=tarot) |
| Yêu cầu | F-D04, Q-M05 |

- **Cấu tạo.** `.ginfo-block > h3.sub-title + p.meta + ul.ginfo-list > li > a.ginfo` (ảnh `object-fit: contain` theo `width`/`height` của media, `.deck-photo-open`, chữ ẩn). Không có JS.
- **Dữ liệu.** `images: ImageView[]` (`draw_guide_infographics` theo `sort_order`), `methodLabel`.
- **Trạng thái.** Không có trạng thái tải riêng (như DeckPhotos, CMP-49; bản code không mang `.ginfo-skel`, `.ginfo-error` của bản mẫu sang để trang công khai không thêm JS). Đang tải: ảnh `loading="lazy"` có `width`/`height`, nền lilac giữ chỗ. Trống: không có ảnh thì ẩn cả khối. Lỗi: ảnh hỏng để lại khung lilac, link vẫn mở ảnh gốc ở tab mới. Thành công: ảnh. Tắt: không áp dụng. (Sửa theo code khi review toàn nhánh 08/12/2026.)
- **Responsive.** 1 cột tối đa 24rem trên điện thoại; 2 cột tối đa 34rem từ 600 px.
- **Truy cập.** Tên link ẩn "Ảnh hướng dẫn bốc bài Tarot, ảnh 1 (mở ở tab mới)".
- **Lớp CSS.** `.ginfo-block .ginfo-list .ginfo` (CSS riêng của component), `.deck-photo-open`.
- **ĐX.** Thêm trường alt hoặc chú thích cho ảnh infographic, hoặc quy định phần chữ Markdown phải bao trùm nội dung ảnh, vì người dùng trình đọc màn hình không đọc được chữ trong ảnh.

### CMP-51. VideoEmbed

| | |
|---|---|
| File dự kiến | Không có file `VideoEmbed.astro`: markup do `videoEmbedHtml` trong `src/shared/markdown.ts` sinh (nguồn duy nhất, không có iframe phía server), script `src/scripts/video.ts` tải trình phát khi bấm (system-architecture mục 7.3; TD-26; F26, theo quyết định của người bảo trì kỹ thuật (02/12/2026)) |
| Mục đích | Một dòng Markdown chỉ chứa link YouTube hoặc Facebook hiện thành video nhúng, tải lười, bấm mới tải trình phát |
| Dùng ở | Bất kỳ trường Markdown nào render qua Prose: `readers.full_bio` (Chi tiết của Reader), `packages.description` ("Về gói này"), các trường `draw_guides`, khoá `site_content` dạng Markdown |
| Bản mẫu | [prototype/dich-vu-goi.html?goi=tarot-basic&video=idle](prototype/dich-vu-goi.html?goi=tarot-basic&video=idle) (mục "Về gói này"; bảng Bản mẫu "Video trong Về gói này": chưa bấm, đang tải, đang phát, lỗi) |
| Yêu cầu | F-G07, INT-09, CON-03, TD-26, Q-A18 |

- **Cấu tạo.** `figure.video[data-state]` > `.video-frame` (16:9, nền `--lilac-100`, viền `--lilac-300`, bo `--r-panel`) chứa `.video-poster` (ảnh xem trước), `button.video-play` (tròn 64 px nền mực, icon `i-play`; cùng ngôn ngữ với nút của AudioPlayer), `.video-player` (chỗ chèn `<iframe>`), `.video-error[role="alert"]`; dưới khung `figcaption.video-link > a.link` "Xem video trên YouTube" (hoặc "trên Facebook") + icon `i-external` + chữ ẩn "(mở ở tab mới)", luôn hiện.
- **Dữ liệu.** Trình render Markdown nhận dòng chỉ chứa một link `youtube.com/watch?v=`, `youtu.be/`, hoặc link video `facebook.com`; tên miền khác, link có tên đăng nhập, mật khẩu hoặc cổng giữ nguyên là link thường (TD-26). `fb.watch` chưa nhận (TD-26). Ảnh xem trước YouTube: `https://i.ytimg.com/vi/<id>/hqdefault.jpg` (`width="480" height="360"`, đúng cỡ ảnh); Facebook không có ảnh xem trước ổn định thì để khung trống với nút phát. Trình phát: `https://www.youtube-nocookie.com/embed/<id>?autoplay=1`, `<iframe title="Video">`, chỉ chèn sau khi bấm.
- **Trạng thái.** Chưa bấm (`idle`): ảnh xem trước + nút phát, chưa tải gì của YouTube ngoài ảnh. Đang tải (`loading`): vòng quay `--gold-600` quanh nút (giữ cả khi giảm chuyển động, DS-61), `aria-busy`. Đang phát (`ready`): iframe thay ảnh và nút. Lỗi (`error`): ảnh và nút ẩn, khung hiện "Chưa tải được video. Bạn vẫn xem được trên YouTube bằng link bên dưới."; còn link dự phòng. Trống, Tắt: không áp dụng (không có dòng link thì không có component).
- **Responsive.** Rộng theo cột chữ, tối đa `--measure`; tỉ lệ 16:9 giữ nguyên ở mọi cỡ.
- **Truy cập.** Nút phát `aria-label="Phát video trong trang"`, cao 64 px; link dự phòng cao 44 px; iframe có `title`. Không tự phát khi tải trang. Lỗi tải khi focus đang ở nút phát (nút ẩn đi): focus chuyển sang link dự phòng.
- **Lớp CSS.** `.video .video-frame .video-poster .video-play .video-player .video-error .video-link` (public.css).
- **GĐ.** Câu chữ nút và link; vị trí đặt video thật vẫn chờ Q-A18, nhưng cách nhúng không phụ thuộc vị trí.

### CMP-52. MediaPicker

| | |
|---|---|
| File dự kiến | `src/components/admin/MediaPicker.tsx` (island, tên trong system-architecture) |
| Mục đích | Một trường ảnh hoặc audio trong form: xem trước, tên file, thông số, Tải file khác, Chọn từ thư viện, Gỡ |
| Dùng ở | `/admin/readers/[id]` (ảnh đại diện, audio giới thiệu, audio hướng dẫn kết nối) |
| Bản mẫu | [prototype/admin/reader-edit.html?id=meo](prototype/admin/reader-edit.html?id=meo) |
| Yêu cầu | F-AD02, BR-16, VAL-16, TD-13, TD-14, Q-A14 |

- **Cấu tạo.** `.media[data-kind][data-empty][data-state]` > `.media-thumb` (ảnh trong khung tỉ lệ lá bài `.media-thumb--card`; audio `.media-thumb--audio` có nút nghe thử `.media-play[aria-pressed]`) + `.media-info` (`.media-name`, `.media-meta` loại/kích thước/thời lượng, `.media-note`) + `.media-progress` (`.progress > .progress-fill`, %) + `.media-error` + `.media-actions` + `input.file-input` ẩn.
- **Dữ liệu.** `kind: 'image' | 'audio'`, `value: string | null` (media id: `readers.thumbnail_id`, `intro_audio_id`, `connection_audio_id`), `label`, `required: boolean`, `accept` (JPG, PNG, WebP; MP3, M4A). Upload: `POST /api/admin/media`; thông tin file từ `media` (`original_filename`, `content_type`, `size_bytes`, `width`, `height`).
- **Trạng thái.**
  - Đang tải: thanh tiến độ, %, tên file, nút Huỷ.
  - Trống: viền đứt, "Chưa có ảnh", nút "Tải ảnh lên".
  - Lỗi: sai loại ("Chỉ nhận JPG, PNG hoặc WebP" / "MP3 hoặc M4A"); quá 20 MB (ghi tên file, dung lượng thật và giới hạn); mất mạng giữa chừng (file cũ giữ nguyên); thiếu file khi hồ sơ đang hiện (lỗi validation).
  - Thành công: đã có file; file mới chưa lưu ghi "Ảnh mới sẽ lên website khi bạn bấm Lưu."
  - Tắt: cả form khoá khi đang lưu.
- **Responsive.** Dưới 600 px: ảnh 88 px, nút xuống hàng dưới; từ 600 px: ảnh 104 px, nút thẳng cột chữ.
- **Truy cập.** `progressbar` có `aria-valuenow`; vùng tiến độ `role="status"`; nút ghi rõ trường ("Gỡ ảnh đại diện"); khi lỗi focus quay về nút Tải lên.
- **Lớp CSS.** `.media .media-thumb .media-thumb--card .media-thumb--audio .media-play .media-info .media-name .media-meta .media-note .media-progress .media-progress-row .progress .progress-fill .media-error .media-actions .file-input`.
- **GĐ.** Giới hạn trên giao diện là trần kỹ thuật 20 MB mỗi file (TD-14); 300 KB / 10 MB của NFR-13 thuộc F-AD08 (ĐX, Q-M24) chưa áp dụng. Hộp "Chọn từ thư viện" (`GET /api/admin/media`) làm theo D-10 (theo quyết định của người bảo trì kỹ thuật (02/12/2026); page-specifications.md mục 5.1), bản mẫu chưa vẽ, chỉ báo bằng Snackbar.

### CMP-53. PhotoRows

| | |
|---|---|
| File dự kiến | `src/components/admin/PhotoRows.tsx` |
| Mục đích | Danh sách ảnh dạng hàng có lên, xuống, gỡ và nút Thêm ảnh (tối đa 20); ảnh tải lên chỉ gắn khi bấm Lưu |
| Dùng ở | `/admin/readers/[id]` (ảnh riêng của Reader), `/admin/catalog` (ảnh công cụ), `/admin/guides/[method]` (infographic) |
| Bản mẫu | [prototype/admin/guide-edit.html?method=tarot](prototype/admin/guide-edit.html?method=tarot), [prototype/admin/catalog.html#cong-cu](prototype/admin/catalog.html#cong-cu) |
| Yêu cầu | F-AD02, F-AD06, VAL-13, api-specification mục 3.8 |

- **Cấu tạo.** `fieldset.photo-block > legend + .hint + .photo-list > .photo-row (.photo-img, .photo-row-body > .photo-cap, .photo-actions > .icon-btn × 3) + .list-empty + .field-error + .list-foot (nút Thêm ảnh, .photo-count "x/20")`. Trong hồ sơ Reader có thêm lưới chỉ xem `.photo-grid > .photo` cho ảnh lấy từ công cụ đã chọn (DeckPhotoList; sửa ở Danh mục).
- **Dữ liệu.** `ids: string[]` (`deck_photo_ids`, `photo_ids`, `infographic_ids`), `max = 20`.
- **Trạng thái.** Đang tải: hàng tạm `.photo--uploading` có thanh tiến độ và nút Huỷ tải lên. Trống: "Chưa có ảnh…". Lỗi: sai loại (vd. HEIC), quá 20 MB, mất mạng (lỗi dưới danh sách); công cụ: bỏ ảnh làm một Reader đang hiện hết ảnh bộ bài thì lỗi nêu tên Reader (VAL-13). Thành công: ảnh mới ghi "Ảnh mới, lên website khi bạn bấm Lưu". Tắt: đủ 20 ảnh thì nút Thêm tắt; nút lên ở hàng đầu, xuống ở hàng cuối tắt.
- **Responsive.** Ảnh hàng 72 px; nút cùng hàng từ 600 px. Lưới ảnh công cụ ô ≥ 120 px (2 cột ở 360 px).
- **Truy cập.** Nút có `aria-label` nêu tên file; giữ focus sau khi lên, xuống, gỡ.
- **Lớp CSS.** `.photo-list .photo-row .photo-row-body .photo-img .photo-cap .photo-actions .photo--uploading .photo-grid .photo .list-empty .list-foot`, `.photo-block` (CSS riêng của guide-edit).
- **Ghi chú.** Bản mẫu reader-edit giữ code ảnh riêng cùng giao diện; bản thật dùng chung PhotoRows.

### CMP-54. MediaLibrary

| | |
|---|---|
| File dự kiến | `src/components/admin/MediaLibrary.tsx` (gồm MediaFileCard) |
| Mục đích | Thư viện ảnh và audio: xem trước, nghe thử, thông số, nơi đang dùng, Mở file, Xoá |
| Dùng ở | `/admin/media` |
| Bản mẫu | [prototype/admin/media.html](prototype/admin/media.html) |
| Yêu cầu | F-AD02, VAL-16, api-specification mục 6.9 |

- **Cấu tạo.** ListSection (CMP-80) với SegmentedFilter (Tất cả / Ảnh / Audio) > `ul.mf-list > li.mf[data-kind]` (`.mf-thumb` + `.mf-kind`, `.media-play`; `.mf-body`: `.mf-name`, `.mf-meta`, `.mf-use[data-used]` "Đang dùng ở n chỗ" với link tới trang sửa; `.mf-msg`; `p.mf-lock`; `.mf-actions`: `.mf-open`, nút Xoá) + LoadMore.
- **Dữ liệu.** `GET /api/admin/media?kind&page` (chỉ trả tổng của bộ lọc đang chọn, nên bộ lọc không có số đếm theo loại, CMP-73): `media.original_filename`, `content_type`, `width`, `height`, `size_bytes`, `created_at`, `uploaded_by`; `used_in: Usage[]` (nơi đang dùng; api-specification.md mục 6.9, D-08). Thời lượng audio đọc từ metadata ở trình duyệt (D1 không lưu).
- **Trạng thái.** Đang tải: khung xương `.mf-skel`. Trống: EmptyState; trống theo bộ lọc có nút Bỏ lọc. Lỗi: lỗi tải (LoadError); xoá bị 409 `IN_USE` (thông báo vàng nêu nơi vừa gắn); mất mạng, lỗi máy chủ, hết phiên (thông báo đỏ + Thử lại). Thành công: xoá xong Snackbar, focus sang file kế; file mới tải lên có viền vàng. Tắt: Xoá tắt khi file đang dùng (kèm "Gỡ file khỏi nơi đang dùng thì mới xoá được."); Mở file tắt khi đang xoá. Riêng: nghe thử đang phát (`aria-pressed`).
- **Responsive.** Điện thoại: hàng (ảnh 72 px trái, chữ phải, hành động dưới). Từ 768 px: lưới ô tối thiểu 200 px, ảnh 4:3 trên; 4 cột ở 1280 px (`.page--wide`).
- **Truy cập.** Nút nghe thử "Nghe thử <tên file>"; Xoá "Xoá file <tên>" + `aria-describedby` khi bị khoá; Mở file báo mở tab mới.
- **Lớp CSS.** `.mf-list .mf .mf-thumb .mf-kind .mf-body .mf-name .mf-meta .mf-use .mf-use-title .mf-msg .mf-lock .mf-actions .mf-open .mf-skel` (CSS riêng của media.html).
- **Đã chốt D-08 (theo quyết định của người bảo trì kỹ thuật (02/12/2026)).** "Đang dùng ở n chỗ" và khoá Xoá trước lấy từ `used_in` do `GET /api/admin/media` trả, tính theo tập bằng một truy vấn `UNION ALL` (api-specification.md mục 6.9). Không thêm bộ lọc "Chưa dùng" (ngoài phạm vi; ĐX nếu thư viện lớn).

### CMP-55. UploadQueue

| | |
|---|---|
| File dự kiến | `src/components/admin/UploadQueue.tsx` |
| Mục đích | Hàng tiến độ cho từng file đang tải lên thư viện (chọn được nhiều file), kiểm tra loại và dung lượng ở trình duyệt |
| Dùng ở | `/admin/media` (panel Tải file lên) |
| Bản mẫu | [prototype/admin/media.html](prototype/admin/media.html) |
| Yêu cầu | VAL-16, TD-14, Q-M24 |

- **Cấu tạo.** `ul.up-list > li.up-row[data-state]` (`.up-icon`, `.up-body` gồm `.up-name`, `.progress`, `.up-text`; `.up-act`). Nút chọn file `.up-pick` rộng cả hàng trên điện thoại.
- **Trạng thái.** Đang tải: thanh tiến độ, %, Huỷ. Trống: không có hàng nào (chỉ hiện nút chọn file). Lỗi: sai loại (nêu loại nhận), quá 20 MB (nêu dung lượng thật), mất mạng giữa chừng (Thử lại), hết phiên (báo đăng nhập lại tại dòng; XHR không thấy redirect của Access nên lỗi "mạng" được hỏi lại bằng `GET /api/admin/me` để phân biệt). Thành công: viền xanh, "Đã tải lên. File đã có trong thư viện.", nút Ẩn. Tắt: không áp dụng.
- **Truy cập.** `progressbar` có `aria-label` theo tên file; chữ trạng thái `role="status"`; nút có tên file.
- **Lớp CSS.** `.up-list .up-row .up-icon .up-body .up-name .up-text .up-act .up-pick` (CSS riêng của media.html).
- **GĐ.** Câu giới hạn "20 MB, sẽ chốt sau" mang `data-ph` cho tới khi Q-M24, F-AD08 được chốt. File tải lên ở thư viện chưa gắn vào đâu; ghi chú nhắc phải gắn ở trang sửa tương ứng.

## 6. Biểu mẫu và quản trị

### CMP-56. EntityForm

| | |
|---|---|
| File dự kiến | `src/components/admin/EntityForm.tsx` (island, tên trong system-architecture) |
| Mục đích | Khung form sửa một bản ghi: các khối trường, vùng thông báo đầu form, thanh lưu dính đáy, kiểm tra đụng độ. Không có bản nháp, không có trang xem trước khi xuất bản (F-AD09 là ĐX): Lưu là lên web. Ô Markdown có tab "Xem trước" riêng (CMP-64) |
| Dùng ở | `/admin/readers/[id]`, `/admin/packages/[id]`, `/admin/content?key=`, `/admin/guides/[method]`, `/admin/settings` |
| Bản mẫu | [prototype/admin/reader-edit.html](prototype/admin/reader-edit.html), [package-edit.html](prototype/admin/package-edit.html), [content.html?key=payment_summary](prototype/admin/content.html?key=payment_summary), [guide-edit.html?method=kinh-dich](prototype/admin/guide-edit.html?method=kinh-dich), [settings.html](prototype/admin/settings.html) |
| Yêu cầu | F-AD02, F-AD03, F-AD05, F-AD06, F-AD10, BR-16, api-specification mục 3.3, 7; system-architecture mục 4.4, 5.3 |

- **Cấu tạo.** `form > .notices` (FormNotice) + `fieldset#form-body.stack-panels > section.panel` (`.panel-head`: `h2.panel-title` + `p.panel-desc`; thân `.stack`/`.stack-sm`) + SaveBar. Màn hình sửa một mục nội dung có khối `dl.where` (`.where-row`: "Hiện ở" kèm link mở tab mới, "Trên website" kèm StatusPill).
- **Dữ liệu.** `fields` (bộ đọc giá trị từng trường), `expectedUpdatedAt` (`updated_at` của bản ghi, gửi kèm mọi `PUT`), `endpoint`, `viewUrl` (link "Xem trên website"), `isNew`.
- **Biến thể theo bản ghi.**

| Form | Khối | Nguồn |
|---|---|---|
| Hồ sơ Reader | Hiển thị (ActiveToggle), Thông tin cơ bản (`display_name` ≤ 80, `id` chỉ khi tạo mới với tiền tố `#reader-`, `lineage_id`), Ảnh đại diện, Giới thiệu (`short_bio` ≤ 600, `full_bio` Markdown ≤ 20.000), Sở trường và Đối tượng phù hợp (ListEditor), Công cụ (ChoiceList kèm số ảnh), Audio (MediaPicker + lựa chọn audio kết nối), Ảnh bộ bài (PhotoRows), Xoá (DangerZone) | `readers`, `reader_tools`, `reader_deck_photos` |
| Gói | Hiển thị, Thông tin cơ bản (`name` ≤ 120, `id` với tiền tố `/dich-vu/`, `category_id`, `method`), Giá và phạm vi (NumberField, RangeField, `follow_up_scope` ≤ 600), Kết quả nhận được (ChoiceList), Giới thiệu (`summary` ≤ 600, `description`), Reader nhận gói (ChoiceList), Xoá | `packages`, `offerings` |
| Nội dung chung | Một trường Markdown (câu mở đầu `tagline` là ô chữ thường), bản tiếng Anh | `site_content` |
| Hướng dẫn trải bài | Thông tin chung (`title` bắt buộc ≤ 120, `author`), Phần mở đầu (`body`), Cách 1 (`option_reader_draws`), Cách 2 (`option_self_draw`, với Tarot có hộp mẹo định dạng số lá), Ảnh infographic (PhotoRows) | `draw_guides`, `draw_guide_infographics` |
| Cài đặt chung | Đặt lịch (`booking_form_url` bắt buộc), Fanpage và Messenger, Email liên hệ (UrlField) | `site_settings` |

- **Trạng thái.**
  - Đang tải: khung xương (CMP-86), ví dụ sau "Tải lại bản mới nhất".
  - Trống: bản ghi mới, nút Lưu đổi chữ "Tạo hồ sơ" / "Tạo gói", ẩn khối Xoá; mục nội dung để trống: gợi ý theo cách của khoá (PG-19, bảng "Khi khoá trống"), vd. "Để trống rồi bấm Lưu thì website ẩn phần này.".
  - Lỗi: dữ liệu sai (tóm tắt đầu form đếm số chỗ, mỗi lỗi là link nhảy tới trường; lỗi ngay dưới ô; từ `400 VALIDATION_FAILED`, `fields[].code`); đụng độ `409 STALE_WRITE` (ConflictNotice); `409 ID_TAKEN` (lỗi ở ô đường dẫn); mất mạng; lỗi máy chủ (mã `X-Request-Id`); hết phiên `401`; `404` không tìm thấy.
  - Thành công: "Đã lưu. Nội dung đã lên website." + Xem trên website; biến thể bản ghi đang ẩn ("... đang ẩn nên chưa hiện"); biến thể vừa tạo; biến thể đã lưu khi để trống.
  - Tắt: Lưu tắt khi chưa có thay đổi hoặc đang lưu; cả `fieldset` tắt khi đang lưu; sau 409, Lưu tắt cho tới khi tải lại.
  - Riêng: `pristine` → `dirty` → `saving` → `saved` / `invalid` / `conflict` / `network` / `server` / `session`. Rời trang khi còn thay đổi chưa lưu thì cảnh báo `beforeunload`.
- **Responsive.** Một cột ở mọi cỡ (`.page` 46rem).
- **Truy cập.** Một `h1`; mỗi khối là `section` có `h2`; thông báo lỗi nhận focus (`tabindex="-1"`), thông báo thành công không lấy focus; trạng thái lưu `role="status"`.
- **Lớp CSS.** `.panel .panel-head .panel-title .panel-desc .stack .stack-sm .stack-panels .notices .where .where-row`.
- **GĐ.** Lưu thành công không kéo người dùng lên đầu form dài: thanh lưu báo "Đã lưu lúc HH:MM" kèm "Xem trên website". Vai trò reader mở hồ sơ người khác, gói, nội dung chung: chỉ thấy lời nhắc thoả thuận Q-A21, không bị chặn. Đường dẫn (slug) chỉ hiện khi tạo mới, gợi ý từ tên (bỏ dấu, đ thành d) cho tới khi người dùng tự sửa. `display_name` giới hạn 80 theo CHECK của database-design mục 5.4 (api-specification mục 3.8 ghi 120: cần sửa một trong hai).
- **Ghi chú.** Bản mẫu reader-edit, package-edit, settings có code form riêng (cùng giao diện và trạng thái); content và guide-edit dùng `EntityForm` chung trong admin.js. Bản thật dùng một island chung.

### CMP-57. TextField

| | |
|---|---|
| File dự kiến | `src/components/admin/TextField.tsx` (gồm CharCounter) |
| Mục đích | Ô nhập chữ một dòng hoặc nhiều dòng có nhãn trên, gợi ý, bộ đếm ký tự, lỗi ngay dưới ô |
| Dùng ở | Mọi form quản trị |
| Bản mẫu | [prototype/admin/reader-edit.html](prototype/admin/reader-edit.html) |
| Yêu cầu | api-specification mục 3.8, VAL-19 |

- **Cấu tạo.** `.field > label.label (+ span.opt "không bắt buộc") + p.hint + input.input | textarea.textarea + .field-foot (p.hint, span.counter[data-counter-for]) + p.field-error`. Biến thể có tiền tố `.prefix-input > span.prefix + input` (ô đường dẫn `#reader-`, `/dich-vu/`); `.readonly-value` cho giá trị chỉ đọc; `.path` chữ đơn cách cho đường dẫn và mã.
- **Dữ liệu.** `name`, `label`, `value`, `maxLength` (`data-max`), `required`, `hint`, `error`.
- **Trạng thái.** Đang tải, Trống, Thành công: không áp dụng (do EntityForm). Lỗi: viền và chữ `--danger-700` + icon, `aria-invalid`; quá giới hạn thì bộ đếm đỏ đậm (`.is-over`). Tắt: `disabled`, và `readonly`. Riêng: hover, focus (viền mực 2 px).
- **Truy cập.** `label for`; `aria-describedby` trỏ tới lỗi và gợi ý; viền ô `--line-strong` (3,9:1, đạt WCAG 1.4.11); bộ đếm `aria-hidden` (giới hạn nằm trong gợi ý).
- **Lớp CSS.** `.field .label .opt .hint .input .textarea .field-foot .counter .is-over .field-error .prefix-input .prefix .readonly-value .path`.

### CMP-58. SelectField

| | |
|---|---|
| File dự kiến | `src/components/admin/SelectField.tsx` |
| Mục đích | Chọn một giá trị trong danh sách; có dòng xem trước "Website hiện: ..." khi cần |
| Dùng ở | Dòng chảy (`lineage_id`) ở hồ sơ Reader, nhóm (`category_id`) và phương pháp (`method`) ở gói, loại công cụ ở Danh mục, bộ lọc nhật ký |
| Bản mẫu | [prototype/admin/reader-edit.html](prototype/admin/reader-edit.html) |
| Yêu cầu | F-AD02, F-AD03, Q-C11 |

- **Cấu tạo.** `.select-wrap > select.select` (chevron vẽ bằng CSS) + `p.preview` (vd. "Website hiện: Trung Hoa, Đạo Trương Quả Lão.") + link sửa ở Danh mục.
- **Trạng thái.** Đang tải, Thành công: không áp dụng. Trống: chưa chọn ("Chọn dòng chảy"). Lỗi: "Hãy chọn một dòng chảy." Tắt: khi form đang lưu.
- **Ghi chú.** `method` không có Kinh Dịch (Q-C11). Ở 360 px select cắt bớt tên nhóm 1 (rất dài); danh sách tuỳ chọn của hệ điều hành vẫn hiện đủ.
- **Lớp CSS.** `.select-wrap .select .preview`.

### CMP-59. NumberField

| | |
|---|---|
| File dự kiến | `src/components/admin/NumberField.tsx` (MoneyField, UnitField) |
| Mục đích | Ô số có đơn vị phía sau và dòng xem trước dùng đúng câu chữ trang công khai |
| Dùng ở | `/admin/packages/[id]`: giá (`price_vnd`, đơn vị "đ"), số câu hỏi (`max_questions`, đơn vị "câu hỏi") |
| Bản mẫu | [prototype/admin/package-edit.html?id=tarot-basic](prototype/admin/package-edit.html?id=tarot-basic) |
| Yêu cầu | VAL-14, VAL-22, EX-11 |

- **Cấu tạo.** `.prefix-input.affix-short > input.input.num + span.prefix.prefix--end` + `p.preview`.
- **Trạng thái.** Đang tải, Thành công: không áp dụng. Trống: giá trống thì xem trước "Website hiện: Liên hệ, kèm link nhắn qua Messenger."; số câu hỏi trống thì "trang gói không hiện dòng này". Lỗi: "99k", 0, chữ: ẩn xem trước, lỗi "Chỉ nhập chữ số, vd. 99.000. Để trống nếu muốn website hiện Liên hệ." Tắt: khi đang lưu.
- **Truy cập.** `inputmode="numeric"`; đơn vị `aria-hidden`; dòng xem trước nối bằng `aria-describedby`.
- **Lớp CSS.** `.prefix-input .affix-short .num .prefix .prefix--end .preview`.
- **GĐ.** Nhập dạng text (không `type="number"`), chấp nhận dấu chấm, phẩy, khoảng trắng; rời ô thì định dạng kiểu vi-VN (99.000). Dòng xem trước thay cho trang xem trước (F-AD09 là ĐX).

### CMP-60. RangeField

| | |
|---|---|
| File dự kiến | `src/components/admin/RangeField.tsx` |
| Mục đích | Khoảng số "Từ [3] đến [5] ngày" cho thời gian nhận kết quả |
| Dùng ở | `/admin/packages/[id]` (`turnaround_days_min`, `turnaround_days_max`, mặc định 3 và 5) |
| Bản mẫu | [prototype/admin/package-edit.html](prototype/admin/package-edit.html) |
| Yêu cầu | VAL-21, Q-A09 |

- **Cấu tạo.** `fieldset.field > .range-row > label.range-part × 2` + `p.preview` "3–5 ngày kể từ ngày hoàn thành thanh toán".
- **Trạng thái.** Đang tải, Trống, Thành công: không áp dụng. Lỗi: đầu lớn hơn sau, ô trống hoặc nhỏ hơn 1: viền đỏ cả hai ô, một dòng lỗi chung, ẩn xem trước. Tắt: khi đang lưu.
- **Responsive.** Hai ô rộng 4.5rem trên cùng một hàng.
- **Lớp CSS.** `.range-row .range-part .preview`.

### CMP-61. UrlField

| | |
|---|---|
| File dự kiến | `src/components/admin/UrlField.tsx` |
| Mục đích | Ô link kèm nút "Mở thử" mở giá trị đang có trong ô ở tab mới |
| Dùng ở | `/admin/settings` (`booking_form_url`, `fanpage_url`, `messenger_url`) |
| Bản mẫu | [prototype/admin/settings.html](prototype/admin/settings.html) |
| Yêu cầu | VAL-23, Q-M22, EX-20, F-AD10 |

- **Cấu tạo.** `.url-row > input.input[type="url"] + button.btn.btn-outline.btn-sm[data-try]`.
- **Trạng thái.** Đang tải, Thành công: không áp dụng (do EntityForm). Trống: trường không bắt buộc để trống thì website ẩn link tương ứng. Lỗi: thiếu (link form), `http://` (câu lỗi riêng), không bắt đầu bằng `https://`, sai dạng. Tắt: Mở thử tắt khi ô trống, link chưa hợp lệ hoặc đang lưu.
- **Responsive.** Nút dưới ô trên điện thoại; cạnh ô, cao 48 px, từ 600 px.
- **Truy cập.** Nút có phần chữ ẩn nêu link nào và mở tab mới.
- **Lớp CSS.** `.url-row`.
- **GĐ.** Đổi link form có cảnh báo "đổi link là đổi mọi nút Đặt lịch" và nhắc khách tự sửa danh sách Reader, gói trong Google Form; sau khi lưu nhắc bấm Mở thử (EX-20).

### CMP-62. ChoiceList

| | |
|---|---|
| File dự kiến | `src/components/admin/ChoiceList.tsx` |
| Mục đích | Danh sách checkbox hoặc radio dạng hàng cao 56 px |
| Dùng ở | Hồ sơ Reader (công cụ `tool_ids`; audio kết nối), gói (`deliverables`; Reader nhận gói `offerings`) |
| Bản mẫu | [prototype/admin/reader-edit.html](prototype/admin/reader-edit.html), [prototype/admin/package-edit.html](prototype/admin/package-edit.html) |
| Yêu cầu | F-AD02, F-AD03, Q-A14, Q-C05, VAL-20, EX-10 |

- **Cấu tạo.** `.choice-list > label.choice > input + .choice-text (tên + small dòng phụ)`.
- **Biến thể.**
  - Công cụ: dòng phụ là số ảnh bộ bài của công cụ.
  - Audio hướng dẫn kết nối (radio): "Dùng cùng file giới thiệu" / "Dùng file riêng" / "Chưa có"; mỗi lựa chọn ghi website sẽ hiện mấy nút nghe. "Dùng cùng file" lưu `connection_audio_id = intro_audio_id` (GĐ).
  - Kết quả nhận được: nhãn giống trang gói công khai.
  - Reader nhận gói: dòng phụ là dòng chảy; Reader có hồ sơ đang ẩn có `small.warn` "Hồ sơ đang ẩn nên chưa hiện ở trang gói". Khối Hiển thị của form gói có ghi chú `p.reader-note` "Reader nhận gói, hiện ở trang gói: ..."; không có Reader nào đang hiện được chọn thì ghi chú nền `--gold-50` "Trang gói sẽ ghi Sắp ra mắt và không có nút Đặt lịch" (cảnh báo, không chặn lưu).
- **Trạng thái.** Đang tải, Thành công: không áp dụng. Trống: chưa chọn mục nào. Lỗi: lỗi ở `fieldset` + `.field-error` (vd. bật hiển thị mà chưa chọn kết quả nào; "Dùng cùng file" khi chưa có file giới thiệu). Tắt: mục `disabled`. Riêng: mục đã chọn nền `--lilac-50`.
- **Lớp CSS.** `.choice-list .choice .choice-text`, `.reader-note` (CSS riêng của package-edit).
- **GĐ.** Bỏ chọn một Reader trong gói gửi đi thành `offering.is_active = false` (giữ bản ghi). Giao diện không phân biệt "chưa từng nhận" và "tạm ngừng" vì F-AD12 là ĐX.

### CMP-63. EnglishFieldDisclosure

| | |
|---|---|
| File dự kiến | `src/components/admin/EnglishFieldDisclosure.tsx` |
| Mục đích | Mở thêm ô tiếng Anh ngay dưới ô tiếng Việt, không làm rối form |
| Dùng ở | Mọi trường `LocText`, `LocMarkdown` (bản mẫu: mô tả ngắn, giới thiệu chi tiết, tên gói, thông điệp, nội dung chung...) |
| Bản mẫu | [prototype/admin/reader-edit.html](prototype/admin/reader-edit.html) |
| Yêu cầu | F-AD11, VAL-19, NFR-06, TD-09 |

- **Cấu tạo.** `details.en-more > summary` "Thêm bản tiếng Anh (không bắt buộc)" + `.en-body` (TextField hoặc MarkdownEditor cho khoá `en`).
- **Trạng thái.** Đang tải, Trống, Lỗi, Thành công: không áp dụng (theo trường bên trong). Tắt: ẩn toàn bộ khi chưa làm F-AD11 (bảng Bản mẫu có công tắc). Riêng: đóng (mặc định), mở; để trống thì website dùng bản tiếng Việt.
- **Lớp CSS.** `.en-more .en-body`.
- **Ghi chú.** F-AD11 thuộc giai đoạn 2. Tiếng Anh cho trường danh sách (`LocList`) chưa thiết kế.

### CMP-64. MarkdownEditor

| | |
|---|---|
| File dự kiến | `src/components/admin/MarkdownEditor.tsx` (island, tên trong system-architecture) |
| Mục đích | Soạn trường Markdown với thanh công cụ (In đậm, In nghiêng, Tiêu đề nhỏ, Danh sách, Chèn link) và hai tab "Soạn" / "Xem trước" ngay trong ô |
| Dùng ở | `full_bio`, `description` (cả bản tiếng Anh), các khoá `site_content`, các trường `draw_guides` |
| Bản mẫu | [prototype/admin/content.html?key=process_steps](prototype/admin/content.html?key=process_steps), [reader-edit.html](prototype/admin/reader-edit.html) (ô "Giới thiệu chi tiết") |
| Yêu cầu | TD-10, F-AD05, F-AD06, api-specification mục 3.8, system-architecture mục 7.3, DS-139 |

- **Cấu tạo.** `.md[data-view="write|preview"]` gồm ba phần:
  1. `.md-tabs[role="tablist"]` > `button.md-tab[role="tab"][data-tab="write"]` "Soạn" và `button.md-tab[role="tab"][data-tab="preview"]` "Xem trước". Tab đang chọn: chữ mực đậm, nền `--lilac-50`, gạch chân 3 px `--gold-600` liền với vùng bên dưới.
  2. `.md-panel.md-write[role="tabpanel"]`: `.md-toolbar[role="toolbar"] > button.md-btn × 5` + `textarea.textarea` tự cao theo nội dung (tối đa khoảng 560 px).
  3. `.md-panel.md-preview[role="tabpanel"][tabindex="0"][hidden]`: `p.md-preview-note` "Chữ sẽ hiện trên website như dưới đây. Bấm Soạn để sửa tiếp." + `.md-preview-body.md-prose` (chữ đã render).

  Dưới khối là `.field-foot` (gợi ý, bộ đếm 20.000).
- **Xem trước.** Tab "Xem trước" hiện Markdown như trên website: cùng hàm render của Worker (hàm thuần trong `src/shared/`: `markdown-it`, HTML thô tắt), chạy trong island. `.md-prose` dùng cùng kiểu chữ với `.prose` của trang công khai; `#`, `##` thành `h3`, từ `###` thành `h4` như phần lớn trang của website (mô tả dài trong thẻ Reader lùi một cấp, CMP-21). Link chỉ thành link khi là http(s) hoặc mailto; HTML người nhập hiện thành chữ thường. Dòng chỉ chứa link YouTube hoặc Facebook (CMP-51) không tải trình phát mà hiện khung chờ `p.md-pv-video` "Website hiện khung video YouTube ở đây.". Đây không phải trang xem trước khi xuất bản (F-AD09 vẫn là ĐX); Lưu vẫn là lên web ngay. Đổi tab không tính là thay đổi chưa lưu.
- **Gợi ý video.** Gợi ý dưới ô của các trường Markdown chính (`full_bio`, `description`, phần mở đầu hướng dẫn) có câu: "Muốn chèn video: dán link YouTube hoặc Facebook trên một dòng riêng, website sẽ hiện thành khung video." (CMP-51).
- **Trạng thái.**
  - Đang tải, Thành công: không áp dụng.
  - Trống: để trống thì website làm theo cách của khoá (PG-19, bảng "Khi khoá trống"): phần lớn khoá bị ẩn (gợi ý dưới ô); `tagline` và `scope_disclaimer` dùng câu mặc định trong i18n (api-specification mục 4); `energy_connection` ẩn ở Trang chủ và Quy trình, dùng câu dự phòng ở trang riêng của từng gói. Hai cách sau có gợi ý và thông báo vàng ghi rõ câu mặc định. Tab Xem trước khi ô trống: ẩn `p.md-preview-note`, thân có `data-empty` và hiện `p.md-pv-empty` "Chưa có nội dung để xem trước." (chữ nghiêng `--ink-soft`).
  - Lỗi: quá 20.000 ký tự. Ô bị đánh dấu lỗi (`aria-invalid`) trong lúc đang ở tab Xem trước thì tự về tab Soạn để thấy viền đỏ và lời nhắn.
  - Tắt: khi đang lưu (cả hai tab `disabled`).
  - Riêng: Soạn (mặc định), Xem trước. Link nhảy tới ô (danh sách lỗi, danh sách "còn thiếu" của DS-136) mở lại tab Soạn trước khi focus ô. Về tab Soạn thì đo lại chiều cao ô.
- **Truy cập.** Toolbar có `aria-label`; mỗi nút có `aria-label` tiếng Việt, cao 44 px. Tab theo mẫu WAI-ARIA Tabs: `aria-selected`, `aria-controls`, `aria-labelledby`, tabindex lưu động (chỉ tab đang chọn nhận Tab), phím mũi tên trái, phải, Home, End chuyển tab; mỗi tab cao 44 px. `tablist` có `aria-label` "Soạn hoặc xem trước <tên trường>". Vùng xem trước nhận focus (`tabindex="0"`) và giữ `lang` của ô (ô tiếng Anh `lang="en"`). Viền focus: cả khối khi con trỏ ở ô soạn (`.md:has(.textarea:focus)`); tab và vùng xem trước có viền focus riêng.
- **Lớp CSS.** `.md .md-toolbar .md-btn .md-tabs .md-tab .md-panel .md-write .md-preview .md-preview-note .md-preview-body .md-prose .md-pv-video .md-pv-empty` (admin.css).
- **GĐ · đã duyệt nội bộ 02/12/2026** (DS-139). Bản mẫu dùng bộ render rút gọn, escape mọi HTML; bản thật dùng đúng `markdown-it` của website. Ngắt dòng theo kế hoạch Foundation Task 7 (`breaks: true`): một lần xuống dòng trong đoạn thành `<br>`, ở cả website lẫn tab Xem trước; tài liệu kiến trúc chưa ghi cấu hình này (mục 12).

### CMP-65. ListEditor

| | |
|---|---|
| File dự kiến | `src/components/admin/ListEditor.tsx` (island, tên trong system-architecture) |
| Mục đích | Danh sách nhiều dòng chữ: thêm, xoá, đưa lên, đưa xuống bằng nút (không kéo thả) |
| Dùng ở | `/admin/readers/[id]`: `specialties`, `suited_audience` |
| Bản mẫu | [prototype/admin/reader-edit.html](prototype/admin/reader-edit.html) |
| Yêu cầu | F-AD02, api-specification mục 3.8 (≤ 20 dòng × 120 ký tự) |

- **Cấu tạo.** `.list-ed[data-list-editor] > .list-rows > .list-row (input + .row-actions > .icon-btn × 3) + .list-empty + .list-foot (nút Thêm, .list-count)`.
- **Trạng thái.** Đang tải, Thành công: không áp dụng. Trống: "Chưa có sở trường nào". Lỗi: dòng trống hoặc quá 120 ký tự (lỗi ngay dưới ô). Tắt: đủ 20 dòng thì nút Thêm tắt; nút lên ở dòng đầu, xuống ở dòng cuối tắt.
- **Responsive.** Đến 420 px nút xuống dưới ô; rộng hơn thì cùng hàng.
- **Truy cập.** Ô có `aria-label` "Sở trường 2"; nút ghi rõ nội dung ("Đưa “Công việc” lên trên", "Xoá “Công việc”"); giữ focus sau thao tác.
- **Lớp CSS.** `.list-ed .list-rows .list-row .row-actions .icon-btn .list-empty .list-foot`.
- **ĐX.** Sở trường hiện công khai trên thẻ Reader nhưng API không kiểm tra chủ đề tình cảm cho trường này; đề xuất áp `isRomanceTopic` cho `specialties`. Hiện chỉ có dòng nhắc trong gợi ý.

### CMP-66. ActiveToggle

| | |
|---|---|
| File dự kiến | `src/components/admin/ActiveToggle.tsx` (gồm ReadinessChecklist) |
| Mục đích | Công tắc "Hiện trên website" (`is_active`) với danh sách kiểm tra đủ nội dung; mục thiếu là link nhảy tới trường |
| Dùng ở | `/admin/readers/[id]`, `/admin/packages/[id]` |
| Bản mẫu | [prototype/admin/reader-edit.html?new=1](prototype/admin/reader-edit.html?new=1) |
| Yêu cầu | VAL-13, `readers_active_complete`, `packages_active_complete`, EX-10 |

- **Cấu tạo.** `.switch-row > .switch-text (nhãn + StatusPill) + input.switch[type="checkbox"][role="switch"]` + `details.ready > summary + ul.ready-list > li.is-ok | li.is-missing`.
- **Dữ liệu.** Reader: ảnh đại diện, mô tả ngắn, giới thiệu chi tiết, ≥ 1 sở trường, audio giới thiệu, ≥ 1 công cụ, ≥ 1 ảnh bộ bài (tính cả ảnh công cụ). Gói: mô tả ngắn, giới thiệu chi tiết, ≥ 1 kết quả nhận được.
- **Trạng thái.** Đang tải, Lỗi: không áp dụng (lỗi validation thuộc EntityForm; API vẫn kiểm tra lại). Trống: hồ sơ mới mặc định đang ẩn. Thành công: "Đang hiện" / "Đang ẩn"; trước khi lưu "Sẽ hiện sau khi bấm Lưu" / "Sẽ ẩn sau khi bấm Lưu". Tắt: công tắc khoá khi chưa đủ nội dung; danh sách tự mở khi hồ sơ đang hiện bị thiếu mục.
- **Truy cập.** Checkbox `role="switch"` có nhãn; công tắc vẽ 52 × 32 px nên vùng chạm đạt 44 px nhờ nhãn bấm được: `.switch-text .label` cao 44 px ở form Reader, gói; ở danh sách thông điệp, cả viên trạng thái và công tắc nằm trong `label.bl-switch` cao 48 px (DS-70). Trạng thái bằng chữ, không chỉ màu; icon đủ (dấu tích) và thiếu (vòng đứt) khác hình.
- **Lớp CSS.** `.switch-row .switch-text .switch .state-pill .ready .ready-list .is-ok .is-missing`.
- **GĐ.** Tắt hiển thị một bản ghi đang hiện phải qua ConfirmDialog. Khoá trước công tắc để Reader không rành kỹ thuật biết vì sao chưa bật được, thay vì nhận lỗi 400 sau khi bấm Lưu.

### CMP-67. SaveBar

| | |
|---|---|
| File dự kiến | `src/components/admin/SaveBar.tsx` (dùng trong EntityForm và chế độ đổi thứ tự của EntityList) |
| Mục đích | Thanh lưu dính đáy: trạng thái lưu + nút Lưu vàng + link Xem trên website sau khi lưu |
| Dùng ở | Form có thanh lưu; `/admin/readers`, `/admin/packages` (Lưu thứ tự) |
| Bản mẫu | [prototype/admin/reader-edit.html](prototype/admin/reader-edit.html) |
| Yêu cầu | F-AD02, F-AD03, api-specification mục 6.7 |

- **Cấu tạo.** `.savebar > .save-state (p.save-status[data-tone][role="status"] + a.save-link) + button.btn.btn-gold`. `body.has-savebar` chừa chỗ ở đáy trang.
- **Trạng thái.** Đang tải: không áp dụng. Trống: "Chưa có thay đổi" (Lưu tắt). Lỗi: `data-tone="error"`: "Chưa lưu: có bản mới hơn", "Chưa lưu được: mất mạng", "... lỗi hệ thống", "... hết phiên". Thành công: `data-tone="ok"` "Đã lưu lúc HH:MM" + Xem trên website (chỉ khi bản ghi đang hiện). Tắt: chưa sửa hoặc đang lưu. Riêng: `data-tone="dirty"` chấm vàng "Có thay đổi chưa lưu"; đang lưu nút `aria-busy` + vòng quay, chữ "Đang lưu"; nhãn nút "Lưu", "Tạo hồ sơ", "Tạo gói", "Lưu thứ tự".
- **Responsive.** Dưới 768 px: dải trắng dính đáy toàn chiều ngang (`--savebar-h` 72 px, bóng `--shadow-bar`). Từ 768 px: viên bo tròn nổi cách đáy 16 px.
- **Lớp CSS.** `.savebar .save-state .save-status .save-link .has-savebar`.

### CMP-68. ConfirmDialog

| | |
|---|---|
| File dự kiến | `src/components/admin/ConfirmDialog.tsx` |
| Mục đích | Xác nhận thao tác phá huỷ hoặc làm ẩn nội dung; giải thích khi không xoá được |
| Dùng ở | Reader (ẩn, xoá), gói (ẩn, xoá), danh mục và chủ đề (xoá, không xoá được vì đang dùng), thông điệp (xoá), media (xoá) |
| Bản mẫu | [prototype/admin/reader-edit.html](prototype/admin/reader-edit.html), [prototype/admin/catalog.html](prototype/admin/catalog.html), [prototype/admin/blessings.html](prototype/admin/blessings.html) |
| Yêu cầu | CON-14, api-specification mục 6.3, 7 (`ACTIVE_CANNOT_DELETE`, `IN_USE`) |

- **Cấu tạo.** `dialog.dlg > .dlg-body > h2.dlg-title + nội dung (.dlg-list hậu quả; .dlg-quote trích thông điệp; .dlg-file tên file) + .dlg-actions` (nút an toàn `.btn-outline` "Giữ lại" / "Huỷ" đứng trước, nút `.btn-danger-solid` hoặc `.btn-ink`).
- **Biến thể.** "Ẩn Mèo khỏi website?" (nhắc danh sách Reader trong Google Form chung không tự đổi theo); "Ẩn gói X khỏi website?" (trang `/dich-vu/<id>` sẽ báo không tìm thấy, link đã chia sẻ hỏng trong thời gian ẩn); "Xoá vĩnh viễn hồ sơ Mèo?" (gỡ khỏi mọi gói, media vẫn còn, nhật ký giữ bản trước); "Xoá vĩnh viễn gói X?"; InUseDialog "Chưa xoá được" (409 `IN_USE`: nơi đang dùng là link tới trang sửa, cách gỡ, gợi ý bấm Sửa nếu chỉ muốn đổi tên; biến thể "Trong lúc bạn xác nhận, mục này vừa được dùng ở nơi khác."), nút "Đã hiểu".
- **Trạng thái.** Đang tải: nút xác nhận `aria-busy` khi đang xoá. Trống, Thành công: không áp dụng (kết quả hiện bằng Snackbar hoặc FormNotice). Lỗi: lỗi khi xoá hiện ở thông báo đầu danh sách hoặc form. Tắt: không áp dụng. Riêng: mở/đóng; Huỷ hộp ẩn thì công tắc bật lại.
- **Responsive.** Nút xếp dọc (nút an toàn trên cùng) dưới 600 px, ngang từ 600 px.
- **Truy cập.** `<dialog>` `showModal`, `aria-labelledby`; nút an toàn nhận focus đầu; Esc đóng; đóng thì focus trả về nút đã mở hộp.
- **Lớp CSS.** `.dlg .dlg-body .dlg-title .dlg-list .dlg-actions .btn-danger-solid`, `.dlg-quote` (blessings), `.dlg-file` (media).
- **GĐ.** Xoá không bắt gõ lại tên: người dùng không rành kỹ thuật và bản ghi phải đang ẩn mới xoá được.

### CMP-69. DangerZone

| | |
|---|---|
| File dự kiến | `src/components/admin/DangerZone.tsx`, dùng trong `ReaderForm` và `PackageForm` |
| Mục đích | Khối "Xoá hồ sơ" / "Xoá gói" cuối form |
| Dùng ở | `/admin/readers/[id]`, `/admin/packages/[id]` |
| Bản mẫu | [prototype/admin/reader-edit.html](prototype/admin/reader-edit.html) |
| Yêu cầu | CON-14, `409 ACTIVE_CANNOT_DELETE` |

- **Cấu tạo.** `section.panel#delete-panel` + nút `.btn-danger` mở ConfirmDialog.
- **Trạng thái.** Đang tải, Trống, Lỗi, Thành công: không áp dụng (xoá xong quay về danh sách và báo Snackbar). Tắt: nút tắt khi bản đã lưu đang hiện, kèm hướng dẫn "Tắt Hiện trên website, bấm Lưu, rồi quay lại đây". Ẩn ở chế độ thêm mới.
- **Lớp CSS.** `.panel .btn-danger`.

### CMP-70. EntityList

| | |
|---|---|
| File dự kiến | `src/components/admin/EntityList.tsx` (gồm ListToolbar và chế độ đổi thứ tự) |
| Mục đích | Danh sách bản ghi trên điện thoại (không dùng bảng): mỗi hàng là link lớn tới form sửa; có chế độ đổi thứ tự bằng nút lên/xuống |
| Dùng ở | `/admin/readers`, `/admin/packages` (theo nhóm) |
| Bản mẫu | [prototype/admin/readers.html](prototype/admin/readers.html), [prototype/admin/packages.html](prototype/admin/packages.html) |
| Yêu cầu | F-AD02, F-AD03, api-specification mục 6.7, EX-10, VAL-13 |

- **Cấu tạo.**
  - ListToolbar `.list-toolbar`: "Thêm Reader" / "Thêm gói" (`.btn-ink.btn-sm`, mở form `?new=1`), "Đổi thứ tự" (`.btn-outline.btn-sm`, icon `i-reorder`), `p.list-summary` ("4 hồ sơ: 3 đang hiện, 1 đang ẩn.").
  - `ul.ent-list[data-mode="list"|"reorder"] > li.ent-row > a.ent-link` (hoặc `div.ent-link` khi đổi thứ tự): `.ent-pos` (số vị trí, chỉ khi đổi thứ tự), `.ent-thumb[data-empty]` (ảnh tỉ lệ lá bài), `.ent-body` (`.ent-name` > `.ent-name-text` + `.tag.tag--mine`; `.ent-sub`; `.ent-meta` > StatusPill + `.tag.tag--warn` "Còn thiếu N mục"), `.ent-price[data-empty]` (gói), `svg.ent-chev`, `.ent-move` (hai `.icon-btn`).
  - Gói theo nhóm (GroupedEntityList): `section.ent-group > .ent-group-head > h2.ent-group-title` + `ul.ent-list`; nhóm không có gói là `.ent-group-empty` viền đứt "Nhóm này chưa có gói nên không hiện trên website." + "Thêm gói vào nhóm này" (`package-edit.html?new=1&category=<id>`).
  - Chế độ đổi thứ tự: khung hướng dẫn `.notice--info` có nút Huỷ, và SaveBar "Lưu thứ tự".
- **Dữ liệu.** Reader: `readers.id`, `display_name`, `lineages.name`, `figure`, `thumbnail_id`, `is_active`, số mục VAL-13 còn thiếu, theo `sort_order`. Gói: `categories` (`name`, `sort_order`) và `packages` (`name`, `price_vnd`, `is_active`, tên Reader từ `offerings` đang bật, số mục `packages_active_complete` còn thiếu). Lưu: `PUT /api/admin/sort-order/{readers|packages}` gửi đủ mọi id (gói nối theo thứ tự nhóm, chỉ đổi trong cùng nhóm).
- **Biến thể.** Reader (có ảnh) / gói (`.ent-link--pkg`, không ảnh, cột giá phải: "99.000đ" hoặc "Chưa có giá" kèm chữ ẩn "website hiện Liên hệ"; thẻ "Website hiện Sắp ra mắt" khi gói đang hiện mà không có Reader).
- **Trạng thái.**
  - Đang tải: ListSkeleton (chỉ ở lần tải lại do island gọi; lần đầu render phía server).
  - Trống: EmptyState "Chưa có Reader nào" (Thêm Reader), "Chưa có gói nào" (Thêm gói), "Chưa có nhóm dịch vụ" (Mở Danh mục, vì `category_id` bắt buộc); ẩn thanh thao tác.
  - Lỗi: LoadError (Thử lại); khi lưu thứ tự: `400` thiếu hoặc thừa id thì "Danh sách vừa thay đổi ở nơi khác" + "Tải lại danh sách" (Lưu tắt); mất mạng, lỗi máy chủ (mã request), hết phiên thì thông báo đỏ + Lưu lại, thứ tự đang xếp vẫn giữ.
  - Thành công: thoát chế độ, "Đã lưu thứ tự. ... đã cập nhật." + Xem trên website.
  - Tắt: "Đổi thứ tự" tắt khi dưới hai mục (lý do ghi ở `.list-summary`, nối bằng `aria-describedby`); nút lên ở hàng đầu, xuống ở hàng cuối tắt; đang lưu thì mọi nút di chuyển và Huỷ tắt.
  - Riêng: hàng vừa di chuyển nền `--gold-50` (`.is-moved`); Huỷ trả lại thứ tự cũ và báo Snackbar; rời trang khi còn thay đổi thì cảnh báo `beforeunload`; vai trò reader: thẻ "Hồ sơ của bạn" ở hàng của chính mình.
- **Responsive.** Điện thoại: hàng cao 88 px, ảnh 48 px; khi đổi thứ tự ẩn dòng chảy (Reader) hoặc giá và dòng Reader (gói) để đủ chỗ hai nút 44 px. Từ 600 px: ảnh 56 px, tóm tắt sang phải thanh thao tác, hiện lại dòng phụ.
- **Truy cập.** `<ul>` có nhãn; nút di chuyển "Đưa Jane lên vị trí 2" (gói: "... trong nhóm"); sau mỗi lần di chuyển focus ở lại nút vừa bấm (hoặc nút còn lại của hàng nếu nút đó bị tắt) và vùng `aria-live` đọc "Đã đưa Jane tới vị trí 2 trên 3"; số vị trí có tiền tố ẩn "Vị trí".
- **Lớp CSS.** `.list-toolbar .list-summary .ent-list .ent-row .is-moved .ent-link .ent-link--pkg .ent-pos .ent-thumb .ent-body .ent-name .ent-name-text .ent-sub .ent-meta .ent-price .ent-chev .ent-move .ent-group .ent-group-head .ent-group-title .ent-group-empty .tag .tag--mine .tag--warn`.
- **GĐ.** Đổi thứ tự là một chế độ riêng, lưu một lần, để tránh ghi nhiều dòng `audit_log`, xoá cache nhiều lần và lỡ tay đổi khi chỉ định mở hồ sơ. Danh sách render phía server (API quản trị không có `GET` danh sách).

### CMP-71. BlockList

| | |
|---|---|
| File dự kiến | `src/components/admin/BlockList.astro` |
| Mục đích | Danh sách mục cố định, mỗi mục mở một màn hình sửa riêng ("mỗi màn hình một việc") |
| Dùng ở | `/admin/content` (10 khoá `site_content`, nhóm theo trang hiện chính), `/admin/guides` (3 hướng dẫn) |
| Bản mẫu | [prototype/admin/content.html](prototype/admin/content.html), [prototype/admin/guides.html](prototype/admin/guides.html) |
| Yêu cầu | F-AD05, F-AD06 |

- **Cấu tạo.** `.blk-group > h2.sec-group-title + ul.sec-list > li > a.blk-link (.blk-text > .blk-title + .tag "Nguyên văn"; .blk-where "Hiện ở: ..."; StatusPill)`.
- **Dữ liệu.** Mỗi mục: tên (theo tiêu đề trên trang công khai, vd. `mission` = "Mục đích phục vụ"), nơi hiện, trạng thái (`value` NULL hay không), cờ nguyên văn (`process_steps`, `reader_choice_guidance`, BR-17).
- **Trạng thái.** Đang tải: khung xương `.blk-skel` 4 dòng. Trống: mục NULL có StatusPill rỗng theo cách của khoá (PG-19, bảng "Khi khoá trống"): "Đang trống, website ẩn phần này"; "Đang trống, website dùng câu mặc định" (`tagline`, `scope_disclaimer`); "Đang trống: Trang chủ và Quy trình ẩn phần này, trang riêng của từng gói dùng câu mặc định" (`energy_connection`). Ở `/admin/guides`: "Đang trống, website ẩn mục này". Lỗi: LoadError + Tải lại. Thành công: danh sách. Tắt: không áp dụng.
- **Truy cập.** Mỗi nhóm là `section` có `h2`; mỗi dòng là một link.
- **Lớp CSS.** `.sec-list .blk-group .blk-link .blk-text .blk-title .blk-where .blk-skel .state-pill`.
- **Vấn đề mở.** Trang danh sách `/admin/guides` mới thêm; api-specification mục 4 và system-architecture mục 4.4 chỉ có `/admin/guides/[method]`. Cần bổ sung route nếu duyệt, hoặc thay bằng chuyển hướng tới `/admin/guides/tarot`. Đường dẫn quản trị dùng `tarot | ban-do-sao | kinh-dich` (giống anchor công khai), map sang API `tarot | astrology | i_ching` (GĐ).

### CMP-72. CatalogList

| | |
|---|---|
| File dự kiến | `src/components/admin/CatalogList.tsx` |
| Mục đích | Danh sách ngắn sửa tại chỗ: mỗi dòng mở form ngay trong dòng, lưu riêng từng dòng; lên/xuống lưu ngay |
| Dùng ở | `/admin/catalog` (dòng chảy, công cụ, nhóm dịch vụ), `/admin/topics` |
| Bản mẫu | [prototype/admin/catalog.html#dong-chay](prototype/admin/catalog.html#dong-chay), [prototype/admin/topics.html](prototype/admin/topics.html) |
| Yêu cầu | F-AD02, F-AD03, F-AD05, VAL-13, VAL-15, api-specification mục 6.5, 6.7 |

- **Cấu tạo.** `ul.cl-rows > li.cl-row[.cl-row--thumb][.is-editing]`: `.cl-thumb` (`.cl-thumb--empty`), `.cl-main` (`.cl-name`, `.cl-sub`, `.cl-use` "Dùng trong hồ sơ: ..." / "N gói: ..."), `.cl-actions` (`.cl-edit-btn` Sửa, lên, xuống, xoá), `p.cl-saved`. Dòng đang sửa thành `form.cl-edit` (`.cl-edit-title`, `.notices`, `fieldset`, `.cl-edit-actions` gồm Lưu vàng, Huỷ, `.save-status`). Chân `.cl-foot` (nút Thêm, đếm số mục).
- **Biến thể.** Dòng chảy (`name`, `figure`); Công cụ (ảnh đầu, `name`, `type`, kèm PhotoRows ảnh bộ bài và kiểm tra VAL-13); Nhóm dịch vụ (`name`); Chủ đề (`name`, kèm RuleMessage). Mọi ô tên có EnglishFieldDisclosure. Mục mới có "Mã nội bộ" tự tạo từ tên.
- **Trạng thái.**
  - Đang tải: khung xương `.cl-skel`.
  - Trống: khung nét đứt kèm câu giải thích.
  - Lỗi: lỗi dưới từng ô (từ hai lỗi có tóm tắt đầu form); `409 STALE_WRITE` (thông báo vàng, chữ vẫn trong ô để chép, Tải lại bản mới nhất, Lưu tắt); `409 ID_TAKEN` báo là trùng tên; mất mạng, lỗi máy chủ, hết phiên (chữ giữ nguyên, Lưu lại); sắp xếp lỗi (trả thứ tự cũ, báo đầu danh sách); xoá bị `409 IN_USE` (ConfirmDialog biến thể InUse).
  - Thành công: dòng xanh "Đã lưu lúc hh:mm. Nội dung đã lên website." + Xem trên website, focus về nút Sửa; lên/xuống thành công báo Snackbar.
  - Tắt: Lưu tắt khi chưa đổi; mũi tên ở đầu/cuối tắt; nút Thêm ẩn khi đang thêm; đang lưu thì `fieldset` khoá, Huỷ tắt.
  - Riêng: mỗi lúc chỉ một dòng mở; mở dòng khác khi đang có thay đổi thì không đóng, đưa con trỏ về dòng đang sửa và báo Snackbar; Huỷ bỏ thay đổi ngay và báo "Đã huỷ thay đổi.".
- **Responsive.** 360 px: chữ ở trên, nút ở hàng dưới. Từ 600 px: nút bên phải cùng hàng, công cụ có ảnh 56 px bên trái.
- **Truy cập.** Nút lặp có `aria-label` nêu tên mục ("Sửa dòng chảy Trung Hoa", "Đưa Hy Lạp lên trên", "Xoá công cụ Isis Oracle"); form có `aria-labelledby` tiêu đề "Sửa ... “...”"; focus giữ trên nút vừa bấm khi lên/xuống, về nút Sửa sau khi lưu hoặc huỷ, sang dòng kế sau khi xoá.
- **Lớp CSS.** `.cl-rows .cl-row .cl-row--thumb .is-editing .cl-thumb .cl-thumb--empty .cl-main .cl-name .cl-sub .cl-use .cl-actions .cl-edit-btn .cl-saved .cl-edit .cl-edit-title .cl-edit-actions .cl-foot .cl-skel`; `.cat-sec .cat-seg` (CSS riêng của catalog.html).
- **GĐ.** Mỗi dòng có Lưu riêng, không có thanh lưu dính đáy (mỗi bản ghi là một `PUT`). Lên/xuống lưu ngay (`PUT sort-order` không kiểm tra đụng độ). Nút xoá luôn bấm được; nếu mục còn dùng thì mở hộp "Chưa xoá được" thay vì tắt nút không lý do. Danh mục chia ba tab (SegmentedFilter dạng link, `#dong-chay`, `#cong-cu`, `#nhom-dich-vu`) để mỗi lần một danh sách.

### CMP-73. SegmentedFilter

| | |
|---|---|
| File dự kiến | `src/components/admin/SegmentedFilter.tsx` |
| Mục đích | Chọn một trong vài danh sách hoặc bộ lọc, dạng nút liền nhau, có số đếm khi danh sách biết số đếm của từng mục (số đếm là tuỳ chọn) |
| Dùng ở | `/admin/blessings` (Tất cả / Đang bật / Đang tắt), `/admin/media` (Tất cả / Ảnh / Audio), `/admin/history`, `/admin/catalog` (ba tab, dạng link) |
| Bản mẫu | [prototype/admin/blessings.html](prototype/admin/blessings.html), [prototype/admin/catalog.html](prototype/admin/catalog.html) |

- **Cấu tạo.** Dạng lọc tại chỗ: `fieldset.seg > legend.sr-only + label > input[type="radio"] + span (b.seg-n)`. Dạng có địa chỉ riêng: `nav.seg > a[aria-current]`. Một hình cho cả hai: viên thuốc, mục chọn nền mực chữ trắng.
- **Trạng thái.** Đang tải, Lỗi, Thành công, Tắt: không áp dụng. Trống: ẩn khi danh sách trống. Riêng: mục đang chọn; hover `--lilac-50`; focus viền mực.
- **Responsive.** Dưới 600 px chiếm cả hàng, các nút chia đều cột, không xuống dòng (tab Danh mục có thể hai dòng chữ ở 360 px).
- **Truy cập.** Radio thật trong `fieldset` có `legend` ẩn; dạng link trong `nav aria-label`, `aria-current="true"`; mỗi nút cao 44 px.
- **Lớp CSS.** `.seg .seg-n`.
- **Ghi chú.** Thư viện media (`/admin/media`, CMP-54): bộ lọc Tất cả / Ảnh / Audio không có số đếm theo loại, vì `GET /api/admin/media` chỉ trả tổng của bộ lọc đang chọn (chấp nhận khi triển khai T5.16).

### CMP-74. RuleMessage

| | |
|---|---|
| File dự kiến | `src/components/admin/RuleMessage.tsx`, dùng trong `CatalogList` (chủ đề) |
| Mục đích | Lời nhắc bình tĩnh ngay dưới ô khi tên chủ đề là chủ đề tình cảm |
| Dùng ở | `/admin/topics` |
| Bản mẫu | [prototype/admin/topics.html](prototype/admin/topics.html) (thử nhanh "Tình cảm, hẹn hò", "Love life") |
| Yêu cầu | VAL-15, BR-01, F-G11, `fields[].code = romance_topic` |

- **Cấu tạo.** `.rule-msg > .rule-title` "Nhóm không nhận xem về tình cảm" + gợi ý dùng "Gia đình" hoặc "Các mối quan hệ". Ô gắn `aria-invalid`, viền `--gold-700` thay cho đỏ, nền `--gold-50`.
- **Trạng thái.** Đang tải, Trống, Thành công, Tắt: không áp dụng. Lỗi: hiện khi tên (vi hoặc en) khớp `isRomanceTopic`, kiểm tra khi mở sửa một dòng đã lọt vào D1, khi gõ (trễ 250 ms), khi bấm Lưu (theo chữ lúc bấm, không theo lần kiểm khi gõ trước đó) và khi API trả 400; chặn lưu. Tự ẩn khi sửa lại chữ.
- **Truy cập.** Ô có `aria-describedby` trỏ tới hộp nhắc.
- **Lớp CSS.** `.rule-msg .rule-title`.
- **Ghi chú.** Không nói gì về quan hệ vợ chồng (Q-A01). Vấn đề mở: `isRomanceTopic` so khớp chuỗi con nên "Self-love" bị từ chối, "updating" chứa "dating"; đề xuất so theo ranh giới từ và có test.

### CMP-75. BoundaryNote

| | |
|---|---|
| File dự kiến | `src/components/admin/BoundaryNote.astro` |
| Mục đích | Ghi chú cố định đầu trang Chủ đề: không xem về tình cảm, ranh giới gia đình, bạn bè, đồng nghiệp với người yêu, hẹn hò; link sang mục Ranh giới chủ đề của Nội dung chung |
| Dùng ở | `/admin/topics` |
| Bản mẫu | [prototype/admin/topics.html](prototype/admin/topics.html) |
| Yêu cầu | BR-01, F-G11 |

- **Cấu tạo.** `section.boundary-note > svg (i-boundary) + .boundary-body (h2.boundary-title + p + p.hint > a.link)`.
- **Trạng thái.** Năm trạng thái chung: không áp dụng (luôn hiện, không đóng được).
- **Lớp CSS.** `.boundary-note .boundary-body .boundary-title` (CSS riêng của topics.html).

### CMP-76. MyProfileCard

| | |
|---|---|
| File dự kiến | `src/components/admin/MyProfileCard.astro` |
| Mục đích | Lối tắt "Hồ sơ của tôi" ở `/admin` cho vai trò reader |
| Dùng ở | `/admin` |
| Bản mẫu | [prototype/admin/index.html?role=reader](prototype/admin/index.html?role=reader) |
| Yêu cầu | F-AD01, TD-12, Q-A21 |

- **Cấu tạo.** `.panel.mine > .mine-thumb + .mine-body (.mine-kicker, .mine-name, StatusPill, lần lưu cuối) + .mine-actions (.btn-ink "Sửa hồ sơ của tôi", link "Xem trên website")`.
- **Dữ liệu.** `admin_users.reader_id` → `readers` (`display_name`, `thumbnail_id`, `is_active`, `updated_at`).
- **Trạng thái.** Đang tải, Lỗi, Tắt: không áp dụng. Trống: tài khoản chưa gắn hồ sơ (`reader_id` NULL) thì thay bằng FormNotice info "Tài khoản của bạn chưa gắn với hồ sơ Reader nào". Thành công: thẻ. Vai trò owner: không hiện.
- **Responsive.** Ảnh 72 px + chữ; nút xuống dưới trên điện thoại, sang phải từ 600 px.
- **Lớp CSS.** `.mine .mine-thumb .mine-body .mine-kicker .mine-name .mine-actions .btn-ink`.

### CMP-77. BlessingList

| | |
|---|---|
| File dự kiến | `src/components/admin/BlessingList.tsx` |
| Mục đích | Danh sách thông điệp vũ trụ: nội dung hiện như trên website, công tắc hiện lưu ngay, sửa ngay trong hàng, xoá có xác nhận |
| Dùng ở | `/admin/blessings` |
| Bản mẫu | [prototype/admin/blessings.html](prototype/admin/blessings.html) |
| Yêu cầu | F-AD07, VAL-17, EX-13, api-specification mục 6.8 |

- **Cấu tạo.** `ul.bl-list > li.bl-item[data-active]`: `.bl-head` (`.bl-no` số, `.bl-switch` gồm StatusPill + công tắc), `p.bl-text` (Fraunces), `.bl-tags` ("Có bản tiếng Anh"), `p.bl-lock`, `.bl-msg`, `.bl-foot` (`.bl-date`, `.bl-actions` Sửa/Xoá); khi sửa: `.bl-edit` (textarea 1.000 ký tự + EnglishFieldDisclosure + `.bl-edit-actions` Lưu vàng, Huỷ).
- **Dữ liệu.** `blessings.id`, `text` (vi, en), `is_active`, `updated_at`. Bật/tắt và sửa là `PUT` kèm `expected_updated_at`; xoá là `DELETE`. Mới nhất trước; trang thật 30 dòng mỗi lần.
- **Trạng thái.**
  - Đang tải: khung xương `.bl-skel`; một hàng đang lưu có pill "Đang lưu…", mọi nút tắt (`.is-busy`).
  - Trống: EmptyState (EX-13: website ẩn khối thông điệp ở Trang chủ); trống theo bộ lọc.
  - Lỗi: `409 LAST_ACTIVE_BLESSING` (thông báo vàng trong hàng "Chưa tắt/xoá được: phải còn ít nhất một thông điệp đang bật" + Tải lại danh sách, công tắc trả về); `409 STALE_WRITE` (bản đã sửa trong ô chỉ đọc + Tải lại bản mới nhất + Sao chép); mất mạng, lỗi máy chủ, hết phiên; lỗi dữ liệu (trống, quá 1.000 ký tự).
  - Thành công: thông báo xanh trong hàng + Xem trên website; hàng mới thêm viền trái vàng (`.is-new`).
  - Tắt: thông điệp đang bật duy nhất có công tắc và nút xoá tắt, kèm dòng giải thích có icon khoá (VAL-17). Đếm theo số đang bật sau khi các việc đang chạy xong, theo hướng an toàn: tắt hoặc xoá đang chờ trừ ngay, bật đang chờ chỉ cộng khi máy chủ xác nhận; hàng đang có thao tác chờ (bật, tắt hoặc xoá) chỉ bận, không mang dòng khoá.
  - Riêng: hàng đang tắt nền `--lilac-50`, chữ `--ink-soft`; hàng đang sửa viền trái mực, Esc để huỷ.
- **Truy cập.** Công tắc `role="switch"`, `aria-label` "Hiện thông điệp số N trên website"; Sửa, Xoá kèm số; khi khoá `aria-describedby` trỏ tới dòng giải thích; thông báo nhận focus; sau khi xoá focus sang hàng kế.
- **Lớp CSS.** `.bl-list .bl-item .bl-head .bl-no .bl-switch .bl-text .bl-tags .bl-lock .bl-msg .bl-foot .bl-date .bl-actions .bl-edit .bl-edit-actions .bl-skel .is-editing .is-new` (CSS riêng của blessings.html).
- **GĐ.** Không đánh dấu "thông điệp hôm nay" vì theo mặc định của Q-A22 mỗi người xem bốc riêng trên trình duyệt; server không biết. Bật/tắt lưu ngay khi gạt (đảo lại được, đỡ một bước). Khoá trước nút ở giao diện; 409 vẫn thiết kế cho trường hợp hai người thao tác cùng lúc. Thông điệp mới mặc định bật; thông báo sau khi thêm nhắc hôm nay có thể chưa thấy thông điệp mới.

### CMP-78. BulkBlessingAdd

| | |
|---|---|
| File dự kiến | `src/components/admin/BulkBlessingAdd.tsx` |
| Mục đích | Dán nhiều thông điệp một lúc, ngăn bằng dòng trống; giao diện gọi `POST` lần lượt |
| Dùng ở | `/admin/blessings` (dưới panel Thêm thông điệp) |
| Bản mẫu | [prototype/admin/blessings.html](prototype/admin/blessings.html) |
| Yêu cầu | F-AD07, api-specification mục 6.8 |

- **Cấu tạo.** `details.bulk > summary "Thêm nhiều thông điệp một lúc" + form.bulk-body (textarea, .bulk-count, .bulk-progress > .progress, .notices)`.
- **Trạng thái.** Đang tải: thanh tiến độ "Đang thêm x/n". Trống: ô trống, nút tắt. Lỗi: thông điệp quá 1.000 ký tự (chỉ rõ thứ mấy); lỗi giữa chừng "Đã thêm 2/4 ... vì mất kết nối mạng", phần chưa thêm còn lại trong ô, không thêm lặp. Thành công: "Đã lưu n thông điệp. Nội dung đã lên website." Tắt: nút tắt khi ô trống hoặc đang thêm. Riêng: có n thông điệp thì "Sẽ thêm n thông điệp", nút "Lưu n thông điệp".
- **Lớp CSS.** `.bulk .bulk-body .bulk-count .bulk-progress` (CSS riêng của blessings.html).

### CMP-79. AuditLog

| | |
|---|---|
| File dự kiến | `src/components/admin/AuditLog.astro` (render phía server) + bộ lọc GET |
| Mục đích | Nhật ký thay đổi chỉ xem: nhóm theo ngày, thao tác, loại nội dung, tên mục, người làm; "Xem thay đổi" từng trường Trước/Sau |
| Dùng ở | `/admin/history` |
| Bản mẫu | [prototype/admin/history.html?mo=1](prototype/admin/history.html?mo=1) |
| Yêu cầu | TR-18, Q-A21 |

- **Cấu tạo.** Bộ lọc `form.filters[role="search"] > .filter-grid` (Nội dung = `entity_type`, Người làm = `actor_email`, Thao tác = `action`) + `.filter-foot` (đếm kết quả `role="status"`, Bỏ lọc, nút "Lọc" luôn hiện: đổi lựa chọn không tự gửi form, WCAG 3.2.2). `section.day > h2.day-title` (Hôm nay, Hôm qua, ngày) `+ ol.log-list > li.log` (`.log-time > time`, `.log-body` gồm `.log-head` > `.log-act[data-action]` Thêm/Sửa/Xoá, `.log-type`, `.log-name` link hoặc `.log-gone` "(đã xoá)", `.log-who`; `details.log-more > summary "Xem thay đổi" + dl.diff > .diff-row (dt + dd .diff-val--before / .diff-val--after)`). Tên đọc được của summary, ô Trước/Sau (`role="region"`) và nút "Chép lại nội dung cũ" có tên mục và ngày giờ của dòng (vd. "Mô tả ngắn của Mèo (02/12/2026 00:30), nội dung trước"), để hai lần sửa cùng một mục không trùng tên. Cuối là LoadMore (link `?page=N`, 30 dòng mỗi lần); mỗi khung tối đa 300 dòng (`LIMITS.historyMaxPages` = 10 trang). Ở trần số trang mà còn dòng: ẩn LoadMore, hiện `p.hint` "Mỗi lần trang hiện tối đa 300 thay đổi. Bấm Xem các thay đổi cũ hơn để xem tiếp từ thay đổi cuối cùng ở trên." và link "Xem các thay đổi cũ hơn" (giữ bộ lọc đang chọn), mở khung mới từ dòng cuối đã hiện (`?before=<occurred_at>_<id>`, giờ đúng dạng `…SS.sssZ` của cột, dạng khác bị bỏ qua) với dòng `.log-window` "Đang xem các thay đổi từ {ngày giờ} trở về trước." (khung gồm cả các dòng cùng phút với mốc) và link "Về các thay đổi mới nhất" (vùng chạm ≥ 44 px).
- **Dữ liệu.** `audit_log.occurred_at` (đổi sang Asia/Ho_Chi_Minh; `<time datetime>` giữ UTC), `actor_email` → `admin_users.display_name`, `action`, `entity_type`, `entity_id`, `before_json`, `after_json` (chỉ hiện các trường khác nhau, đặt tên trường dễ hiểu).
- **Biến thể.** `create` (chỉ cột Sau), `update` (Trước và Sau), `delete` (chỉ cột Trước).
- **Trạng thái.** Đang tải: khung xương `.log-skel`. Trống: chưa có dòng nào; không khớp bộ lọc (nút Bỏ lọc). Lỗi: LoadError (mã request, Tải lại). Thành công: danh sách. Tắt: không áp dụng. Riêng: vai trò reader xem được, mục Cài đặt chung không có link.
- **Responsive.** Điện thoại: bộ lọc 2 cột (Nội dung cả hàng); cột giờ 52 px; Trước/Sau xếp chồng. Từ 768 px: bộ lọc 3 cột, Trước/Sau cạnh nhau.
- **Lớp CSS.** `.filters .filter-grid .filter-foot .day .day-title .log-list .log .log-time .log-body .log-head .log-act .log-type .log-name .log-gone .log-who .log-more .diff .diff-row .diff-k .diff-val .diff-val--before .diff-val--after .diff-one .diff-empty .log-skel` (CSS riêng của history.html).
- **GĐ.** Không có nút khôi phục (câu dẫn hướng dẫn chép tay; khôi phục là ĐX). Không lọc theo khoảng ngày. Người làm đã bị xoá khỏi `admin_users` thì chỉ hiện email (chưa có ví dụ trong bản mẫu).

### CMP-80. ListSection

| | |
|---|---|
| File dự kiến | Lớp CSS bố cục (không tách component) |
| Mục đích | Danh sách nằm dưới form trên cùng trang: tiêu đề `h2` + bộ lọc, dòng ghi thứ tự, vùng thông báo |
| Dùng ở | `/admin/blessings`, `/admin/media` |
| Bản mẫu | [prototype/admin/media.html](prototype/admin/media.html) |

- **Cấu tạo.** `.list-sec > .list-head (h2.list-title + SegmentedFilter) + p.list-order ("Thông điệp mới thêm nằm trên cùng") + .notices + danh sách + LoadMore`.
- **Trạng thái.** Do danh sách bên trong quyết định.
- **Responsive.** Từ 1024 px bộ lọc nằm cùng hàng tiêu đề.
- **Lớp CSS.** `.list-sec .list-head .list-title .list-order .notices`.

### CMP-81. LoadMore

| | |
|---|---|
| File dự kiến | `src/components/admin/LoadMore.tsx` |
| Mục đích | Phân trang bằng nút "Xem thêm", kèm đếm "Đang hiện x/y" |
| Dùng ở | `/admin/blessings`, `/admin/media`, `/admin/history` |
| Bản mẫu | [prototype/admin/history.html](prototype/admin/history.html) |
| Yêu cầu | api-specification mục 3.5 |

- **Cấu tạo.** `.more-row > p.meta + button.btn.btn-outline.btn-sm`. Trang phân trang phía server (`/admin/blessings`, `/admin/history`) dùng chế độ link: `a.btn.btn-outline.btn-sm` tới trang kế (`?page=N#<neo mục đầu tiên mới hiện>`), dùng được không cần JavaScript; trình duyệt tải lại trang và nhảy tới neo, không có trạng thái đang tải riêng. `/admin/media` và hộp chọn media dùng chế độ nút gọi API (các trạng thái dưới đây).
- **Trạng thái.** Đang tải: `aria-busy`, chữ "Đang tải", nút tắt. Trống: ẩn khi đã hết. Lỗi: báo ở vùng thông báo của danh sách, nút bật lại. Thành công: focus chuyển tới mục đầu tiên mới hiện. Tắt: khi đang tải.
- **Lớp CSS.** `.more-row`.

### CMP-82. AccessGate

| | |
|---|---|
| File dự kiến | `src/components/admin/AccessGate.astro` (gồm trang lỗi quản trị) |
| Mục đích | Trang chặn và trang lỗi của quản trị: 401, 403, 500 thay cả khung; 404 và "chỉ chủ dự án" nằm trong khung |
| Dùng ở | Mọi trang quản trị khi lỗi truy cập; `/admin/settings` với vai trò reader |
| Bản mẫu | [prototype/admin/loi.html?ma=401](prototype/admin/loi.html?ma=401), [?ma=403](prototype/admin/loi.html?ma=403), [?ma=404](prototype/admin/loi.html?ma=404), [?ma=500](prototype/admin/loi.html?ma=500), [settings.html?role=reader](prototype/admin/settings.html?role=reader) |
| Yêu cầu | api-specification mục 2.1, 2.2, 7; F-AD10, TD-17 |

- **Cấu tạo.** `.gate > .gate-card` (`.icon-lg`, `h1.gate-title`, đoạn giải thích, `.gate-actions`); trong khung dùng `.gate-card--inline`. 500 có `.err-code` và `.err-id` (mã request + nút Sao chép mã; chép xong vùng status báo "Đã sao chép mã …", trình duyệt không có Clipboard API hoặc từ chối thì báo "Không sao chép tự động được. Hãy chọn mã ở trên rồi sao chép.").
- **Biến thể.**

| Mã | Tiêu đề | Hành động | Khung |
|---|---|---|---|
| 401 | Phiên đăng nhập đã hết hạn | Đăng nhập lại (`/admin` qua Access OTP), Về website | Thay cả khung |
| 403 | Tài khoản chưa được cấp quyền | Email đang đăng nhập, liên hệ người bảo trì kỹ thuật, Đăng xuất để dùng email khác | Thay cả khung |
| 404 | Không tìm thấy mục này | Về trang đầu quản trị, Xem nhật ký thay đổi | Trong khung |
| 500 | Trang quản trị đang gặp lỗi | Mã request + Sao chép mã, Tải lại trang, Về trang đầu quản trị | Thay cả khung (lỗi có thể nằm ở layout) |
| Chỉ chủ dự án | Cài đặt chung chỉ chủ dự án sửa được | Về trang đầu quản trị | Trong khung; form bị gỡ khỏi DOM, không chỉ ẩn |

- **Trạng thái.** Đang tải, Trống, Thành công, Tắt: không áp dụng. Lỗi: chính là các biến thể trên.
- **Responsive.** Thẻ tối đa 28rem; 401, 403, 500 căn giữa màn hình; 404 nằm trong cột nội dung, căn trái từ 1024 px.
- **Truy cập.** Mỗi lúc đúng một `h1`: khi chặn, khung `.admin-shell` bị gỡ khỏi DOM; thẻ chặn mang `role="main"`, `id="main"`.
- **Lớp CSS.** `.gate .gate-card .gate-card--inline .gate-title .gate-actions .icon-lg .err-code .err-id`, `body.is-gated`.
- **GĐ.** Trang chặn ghi "người bảo trì kỹ thuật", không ghi tên hay thông tin liên lạc.

## 7. Phản hồi

### CMP-83. Snackbar

| | |
|---|---|
| File dự kiến | `src/components/admin/Snackbar.tsx` |
| Mục đích | Thông báo ngắn cho thao tác phụ: đã gỡ ảnh, đã huỷ tải lên, đã sao chép, đã tải bản mới, đã lưu thứ tự, đã xoá |
| Dùng ở | Mọi trang quản trị |
| Bản mẫu | [prototype/admin/catalog.html](prototype/admin/catalog.html) (bấm lên/xuống) |

- **Cấu tạo.** `.toast` (nền mực, chữ trắng, bo `--r-panel`, cố định giữa đáy).
- **Trạng thái.** Đang tải, Trống, Lỗi, Tắt: không áp dụng (lỗi dùng FormNotice). Thành công: hiện 4,2 giây rồi ẩn (`.is-on`). Riêng: trang có SaveBar thì nằm trên thanh lưu.
- **Truy cập.** `role="status" aria-live="polite"`; không chứa link (thông tin có link luôn ở chỗ cố định).
- **Lớp CSS.** `.toast .is-on`.
- **Ghi chú.** Trang công khai không có toast trong thiết kế; `.toast` ở bản mẫu công khai chỉ báo đích của link ra ngoài (`data-route`).

### CMP-84. FormNotice

| | |
|---|---|
| File dự kiến | `src/components/admin/FormNotice.tsx` (gồm ConflictNotice) |
| Mục đích | Thông báo đầu form hoặc đầu danh sách: thành công, lỗi dữ liệu, đụng độ, mất mạng, lỗi hệ thống, hết phiên, không tìm thấy, lời nhắc |
| Dùng ở | Mọi form và danh sách quản trị; `/admin` (info) |
| Bản mẫu | [prototype/admin/reader-edit.html](prototype/admin/reader-edit.html) (bảng Bản mẫu, "Khi bấm Lưu") |
| Yêu cầu | api-specification mục 3.3, 3.4, 7; Q-A21 |

- **Cấu tạo.** `.notice.notice--success|--error|--warn|--info > svg + .notice-body (p.notice-title + nội dung + ul.errors + .notice-actions)`. ConflictNotice thêm `.copy-box > .copy-item` (phần đã sửa, chỉ đọc).
- **Biến thể.**

| Loại | Màu | Nội dung chính | Hành động |
|---|---|---|---|
| Đã lưu | success | "Đã lưu. Nội dung đã lên website." (biến thể bản ghi đang ẩn, vừa tạo, đã lưu khi trống) | Xem trên website |
| Lỗi dữ liệu | error | "Chưa lưu được: có N chỗ cần sửa" + danh sách lỗi, mỗi lỗi là link tới trường | — |
| Đụng độ (409 `STALE_WRITE`) | warn | Có người khác "(hoặc chính bạn ở tab khác)" vừa lưu; "Phần bạn đã sửa" trong ô chỉ đọc | Tải lại bản mới nhất, Sao chép phần đã sửa |
| Mất mạng | error | Nội dung vẫn giữ trên trang | Lưu lại |
| Lỗi máy chủ | error | Mã `X-Request-Id` để gửi người bảo trì | Lưu lại |
| Hết phiên (401) | error | Nội dung vẫn giữ | Đăng nhập lại ở tab mới |
| Không tìm thấy (404) | error | Bản ghi không còn | Về danh sách |
| Nhắc thoả thuận (Q-A21) | info | Reader mở hồ sơ người khác, gói, nội dung chung: nhắc thoả thuận, không chặn | — |

- **Trạng thái.** Năm trạng thái chung là chính các biến thể; Đang tải, Tắt: không áp dụng.
- **Truy cập.** Thông báo lỗi nhận focus (`tabindex="-1"`); thông báo thành công không lấy focus; lỗi dùng `role="alert"`.
- **Lớp CSS.** `.notices .notice .notice--success .notice--error .notice--warn .notice--info .notice-body .notice-title .notice-actions .errors .copy-box .copy-item`.
- **GĐ.** Màn 409 không ghi tên người đã lưu trước vì `STALE_WRITE` không trả thông tin đó (thêm thì phải đổi API). Câu chữ 409 theo bản mẫu, giữ được phần người dùng đã sửa; api-specification mục 3.3 đã sửa theo (DS-137, 02/12/2026). Sau 409, thay đổi ở trường chọn (nhóm, phương pháp, kết quả, Reader nhận gói) phải chọn lại sau khi tải bản mới; chỉ trường chữ được sao chép.

### CMP-85. LoadError

| | |
|---|---|
| File dự kiến | Biến thể của `FormNotice` |
| Mục đích | Không tải được danh sách hoặc trang (mất mạng, lỗi máy chủ): giải thích bằng lời thường, mã request, nút Tải lại |
| Dùng ở | Các trang danh sách quản trị |
| Bản mẫu | [prototype/admin/content.html](prototype/admin/content.html) (bảng Bản mẫu, "Lỗi tải") |

- **Cấu tạo.** `.notice.notice--error.load-error[role="alert"]` + nút Tải lại / Thử lại.
- **Trạng thái.** Đang tải: bấm Tải lại thì chuyển sang khung xương rồi dữ liệu. Trống, Thành công, Tắt: không áp dụng. Lỗi: chính là component.
- **Lớp CSS.** `.load-error`.

### CMP-86. Skeleton

| | |
|---|---|
| File dự kiến | `src/components/admin/Skeleton.tsx`; bản công khai nằm trong BlessingBlock |
| Mục đích | Khung xương giữ chỗ khi đang tải |
| Dùng ở | BlessingBlock (`/`, `/thong-diep-vu-tru`), GuideInfographics (`.ginfo-skel`); form và danh sách quản trị |
| Bản mẫu | [prototype/thong-diep-vu-tru.html](prototype/thong-diep-vu-tru.html), [prototype/admin/readers.html](prototype/admin/readers.html) |

- **Biến thể.** Công khai: `.bcard-skel` (3 vạch). Quản trị: FormSkeleton (`.skel-page .skel-panel .skel-title .skel-label .skel-input .skel-area .skel-row .skel-thumb`), ListSkeleton (`.skel-list .skel-ent .skel-ent--pkg .skel-lines .skel-line .skel-line--short .skel-thumb-sm .skel-price`), và các bản riêng `.blk-skel`, `.cl-skel`, `.bl-skel`, `.mf-skel`, `.log-skel`.
- **Trạng thái.** Chỉ có trạng thái Đang tải; bốn trạng thái còn lại: không áp dụng.
- **Truy cập.** `aria-hidden`, kèm thông báo ẩn ("Đang tải hồ sơ"); nhấp nháy nhẹ, tắt khi `prefers-reduced-motion`.
- **Lớp CSS.** `.skel` và các lớp trên.

### CMP-87. EmptyState

| | |
|---|---|
| File dự kiến | `src/components/public/EmptyState.astro`, `src/components/admin/AdminEmptyState.tsx` |
| Mục đích | Chỗ còn trống: viền đứt, một câu giải thích, tuỳ chọn một hành động |
| Dùng ở | Công khai: không có Reader (`/ve-chung-toi`), không có gói (`/dich-vu`), gói sắp ra mắt (`/dich-vu/{id}`), deliverables chưa có. Hướng dẫn trải bài chưa có nội dung thì website ẩn mục, không dùng EmptyState (DS-134, F68); chỉ khi cả ba hướng dẫn đều trống thì `/huong-dan-trai-bai` hiện một EmptyState rộng (PG-06, GĐ). Quản trị: danh sách trống, bộ lọc không khớp, nhóm chưa có gói, danh sách trong form trống |
| Bản mẫu | [prototype/ve-chung-toi.html](prototype/ve-chung-toi.html) (bảng Bản mẫu, "không có Reader"), [prototype/admin/media.html](prototype/admin/media.html) |
| Yêu cầu | EX-10, EX-13, EX-16 |

- **Biến thể công khai.** `.empty` (viền đứt `--lilac-300`, bo `--r-panel`); `.empty--wide` khi thay cho cả một danh sách (tối đa 40rem); trên `.band` tự đổi nền giấy. Hành động thường là nút Messenger hoặc link về trang khác. Khi `messenger_url` NULL, câu giải thích không được nhắc tới Messenger: mỗi khối trống có hai biến thể câu (`data-msg="on"` / `"off"`), biến thể "off" dùng link nội bộ làm thao tác (DS-80).
- **Biến thể quản trị.** `.list-blank` (`.list-blank-title`, icon, lời dẫn, `.notice-actions` với nút Thêm) cho trang danh sách; trống theo bộ lọc không có icon, có nút `.btn-text` "Xem tất cả" / "Bỏ lọc". `.list-empty` cho danh sách trong form (ListEditor, PhotoRows). `.ent-group-empty` cho nhóm gói trống.
- **Trạng thái.** Chỉ có trạng thái Trống; bốn trạng thái còn lại: không áp dụng.
- **Lớp CSS.** `.empty .empty--wide` (public.css); `.list-blank .list-blank-title .list-empty .ent-group-empty` (admin.css).
- **Ghi chú.** Gộp từ `.readers-empty`, `.catalog-empty`, `.pkg-empty` (công khai) và `.panel.empty-state` (quản trị). Viền đứt nghĩa là "chỗ này còn trống".

### CMP-88. RuleNote

| | |
|---|---|
| File dự kiến | `src/components/public/RuleNote.astro` |
| Mục đích | Ghi chú quy tắc ngắn có icon, nền `--lilac-50` |
| Dùng ở | Quy tắc không trùng số (`/`, `/huong-dan-trai-bai`), ghi chú audio dùng chung file trong ReaderCard |
| Bản mẫu | [prototype/huong-dan-trai-bai.html#tarot](prototype/huong-dan-trai-bai.html#tarot) |
| Yêu cầu | BR-05, Q-A14 |

- **Cấu tạo.** `.rule-note > svg.icon (i-info) + p`.
- **Trạng thái.** Năm trạng thái chung: không áp dụng. Trên `.band` đổi nền giấy.
- **Lớp CSS.** `.rule-note`.

### CMP-89. StatusPill và Tag

| | |
|---|---|
| File dự kiến | Lớp CSS quản trị (không tách component) |
| Mục đích | Nhãn trạng thái bằng chữ (Đang hiện, Đang ẩn, Đang trống, Sẽ hiện sau khi bấm Lưu) và thẻ nhỏ (Chỉ chủ dự án, Nguyên văn, Hồ sơ của bạn, Còn thiếu N mục, Website hiện Sắp ra mắt) |
| Dùng ở | Nhiều trang quản trị |
| Bản mẫu | [prototype/admin/readers.html](prototype/admin/readers.html) |

- **Cấu tạo.** `.state-pill[data-on]` (chấm đặc hoặc chấm rỗng + chữ); `.tag`, `.tag--warn` (nền `--gold-50`), `.tag--mine`.
- **Trạng thái.** Năm trạng thái chung: không áp dụng (chính nó hiển thị trạng thái của bản ghi).
- **Truy cập.** Trạng thái luôn có chữ, không chỉ dựa vào màu.
- **Lớp CSS.** `.state-pill .tag .tag--warn .tag--mine`.

## 8. Khối riêng của trang (không tách component)

Các khối dưới đây chỉ dùng ở một trang, nằm trong component nội dung của trang đó (`HomeContent`, `AboutContent`, `PackagesIndexContent`, `ProcessContent`...). Mô tả chi tiết ở [page-specifications.md](page-specifications.md).

| Khối | Trang | Lớp CSS | Ghi chú |
|---|---|---|---|
| Cột chủ đề của danh mục | `/dich-vu` | `.catalog-layout .catalog-aside .catalog-main` | TopicList trong cột dính từ 1024 px, lưới 4fr/8fr |
| "Cùng một gói, mỗi Reader một cách đọc" + "Nhận kết quả" | `/dich-vu` | `.after-layout .after-col` | F-S05 (chuỗi i18n, GĐ; chưa có khoá `site_content`), FactList, ReaderListLink |
| Bố cục trang Hướng dẫn | `/huong-dan-trai-bai` | `.guide .guide-layout` | Lưới 7fr/4fr với GuideAside |
| Đầu trang Thông điệp | `/thong-diep-vu-tru` | `.bless-page .bless-intro .bless-note .next-head .next-layout` | Không dùng PageIntro (GĐ: đã có khung vàng của lá bài) |
| Khối kết quả thêm | `/quy-trinh` | `.result-more .no-steps` | `.no-steps` trên `main` ẩn thẻ số khi `process_steps` NULL |
| Đầu và cuối các phần tóm tắt ở Trang chủ (Về chúng tôi, Hướng dẫn trải bài) | `/` | `.about-head .about-more .guides .guides-head .guides-more` | Tiêu đề phần và link dẫn sang trang con |

## 9. Hành vi JavaScript thuộc thiết kế

Trang công khai không dùng framework phía trình duyệt. Chỉ năm hành vi dưới đây là thiết kế, phải mang sang bản thật; phần còn lại của `public.js` chỉ phục vụ bản mẫu. Bản thật nằm trong `src/scripts/` (`audio.ts`, `blessing.ts`, `details-anchor.ts`, `nav.ts`, `video.ts`).

| Hành vi | Component | Mô tả |
|---|---|---|
| Phát audio | AudioPlayer (CMP-48) | Điều khiển `<audio>`, cập nhật `data-state`, thanh tiến trình, thời gian, `aria-label`; mỗi lúc chỉ một file phát |
| Thông điệp trong ngày | BlessingBlock (CMP-46) | Gọi `/api/blessing/today`, lưu `localStorage`, đặt `data-state`, `data-length`, nút Thử lại |
| Mở `<details>` theo anchor | MoreDetails (CMP-24), GuideSection (CMP-43) | URL có hash trùng `id` của một `<details>` (hoặc của phần tử trong nó) thì mở `<details>` đó; nghe cả `hashchange` và khi bấm lại link anchor đang ở. Không có JS vẫn bấm mở được |
| Menu điện thoại | SiteHeader (CMP-11), `nav.ts` | Nút Menu mở/đóng `#nav-sheet` (`aria-expanded`, đổi nhãn nút), mở thì focus vào link đầu; bấm một link trong sheet thì đóng; Esc đóng và trả focus về nút Menu; khi mở, `main`, chân trang và skip link mang `inert` và trang khoá cuộn; màn hình rộng tới ≥ 1024 px (có menu ngang) thì tự đóng |
| Video bấm mới tải | VideoEmbed (CMP-51), `video.ts` | Bấm nút phát mới chèn iframe từ `data-embed-src` (chỉ nhận youtube-nocookie và plugin video của Facebook); `data-state` `idle` → `loading` → `ready`, hoặc `error` khi địa chỉ không hợp lệ hoặc sau 15 giây chưa tải xong: bỏ iframe, chỉ còn link mở video ở trang gốc (focus chuyển sang link nếu đang ở nút phát) |

Trang quản trị: mọi component có đuôi `.tsx` là island Preact; island không bao giờ import từ `src/server/` (CLAUDE.md).

## 10. Đối chiếu với kế hoạch Foundation

Kế hoạch [2026-11-30-public-site-foundation.md](../superpowers/plans/2026-11-30-public-site-foundation.md) đã đặt tên và props cho phần lớn component công khai. Ngày 02/12/2026 kế hoạch đã sửa theo các quyết định thiết kế được duyệt. Bảng dưới ghi chỗ đã sửa trong kế hoạch và chỗ đã làm khi triển khai (T-):

| Component | Thiết kế cần | Trạng thái trong kế hoạch |
|---|---|---|
| ReaderCard (CMP-27) | Công cụ, Sở trường, Phù hợp với hiện ngay trên thẻ; trong Chi tiết chỉ còn mô tả dài, ảnh bộ bài, audio kết nối | Đã sửa (Task 12; DS-127) |
| ReaderView | Thêm `introIsConnection: boolean` để hiện nhãn gộp | Đã sửa (Task 8, 12, 13; DS-128) |
| MoreDetails (CMP-24) | "Chi tiết" / "Thu gọn"; test chữ trong `summary` theo | Đã sửa (Task 11, 12; DS-125) |
| ReaderListLink (CMP-16) | Nhãn "Chọn Reader và đặt lịch" | Đã sửa (Task 11, 14; DS-122) |
| BookingButton (CMP-15) | Thêm `readerName`, `packageName?` cho `aria-label`; không có dòng phụ | Đã sửa (Task 11; DS-126 đã bỏ) |
| AudioPlayer (CMP-48) | Thêm `kind`, `readerName` | Đã thêm props (Task 11). Đã chốt D-06: nâng cấp dần, `kind` bắt buộc, test cả hai trạng thái (theo quyết định của người bảo trì kỹ thuật (02/12/2026)) |
| HomePageView | Đọc `result_delivery`, `payment_summary`, `topics`, `scope_disclaimer`, `reader_choice_guidance`, `energy_connection`, Reader, hướng dẫn có nội dung | Đã sửa (Task 10, 14) |
| PackagesIndexView | Đọc `result_delivery`, `payment_summary` như `/quy-trinh` | Đã sửa (Task 9, 13; `TermsBlock`) |
| TopicList (CMP-37) | `scope_disclaimer` NULL thì hiện câu mặc định | Đã sửa (Task 9, 13) |
| BlessingBlock (CMP-46) | Trang riêng hiện lá trống, Trang chủ ẩn | Đã sửa (Task 15, `variant`) |
| GuideView (CMP-43) | Mục chưa có nội dung bị ẩn; thêm `author` | Ẩn mục: đã có (Task 10). `author`: đã làm (T4.4, T5.4) |
| PackageCard (CMP-29) | Thêm `maxQuestions`, `deliverables`, `readers` (id, tên, ảnh, dòng chảy), `variant`; `loadPackagesIndex` đọc thêm `offerings` và `readers` | Đã làm (T4.3, T5.3) |
| PriceTag (CMP-30) | Thêm `maxQuestions`, `size` | Đã làm (T5.3; `size` mặc định `'row'`, F53) |
| PackageDetail (CMP-33) | Thêm `summary`, `categoryPackageCount`, `topics`, `scopeDisclaimerHtml`; gói không có trả trang 404 biến thể gói | Đã làm (T4.3, T5.3, T5.6; DS-124 đã áp dụng ở Task 13) |
| ProcessContent (CMP-38, CMP-39) | Quy ước Markdown để render `process_steps`, `reader_choice_guidance` thành `.steps` và `.intuition` | Đã chốt D-07 (theo quyết định của người bảo trì kỹ thuật (02/12/2026)); `parseSteps`, `parseTopicCounts` ở T4.4 |
| Prose `.policy` (CMP-21) | Seed `payment_summary` dạng danh sách có nhãn | ĐX |
| Slug gói nhóm 3 | Bản mẫu `giai-ma-su-menh`, seed `giai-ma-su-menh-linh-hon` | Đã chốt D-12: `giai-ma-su-menh-linh-hon` (theo quyết định của người bảo trì kỹ thuật (02/12/2026)) |
| HomeHero (CMP-25) | Câu mở đầu viết hoa đầu câu (DS-123) | Đã sửa: seed `tagline` (Task 4) viết hoa đầu câu, ba dòng; Task 14 đặt trong `h1.tagline`, bỏ `<p>` bao ngoài |

## 11. Chỉ thuộc bản mẫu, không xây dựng

| Thành phần | Lớp hoặc thuộc tính | Lý do có trong bản mẫu |
|---|---|---|
| Bảng "Bản mẫu" | `.proto .proto-toggle .proto-panel .proto-swatch` | Chuyển trạng thái để duyệt |
| Đánh dấu nội dung tạm | `body.show-ph [data-ph]` | Viền cam nét đứt quanh nội dung chưa có thật |
| Link ra ngoài giả | `a[data-route]` | Báo đích thật (Google Form, Messenger, ảnh gốc R2...) bằng toast thay vì mở |
| Toast trang công khai | `.toast` trong public.css | Hiện thông báo của `data-route` |
| Định tuyến bản mẫu | `public.js` (`/` sang `home.html`...), `?role=`, `?goi=`, `?ma=` | Mô phỏng đường dẫn thật trên file tĩnh |
| Đổi vai trò | `sessionStorage`, `pp-role` | Xem giao diện owner và reader |
| Dữ liệu mẫu | Mèo, Lan Uyên, Jane, hồ sơ "Hoa Mai", 24 thông điệp, 17 file media, 14 dòng nhật ký | Nội dung tạm, mang `data-ph` khi không có trong brief |

## 12. Vấn đề mở liên quan component

**Đã xử lý ngày 02/12/2026** (theo quyết định của người bảo trì kỹ thuật; chi tiết ở [design-system.md](design-system.md) mục 17.2): hướng dẫn chưa có nội dung thì ẩn, "Đang cập nhật" đã bỏ (CMP-43, DS-134); thông tin nhanh của Reader nằm ngoài Chi tiết (CMP-27, DS-127); `scope_disclaimer` NULL dùng câu mặc định, đã ghi vào api-specification mục 4 (CMP-37); `follow_up_scope` tối đa 600 ký tự (CMP-35, api-specification mục 3.8); tab "Soạn" / "Xem trước" trong ô Markdown (CMP-64, DS-139, system-architecture mục 7.3); cột mô tả ảnh (alt) giữ là đề xuất F-AD14 (DS-97); dòng phụ dưới nút Đặt lịch đã bỏ (CMP-15, DS-126).

Các mục 1, 3, 5, 6, 7, 8, 9 dưới đây đã xử lý ngày 02/12/2026 theo quyết định của người bảo trì kỹ thuật (02/12/2026) (D-11, D-08, D-03, D-09, D-04, D-05, D-06), ghi "Đã xử lý" tại chỗ; số thứ tự giữ nguyên. Các mục còn lại còn mở, gom lại để người duyệt xử lý một lần. Không tự sửa tài liệu yêu cầu hay kiến trúc khi chưa được duyệt.

1. **Đã xử lý (D-11): giữ ràng buộc `packages_active_complete`, gói nào có đủ mô tả mới bật** (CMP-29, CMP-33; liên quan Q-M01, Q-M02). Trước đây: hỏi nên ra mắt chỉ với Tarot basic hay nới ràng buộc.
2. **`isRomanceTopic` so khớp chuỗi con** (CMP-74): "Self-love", "updating" bị chặn nhầm. ĐX: so theo ranh giới từ, có test; và áp cho `specialties` (CMP-65).
3. **Đã xử lý (D-08): `GET /api/admin/media` trả `used_in` và `uploaded_by`, tính theo tập bằng một truy vấn `UNION ALL`** (nơi dùng của media, CMP-54). Trước đây: API chưa trả `used_in`.
4. **Giới hạn dung lượng upload** (CMP-52, CMP-55): tạm 20 MB (TD-14) cho tới khi chốt Q-M24, F-AD08, NFR-13.
5. **Đã xử lý (D-03): `display_name` tối đa 80 ký tự**, khớp database-design mục 5.4 và bản mẫu. Trước đây: api-specification mục 3.8 và 6.3 ghi 120.
6. **Đã xử lý (D-09): trang 500 khi D1 lỗi (không đọc được `site_settings`) ẩn link liên hệ như bản mẫu** (CMP-47). Trước đây: còn hai phương án khác là link Messenger dự phòng trong biến môi trường và bản cache của `site_settings`.
7. **Đã xử lý (D-04): route `/admin/guides` ghi ở system-architecture mục 4.4 và api-specification mục 6.6** (CMP-71).
8. **Đã xử lý (D-05): ngắt dòng trong Markdown dùng `breaks: true` (một lần xuống dòng thành `<br>`), ghi ở system-architecture mục 7.3 và TD-10** (CMP-64, CMP-21). Khớp gợi ý ở `full_bio` "Viết như tin nhắn bình thường" và tab Xem trước của bản mẫu.
9. **Đã xử lý (D-06): AudioPlayer nâng cấp dần, test cả hai trạng thái** (`<audio controls>` khi chưa có JS, nút tự dựng khi có JS; CMP-48). Trước đây: kế hoạch Task 11 chỉ kiểm `controls`.
10. **Q-A22** (CMP-46, CMP-77): quyết định có thẻ "Hôm nay" ở trang quản trị thông điệp và có render thông điệp phía server (không cần JS) được không.
11. **Q-A11** (CMP-27, CMP-36): đối tượng phù hợp hiện công khai theo phương án mặc định; câu hỏi còn mở với khách.
12. **Số Reader khác 3** (CMP-25): đã thiết kế (tối đa 3 lá đầu theo `sort_order`; 1 lá đứng thẳng; 0 thì bỏ bộ bài). Quy tắc "3 lá đầu" là GĐ.
13. **VideoEmbed** (CMP-51): đã có bản mẫu. TD-26 còn trạng thái "Đề xuất" trong technical-decisions.md; thiết kế theo đúng TD-26 và system-architecture mục 7.3.
