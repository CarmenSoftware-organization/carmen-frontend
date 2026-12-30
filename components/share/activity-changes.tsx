import { Loader2 } from "lucide-react";
import { useTranslations } from "use-intl";
import { useActivityLogDetail } from "@/hooks/use-activity-log";
import { useProfile } from "@/hooks/use-profile";
import type {
  ActivityChildChange,
  ActivityFieldChange,
} from "@/types/activity-log";
import {
  HIDDEN_FIELDS,
  formatValue,
  humanize,
  indexRows,
  relationLabel,
  rowLabelOf,
} from "./activity-format";

function FieldChangeRow({ change }: { change: ActivityFieldChange }) {
  const { dateFormat } = useProfile();
  return (
    <div className="text-micro grid grid-cols-[minmax(0,9rem)_1fr] gap-2 py-0.5">
      <span className="text-muted-foreground truncate" title={change.field}>
        {humanize(change.field)}
      </span>
      <span className="min-w-0 break-words">
        <span className="text-muted-foreground line-through">
          {formatValue(change.old, dateFormat)}
        </span>
        <span className="mx-1">→</span>
        <span className="font-medium">
          {formatValue(change.new, dateFormat)}
        </span>
      </span>
    </div>
  );
}

function RowMarkLine({ mark, label }: { mark: string; label: string }) {
  return (
    <p className="text-micro py-0.5">
      <span className="text-muted-foreground mr-1">{mark}</span>
      {label}
    </p>
  );
}

function ChildChangeBlock({
  child,
  label,
  rowsById,
}: {
  child: ActivityChildChange;
  label: string;
  rowsById: Map<string, Record<string, unknown>>;
}) {
  const t = useTranslations("activity");
  const counts = [
    { label: t("added"), n: child.added.length },
    { label: t("removed"), n: child.removed.length },
    { label: t("updated"), n: child.updated.length },
  ].filter((c) => c.n > 0);

  // แถวที่เหลือแต่ฟิลด์ที่ซ่อนอยู่แล้ว = ไม่มีอะไรให้ดู
  const updated = child.updated
    .map((row) => ({
      ...row,
      fields: row.fields.filter((f) => !HIDDEN_FIELDS.has(f.field)),
    }))
    .filter((row) => row.fields.length > 0);

  return (
    <div className="space-y-1">
      <p className="text-micro font-semibold">
        {label}{" "}
        <span className="text-muted-foreground font-normal">
          {counts.map((c) => `${c.label} ${c.n}`).join(" · ")}
        </span>
      </p>

      {child.added.map((row, i) => (
        <RowMarkLine
          key={`added-${String(row.id ?? i)}`}
          mark="+"
          label={rowLabelOf(row, String(row.id ?? ""))}
        />
      ))}

      {child.removed.map((row, i) => (
        <RowMarkLine
          key={`removed-${String(row.id ?? i)}`}
          mark="−"
          label={rowLabelOf(row, String(row.id ?? ""))}
        />
      ))}

      {updated.map((row) => (
        <div key={row.id} className="border-muted border-l-2 pl-2">
          <p className="text-micro font-medium">
            {rowLabelOf(rowsById.get(row.id), row.id)}
          </p>
          {row.fields.map((f) => (
            <FieldChangeRow key={f.field} change={f} />
          ))}
        </div>
      ))}
    </div>
  );
}

/**
 * สิ่งที่เปลี่ยนไปของ log รายการเดียว (ฟิลด์ + แถวลูก) — โหลด diff เองตอน mount
 * ใช้ร่วมกันระหว่าง activity sheet ของเอกสาร กับแผงรายละเอียดของหน้า Activity Log
 */
export function ActivityChanges({ logId }: { logId: string }) {
  const t = useTranslations("activity");
  const { data, isLoading, isError } = useActivityLogDetail(logId);

  if (isLoading)
    return (
      <p className="text-muted-foreground text-micro flex items-center gap-2 py-2">
        <Loader2 className="size-3 animate-spin" />
      </p>
    );

  if (isError || !data)
    return <p className="text-destructive text-micro py-2">{t("loadError")}</p>;

  const fields = data.changes.fields.filter((f) => !HIDDEN_FIELDS.has(f.field));

  // ก้อน JSON ของ workflow เป็นอาร์เรย์ของออบเจกต์ backend จึงนับเป็นตารางลูกด้วย
  const children = data.changes.children.filter(
    (c) => !HIDDEN_FIELDS.has(c.relation),
  );

  if (!fields.length && !children.length)
    return (
      <p className="text-muted-foreground text-micro py-2">{t("noChanges")}</p>
    );

  return (
    <div className="space-y-2 py-2">
      {fields.length > 0 && (
        <div>
          {fields.map((f) => (
            <FieldChangeRow key={f.field} change={f} />
          ))}
        </div>
      )}
      {children.map((child) => (
        <ChildChangeBlock
          key={child.relation}
          child={child}
          label={relationLabel(child.relation, data.entity_type)}
          rowsById={indexRows(data.new_data, child.relation)}
        />
      ))}
    </div>
  );
}
