import { useTranslations } from "use-intl";
import { toast } from "sonner";
import {
  ImageGallery,
  type ImageGalleryController,
} from "@/components/share/image-gallery";
import {
  IMAGE_MAX_BYTES,
  IMAGE_MIME_TYPES,
  formatBytes,
} from "@/lib/image-upload";
import {
  ASSET_REGISTER_MAX_PHOTOS,
  useSyncAssetRegisterPhotos,
  type AssetRegisterPhoto,
  type AssetRegisterPhotoManifestItem,
} from "./use-asset-register";

/**
 * แกลเลอรีรูปของใบ Register — รูปหลัก 1 รูป + รูปเพิ่มเติม (สูงสุด {ASSET_REGISTER_MAX_PHOTOS})
 * ทุกการกระทำบันทึกทันทีผ่าน `PUT …/photos` ไม่รอปุ่ม Save ของใบ เพราะใบที่ post แล้วไม่มีโหมดแก้ไข
 * แต่ยังเปลี่ยนรูปได้ (รูปไม่กระทบบัญชี)
 */
export function AssetRegisterPhotos({
  registerId,
  photos,
  editable,
}: {
  /** ว่าง = ใบใหม่ที่ยังไม่บันทึก */
  readonly registerId: string | undefined;
  readonly photos: readonly AssetRegisterPhoto[];
  readonly editable: boolean;
}) {
  const t = useTranslations("imageGallery");
  const sync = useSyncAssetRegisterPhotos();

  if (!registerId)
    return <p className="text-muted-foreground text-xs">{t("saveFirst")}</p>;

  const ordered = [...photos].sort((a, b) => a.sort_order - b.sort_order);
  if (!editable && !ordered.length)
    return <p className="text-muted-foreground text-xs">{t("empty")}</p>;
  const keep = (list: readonly AssetRegisterPhoto[], primaryId?: string) =>
    list.map<AssetRegisterPhotoManifestItem>((photo) => ({
      id: photo.id,
      is_primary: primaryId ? photo.id === primaryId : photo.is_primary,
    }));
  const save = (gallery: AssetRegisterPhotoManifestItem[], files: File[]) =>
    sync.mutate({ id: registerId, gallery, files });

  const gallery: ImageGalleryController = {
    items: ordered.map((photo) => ({
      key: photo.id,
      // presign ไม่สำเร็จ → url ว่าง ภาพไม่ขึ้นแต่ยังลบ/เลื่อนได้
      url: photo.url ?? "",
      altText: null,
      isPrimary: photo.is_primary,
    })),
    canAddMore: ordered.length < ASSET_REGISTER_MAX_PHOTOS,
    addFiles: (selected) => {
      const room = ASSET_REGISTER_MAX_PHOTOS - ordered.length;
      const accepted: File[] = [];
      for (const file of Array.from(selected)) {
        if (accepted.length >= room) {
          toast.warning(t("maxImages", { max: ASSET_REGISTER_MAX_PHOTOS }));
          break;
        }
        if (!IMAGE_MIME_TYPES.includes(file.type)) {
          toast.warning(t("imageTypeError"));
          continue;
        }
        if (file.size > IMAGE_MAX_BYTES) {
          toast.warning(
            t("imageSizeError", { size: formatBytes(IMAGE_MAX_BYTES) }),
          );
          continue;
        }
        accepted.push(file);
      }
      if (!accepted.length) return;
      save(
        [
          ...keep(ordered),
          ...accepted.map((_, index) => ({ file_index: index })),
        ],
        accepted,
      );
    },
    remove: (key) =>
      save(keep(ordered.filter((photo) => photo.id !== key)), []),
    setPrimary: (key) => save(keep(ordered, key), []),
    move: (key, direction) => {
      const from = ordered.findIndex((photo) => photo.id === key);
      const to = from + direction;
      if (from < 0 || to < 0 || to >= ordered.length) return;
      const next = [...ordered];
      [next[from], next[to]] = [next[to], next[from]];
      save(keep(next), []);
    },
  };

  return (
    <ImageGallery disabled={!editable || sync.isPending} gallery={gallery} />
  );
}
