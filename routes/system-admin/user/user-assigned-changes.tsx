import { useTranslations } from "use-intl";
import { buildIdPatch } from "./user-assigned-form-schema";

/**
 * "จะเพิ่ม 2 · จะเอาออก 1" ข้างหัว section — รายการยาวต้องเลื่อน แถวที่ติ๊กพลาดหลุดจอไปแล้ว
 * ไม่มีทางรู้ก่อนกดบันทึก จึงบอกส่วนต่างเทียบกับค่าตอนเปิดฟอร์มไว้ตรงนี้ตลอด
 */
export function PendingChanges({
  initial,
  current,
}: {
  readonly initial: string[];
  readonly current: string[];
}) {
  const t = useTranslations("systemAdmin.user");
  const { add, remove } = buildIdPatch(initial, current);
  const parts = [
    add.length > 0 && t("pendingAdd", { count: add.length }),
    remove.length > 0 && t("pendingRemove", { count: remove.length }),
  ].filter(Boolean);

  return (
    <span role="status" className="text-warning-ink text-xs font-medium">
      {parts.join(" · ")}
    </span>
  );
}
