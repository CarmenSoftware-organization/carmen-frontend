import { useEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl";
import { useFieldArray, useWatch, type UseFormReturn } from "react-hook-form";
import { BoxIcon, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DataGrid,
  DataGridContainer,
} from "@/components/ui/data-grid/data-grid";
import { DataGridTable } from "@/components/ui/data-grid/data-grid-table";
import { DeleteDialog } from "@/components/ui/delete-dialog";
import { CompactSection } from "@/components/share/compact-section";
import { ItemCards } from "@/components/share/item-cards";
import EmptyComponent from "@/components/empty-component";
import { getDeleteDescription } from "@/lib/form-utils";
import { useElementWidth } from "@/hooks/use-element-width";
import { SRT_ITEM, type SrtFormValues } from "./srt-form-schema";
import { useSrtItemTable } from "./use-srt-item-table";

/**
 * กล่องรายการแคบกว่านี้ (px) = การ์ดแถวละใบ (มือถือ / tablet) — เกณฑ์เดียวกับแม่แบบ PR
 * และใบเบิก แทนตารางที่เลื่อนแนวนอนซ่อนจำนวน/คำอธิบายไว้หลังขอบ
 */
const ITEM_CARDS_MAX_WIDTH = 900;

/** ป้ายของช่องในการ์ด (column id → คีย์ใต้ `field`) */
const SRT_ITEM_CARD_LABELS = {
  requested_qty: "requested",
  description: "description",
} as const;

interface SrtItemFieldsProps {
  readonly form: UseFormReturn<SrtFormValues>;
  readonly disabled: boolean;
  readonly readOnly?: boolean;
}

export function SrtItemFields({
  form,
  disabled,
  readOnly = false,
}: SrtItemFieldsProps) {
  "use no memo";
  const t = useTranslations("storeOperation.storeRequisitionTemplate");
  const tfl = useTranslations("field");
  const [deleteIndex, setDeleteIndex] = useState<number | null>(null);

  const {
    fields: itemFields,
    prepend: prependItem,
    remove: removeItem,
  } = useFieldArray({ control: form.control, name: "items" });

  const workflowId = useWatch({ control: form.control, name: "workflow_id" });
  const fromLocationId = useWatch({
    control: form.control,
    name: "from_location_id",
  });
  const toLocationId = useWatch({
    control: form.control,
    name: "to_location_id",
  });

  // เปลี่ยนคลังหรือเวิร์กโฟลว์แล้ว สินค้าที่เลือกไว้อาจไม่อยู่ในเกณฑ์ใหม่ (ต้องมีทั้งสองคลัง +
  // อยู่ในชุดของเวิร์กโฟลว์) — ล้างสินค้าทุกแถวให้เลือกใหม่ ทรงเดียวกับฟอร์มใบเบิก
  // (`sr-item-fields.tsx`) · ล้างเฉพาะเมื่อเกณฑ์เดิมครบทั้งสามค่า ไม่งั้นตอนเปิดแม่แบบเก่าที่ค่า
  // ทยอยมาจากว่าง → มีจริง จะล้างสินค้าที่เพิ่งโหลดทิ้ง
  const prevPair = useRef<string | null>(null);
  useEffect(() => {
    const pair = `${fromLocationId}|${toLocationId}|${workflowId}`;
    const prev = prevPair.current;
    prevPair.current = pair;
    if (prev === null || prev === pair) return;
    const [prevFrom, prevTo, prevWorkflow] = prev.split("|");
    if (!prevFrom || !prevTo || !prevWorkflow) return;
    itemFields.forEach((_, index) => {
      form.setValue(`items.${index}.product_id`, "", { shouldDirty: true });
      form.setValue(`items.${index}.product_name`, "");
      form.setValue(`items.${index}.product_local_name`, "");
      form.setValue(`items.${index}.product_code`, "");
      form.setValue(`items.${index}.inventory_unit_name`, "");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ล้างเมื่อเกณฑ์กรองเปลี่ยนเท่านั้น
  }, [fromLocationId, toLocationId, workflowId]);

  // ช่องเลือกสินค้าต้องรู้คลังทั้งคู่ + เวิร์กโฟลว์ก่อน — กันตั้งแต่ปุ่มเพิ่มรายการ ปุ่มยังกดได้
  // (ไม่ปิดตาย ไม่งั้นคนกดไม่ติดแล้วไม่รู้ว่าทำไม) แต่บอกเหตุผล
  const handleAddItem = () => {
    if (!workflowId || !fromLocationId || !toLocationId) {
      toast.warning(t("selectHeaderFirst"));
      return;
    }
    prependItem({ ...SRT_ITEM });
  };

  // ตัดสินชุดความกว้างคอลัมน์จากกล่องตาราง ไม่ใช่จอ (หัก border 1px สองข้างของ DataGridContainer)
  const [setGridBox, gridBoxWidth] = useElementWidth();
  const { table } = useSrtItemTable({
    containerWidth: gridBoxWidth == null ? undefined : gridBoxWidth - 2,
    form,
    itemFields,
    disabled,
    readOnly,
    onDelete: setDeleteIndex,
  });
  // ยังไม่ได้วัด (undefined) = ตาราง
  const asCards =
    gridBoxWidth !== undefined && gridBoxWidth < ITEM_CARDS_MAX_WIDTH;
  const emptyMessage = (
    <EmptyComponent
      icon={BoxIcon}
      title={t("noItems")}
      description={t("noItemsDesc")}
    />
  );

  return (
    <CompactSection
      first
      frameless
      title={tfl("items")}
      description={t("itemsDesc")}
      count={itemFields.length}
      action={
        !readOnly ? (
          <Button
            type="button"
            size="sm"
            disabled={disabled}
            onClick={handleAddItem}
            variant="secondary"
          >
            <Plus /> {t("addItem")}
          </Button>
        ) : undefined
      }
    >
      {form.formState.errors.items?.message && (
        <p className="text-destructive mb-2 text-xs" role="alert">
          {form.formState.errors.items.message}
        </p>
      )}
      {/* กล่องที่ผูก ref ต้องอยู่ทั้งสองโหมด ไม่งั้นสลับแล้ววัดไม่ได้อีก */}
      <div ref={setGridBox}>
        {asCards ? (
          <ItemCards
            table={table}
            emptyMessage={emptyMessage}
            labelKeys={SRT_ITEM_CARD_LABELS}
            columnsClassName="@xl:grid-cols-2"
          />
        ) : (
          <DataGrid
            table={table}
            // กล่อง 900–1010: เลื่อนแนวนอนแทนการบีบช่องกรอก/lookup · 740 = ผลรวม size ชุดแบ่งสัดส่วน
            tableClassNames={{ base: "min-w-[740px]" }}
            recordCount={itemFields.length}
            tableLayout={{ cellAlign: readOnly ? "top" : "middle" }}
            emptyMessage={emptyMessage}
          >
            <DataGridContainer>
              <DataGridTable />
            </DataGridContainer>
          </DataGrid>
        )}
      </div>

      <DeleteDialog
        open={deleteIndex !== null}
        onOpenChange={(o) => {
          if (!o) setDeleteIndex(null);
        }}
        title={t("removeItem")}
        description={getDeleteDescription(deleteIndex, form)}
        onConfirm={() => {
          if (deleteIndex === null) return;
          removeItem(deleteIndex);
          setDeleteIndex(null);
        }}
      />
    </CompactSection>
  );
}
