// Ảnh bộ bài của một Reader (CMP-53, PG-12 khối 8): ảnh của các công cụ đang chọn dạng lưới chỉ xem
// (dùng chung cho mọi Reader dùng công cụ đó, sửa ở Danh mục) và ảnh riêng của Reader (PhotoRows:
// lên, xuống, gỡ, thêm; tối đa 20). Website hiện ảnh công cụ trước, rồi ảnh riêng; VAL-13 cần ít nhất
// một ảnh tính cả hai phần. Lỗi của cả danh sách (`deck_photo_ids`) hiện ở PhotoRows.
import { ta } from '../../i18n/t';
import type { MediaRef, ToolRecord } from '../../shared/api-types';
import { localize } from '../../shared/localized';
import { ADMIN_CATALOG_TOOLS_HREF } from '../../shared/routes';
import AdminEmptyState from './AdminEmptyState';
import CatalogHint from './CatalogHint';
import PhotoRows from './PhotoRows';
import type { UploadDeps } from './lib/upload';

interface DeckPhotoListProps {
  /** Công cụ đang chọn trong form, theo thứ tự công cụ. */
  tools: readonly ToolRecord[];
  /** Ảnh riêng của Reader, theo thứ tự hiển thị. */
  photos: readonly MediaRef[];
  onChange: (photos: MediaRef[]) => void;
  error?: string | undefined;
  /** Id các ảnh riêng đã lưu (ảnh khác ghi "Ảnh mới, lên website khi bạn bấm Lưu"). */
  savedIds?: readonly string[];
  /** Chỉ để test: XHR, đọc kích thước ảnh, `fetch` của hộp thư viện. */
  deps?: Pick<UploadDeps, 'xhr' | 'dimensions'> & { fetch?: typeof fetch };
}

export default function DeckPhotoList({
  tools,
  photos,
  onChange,
  error,
  savedIds,
  deps,
}: DeckPhotoListProps) {
  const toolPhotos = tools.flatMap((tool) => {
    const toolName = localize(tool.name, 'vi') ?? tool.id;
    return tool.photos.map((photo) => ({ photo, toolName }));
  });
  return (
    <div class="stack">
      <div class="stack-sm">
        <h3 class="sub-title">{ta('deck.toolPhotos')}</h3>
        <div class="photo-grid">
          {toolPhotos.length > 0 ? (
            toolPhotos.map(({ photo, toolName }, i) => (
              <div class="photo" key={`${i}-${photo.id}`}>
                <div class="photo-img">
                  <img src={photo.url} alt="" loading="lazy" decoding="async" />
                </div>
                <p class="photo-cap">
                  {photo.original_filename ?? toolName}
                  <small>{ta('deck.toolPhoto.of', { tool: toolName })}</small>
                </p>
              </div>
            ))
          ) : (
            <AdminEmptyState variant="inline" text={ta('deck.toolPhotos.empty')} />
          )}
        </div>
        <CatalogHint text={ta('deck.toolPhotos.hint')} href={ADMIN_CATALOG_TOOLS_HREF} />
      </div>
      <PhotoRows
        path="deck_photo_ids"
        legend={ta('deck.own')}
        optional
        photos={photos}
        onChange={onChange}
        emptyText={ta('deck.own.empty')}
        hint={ta('deck.own.hint')}
        error={error}
        savedIds={savedIds}
        deps={deps}
      />
    </div>
  );
}
