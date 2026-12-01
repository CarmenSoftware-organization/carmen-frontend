import { useCallback, useMemo, useState } from "react";
import { useTranslations } from "use-intl";
import { DocFormHeader } from "@/components/share/doc-form-header";
import { FormPageShell } from "@/components/share/form-page-shell";
import {
  type ColumnDef,
  type SortingState,
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
} from "@tanstack/react-table";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  InputSuffixAddon,
  InputSuffixField,
  InputSuffixQty,
} from "@/components/ui/input/input-suffix";
import {
  DataGrid,
  DataGridContainer,
} from "@/components/ui/data-grid/data-grid";
import { DataGridTable } from "@/components/ui/data-grid/data-grid-table";
import { DataGridColumnHeader } from "@/components/ui/data-grid/data-grid-column-header";
import { NameWithSubtext } from "@/components/share/name-with-sub-text";
import { distinctLocalName } from "@/lib/distinct-local-name";
import type {
  StoreRequisitionTemplate,
  StoreRequisitionTemplateDetail,
} from "@/types/store-requisition";

const buildQtyColumns = (
  tfl: ReturnType<typeof useTranslations>,
  onQtyChange: (id: string, qty: number) => void,
): ColumnDef<StoreRequisitionTemplateDetail>[] => [
  {
    id: "index",
    header: "#",
    size: 48,
    enableSorting: false,
    meta: {
      headerClassName: "text-center",
      cellClassName: "text-center text-muted-foreground tabular-nums",
    },
    cell: ({ row }) => row.index + 1,
  },
  {
    id: "product_name",
    accessorFn: (row) => row.product_name,
    header: ({ column }) => (
      <DataGridColumnHeader column={column} title={tfl("product")} />
    ),
    sortingFn: (a, b) =>
      (a.original.product_name ?? "").localeCompare(
        b.original.product_name ?? "",
      ),
    size: 360,
    cell: ({ row }) => (
      <NameWithSubtext
        primary={row.original.product_name || "—"}
        secondary={distinctLocalName(
          row.original.product_name ?? "",
          row.original.product_local_name ?? "",
        )}
      />
    ),
  },
  {
    id: "requested",
    header: tfl("requested"),
    enableSorting: false,
    size: 180,
    meta: { headerClassName: "text-right", cellClassName: "text-right" },
    cell: ({ row }) => {
      const d = row.original;
      return (
        <InputSuffixField>
          <InputSuffixQty
            aria-label={`${tfl("requested")} ${d.product_name ?? ""}`}
            defaultValue={d.requested_qty ?? 0}
            className="tabular-nums"
            onChange={(e) => {
              const n = e.target.valueAsNumber;
              onQtyChange(d.id, Number.isNaN(n) ? 0 : n);
            }}
          />
          {/* หน่วยนับคลังของสินค้า — ใบเบิกไม่มีช่องเลือกหน่วย */}
          <InputSuffixAddon className="w-16">
            <span className="text-muted-foreground flex-1 px-2 text-right text-xs">
              {d.inventory_unit_name}
            </span>
          </InputSuffixAddon>
        </InputSuffixField>
      );
    },
  },
  {
    id: "description",
    accessorFn: (row) => row.description,
    header: tfl("description"),
    enableSorting: false,
    size: 220,
    meta: { cellClassName: "text-muted-foreground", grow: true },
    cell: ({ row }) => row.original.description || "—",
  },
];

interface QtyStepProps {
  readonly template: StoreRequisitionTemplate;
  readonly onBack: () => void;
  readonly onContinue: (items: StoreRequisitionTemplateDetail[]) => void;
}

/**
 * ขั้นที่สองของการเปิดใบเบิกจากแม่แบบ — กรอกจำนวนที่ต้องการรอบนี้ ตั้ง 0 = ไม่เอา
 * (ทรงเดียวกับขั้นจำนวนของ PR) · จำนวนเป็น state ของขั้นนี้เอง ผู้เรียกต้องใส่
 * `key={template.id}` ให้เปลี่ยนแม่แบบแล้วค่าที่กรอกค้างไม่ตามมาด้วย
 */
export function QtyStep({ template, onBack, onContinue }: QtyStepProps) {
  const t = useTranslations("storeOperation.storeRequisition");
  const tfl = useTranslations("field");
  const tc = useTranslations("common");
  const rows = template.store_requisition_template_detail ?? [];

  // ตั้งต้นด้วยจำนวนที่แม่แบบเก็บไว้ — ปรับเฉพาะแถวที่รอบนี้ต่างออกไป
  const [qtyById, setQtyById] = useState<Record<string, number>>(() =>
    Object.fromEntries(rows.map((d) => [d.id, d.requested_qty ?? 0])),
  );

  const handleQtyChange = useCallback((id: string, qty: number) => {
    setQtyById((prev) => ({ ...prev, [id]: qty }));
  }, []);

  // columns ต้อง memo — ไม่งั้นพิมพ์เลขแล้ว cell remount ทิ้ง focus กลางคัน
  const columns = useMemo(
    () => buildQtyColumns(tfl, handleQtyChange),
    [tfl, handleQtyChange],
  );

  const [sorting, setSorting] = useState<SortingState>([]);

  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getRowId: (row) => row.id,
  });

  const pickedItems = rows.filter((d) => (qtyById[d.id] ?? 0) > 0);
  const route =
    template.from_location_name || template.to_location_name
      ? `${template.from_location_name ?? "—"} → ${template.to_location_name ?? "—"}`
      : null;

  return (
    <FormPageShell
      width="wide"
      header={
        // คลังต้นทาง → ปลายทางอยู่ใต้ชื่อ — ใบที่กำลังจะเกิดเบิกระหว่างคู่นี้ ต้องเห็นก่อนกรอกจำนวน
        <DocFormHeader
          flush
          title={
            template.workflow_name
              ? `${template.workflow_name} · ${template.name}`
              : template.name
          }
          subtitle={
            route ? `${route} — ${t("templateQtyDesc")}` : t("templateQtyDesc")
          }
          onBack={onBack}
          actions={
            <Button
              size="sm"
              onClick={() =>
                onContinue(
                  pickedItems.map((d) => ({
                    ...d,
                    requested_qty: qtyById[d.id] ?? 0,
                  })),
                )
              }
              disabled={pickedItems.length === 0}
            >
              {tc("next")}
              <ArrowRight />
            </Button>
          }
        />
      }
    >
      <div className="space-y-4">
        <DataGrid
          table={table}
          recordCount={rows.length}
          tableLayout={{
            headerBackground: true,
            rowBorder: true,
            // เซลล์มี input — clamp ใช้ -webkit-box แล้วทำ layout ของ control เพี้ยน
            rowClamp: false,
          }}
          tableClassNames={{
            // จอแคบกว่านี้ช่องจำนวนถูกบีบจนไม่เห็นตัวเลข — ตั้งขั้นต่ำแล้วเลื่อนแนวนอนแทน
            base: "text-xs min-w-[44rem]",
            headerRow: "h-10",
            bodyRow: "h-14",
          }}
        >
          <DataGridContainer className="rounded-lg border">
            <DataGridTable />
          </DataGridContainer>
        </DataGrid>
        {/* บอกจำนวนที่จะเข้าใบจริง — ตั้ง 0 ไว้หลายแถวแล้วกดต่อต้องไม่เซอร์ไพรส์ */}
        <p className="text-muted-foreground text-micro tabular-nums">
          {t("nItems", { count: pickedItems.length })}
        </p>
      </div>
    </FormPageShell>
  );
}
