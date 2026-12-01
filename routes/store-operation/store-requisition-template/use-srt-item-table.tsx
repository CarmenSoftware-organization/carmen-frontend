import { useTranslations } from "use-intl";
import {
  Controller,
  useWatch,
  type UseFormReturn,
  type Control,
  type FieldArrayWithId,
} from "react-hook-form";
import {
  type ColumnDef,
  type SortingState,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  InputSuffixAddon,
  InputSuffixField,
  InputSuffixPlain,
  InputSuffixQty,
} from "@/components/ui/input/input-suffix";
import { useQuantityFormatter } from "@/hooks/use-number-formatter";
import { LookupLocationPairProduct } from "@/components/lookup/lookup-location-pair-product";
import { NameWithSubtext } from "@/components/share/name-with-sub-text";
import { distinctLocalName } from "@/lib/distinct-local-name";
import { DataGridColumnHeader } from "@/components/ui/data-grid/data-grid-column-header";
import { fieldFocusRef } from "@/lib/field-focus";
import type { LocationPairProduct } from "@/types/product";
import type { SrtFormValues } from "./srt-form-schema";

const setProductToItem = (
  form: UseFormReturn<SrtFormValues>,
  index: number,
  value: string,
  product?: LocationPairProduct,
) => {
  const current = form.getValues(`items.${index}`);
  // shouldDirty: true จำเป็น — setValue ทั้ง object เลี่ยง field.onChange ของ Controller
  // ทำให้ dirtyFields ไม่อัปเดต (ทรงเดียวกับแม่แบบ PR)
  form.setValue(
    `items.${index}`,
    {
      ...current,
      product_id: value,
      product_name: product?.product_name ?? "",
      product_local_name: product?.product_local_name ?? "",
      product_code: product?.product_code ?? "",
      // หน่วยของบรรทัดใบเบิก = หน่วยนับคลังของสินค้าเสมอ (ไม่มีช่องเลือกหน่วย)
      inventory_unit_name: product?.inventory_unit_name ?? "",
    },
    { shouldDirty: true, shouldValidate: true },
  );
};

const ProductCell = ({
  control,
  form,
  index,
  disabled,
  readOnly,
}: {
  control: Control<SrtFormValues>;
  form: UseFormReturn<SrtFormValues>;
  index: number;
  disabled: boolean;
  readOnly: boolean;
}) => {
  "use no memo";
  const fromLocationId = useWatch({ control, name: "from_location_id" }) ?? "";
  const toLocationId = useWatch({ control, name: "to_location_id" }) ?? "";
  const workflowId = useWatch({ control, name: "workflow_id" }) ?? "";
  const productName =
    useWatch({ control, name: `items.${index}.product_name` }) ?? "";
  const productLocalName =
    useWatch({ control, name: `items.${index}.product_local_name` }) ?? "";
  const productError =
    form.formState.errors.items?.[index]?.product_id?.message;

  if (readOnly) {
    return (
      <NameWithSubtext
        primary={productName}
        secondary={distinctLocalName(productName, productLocalName)}
      />
    );
  }
  return (
    <Controller
      control={control}
      name={`items.${index}.product_id`}
      render={({ field }) => (
        // ช่องเดียวกับฟอร์มใบเบิก — ของที่มีทั้งสองคลังและอยู่ในชุดของเวิร์กโฟลว์ แม่แบบจึงเก็บได้
        // เฉพาะของที่ใบเบิกจริงรับ
        <LookupLocationPairProduct
          fromLocationId={fromLocationId}
          toLocationId={toLocationId}
          workflowId={workflowId}
          value={field.value ?? ""}
          onValueChange={(value, product) =>
            setProductToItem(form, index, value, product)
          }
          defaultLabel={productName || undefined}
          disabled={disabled}
          className="w-full text-xs"
          error={productError}
          nextFocusRef={fieldFocusRef(`items.${index}.requested_qty`)}
        />
      )}
    />
  );
};

/**
 * จำนวน + หน่วยนับคลัง (อ่านอย่างเดียว) ในกล่องเดียว — ทรงเดียวกับ `QtyUnitCell` ของใบเบิก
 * ไม่ส่ง decimals: ใบเบิกไม่มี unit_id รายบรรทัด ช่องจำนวนของใบเบิกจึงใช้ทศนิยมตั้งต้น
 * แม่แบบใช้ค่าเดียวกัน จำนวนที่พิมพ์ได้ที่นี่ = ที่ฟอร์มใบเบิกรับได้พอดี
 */
const QtyUnitCell = ({
  control,
  form,
  index,
  disabled,
  readOnly,
}: {
  control: Control<SrtFormValues>;
  form: UseFormReturn<SrtFormValues>;
  index: number;
  disabled: boolean;
  readOnly: boolean;
}) => {
  "use no memo";
  const tfl = useTranslations("field");
  const qty = useWatch({ control, name: `items.${index}.requested_qty` });
  const unitName =
    useWatch({ control, name: `items.${index}.inventory_unit_name` }) ?? "";
  const qtyError = form.formState.errors.items?.[index]?.requested_qty?.message;
  const formatQty = useQuantityFormatter();

  if (readOnly) {
    return (
      <InputSuffixPlain
        // 0 เป็นค่าที่ตั้งใจใส่ได้ — โชว์ 0 ไม่ใช่ขีด
        value={
          qty == null ? (
            <span className="text-muted-foreground">—</span>
          ) : (
            formatQty(Number(qty))
          )
        }
        suffix={unitName}
        suffixClassName="ml-1 inline-block w-[4ch] text-right"
      />
    );
  }

  return (
    <InputSuffixField className="w-full" error={!!qtyError} disabled={disabled}>
      <InputSuffixQty
        placeholder={tfl("qty")}
        {...form.register(`items.${index}.requested_qty`)}
        // ลบเลขจนช่องว่าง = NaN → ตั้งเป็น 0 ที่นี่ ไม่ปล่อย NaN ไหลเข้าฟอร์ม (ท่าเดียวกับ PRT/SR)
        onChange={(e) => {
          const n = e.currentTarget.valueAsNumber;
          form.setValue(
            `items.${index}.requested_qty`,
            Number.isNaN(n) ? 0 : n,
            { shouldDirty: true, shouldValidate: true },
          );
        }}
      />
      {unitName && (
        <InputSuffixAddon>
          <span className="text-muted-foreground px-2 text-xs">{unitName}</span>
        </InputSuffixAddon>
      )}
    </InputSuffixField>
  );
};

const DescriptionCell = ({
  control,
  form,
  index,
  disabled,
  readOnly,
}: {
  control: Control<SrtFormValues>;
  form: UseFormReturn<SrtFormValues>;
  index: number;
  disabled: boolean;
  readOnly: boolean;
}) => {
  "use no memo";
  const tfl = useTranslations("field");
  const description =
    useWatch({ control, name: `items.${index}.description` }) ?? "";
  if (readOnly) {
    return description ? (
      <span className="block truncate" title={description}>
        {description}
      </span>
    ) : (
      <span className="text-muted-foreground/60">—</span>
    );
  }
  return (
    <Input
      placeholder={tfl("optional")}
      aria-label={tfl("description")}
      maxLength={256}
      disabled={disabled}
      className="h-8 text-xs"
      {...form.register(`items.${index}.description`)}
    />
  );
};

export type SrtItemField = FieldArrayWithId<SrtFormValues, "items", "id">;

interface UseSrtItemTableOptions {
  form: UseFormReturn<SrtFormValues>;
  itemFields: SrtItemField[];
  disabled: boolean;
  readOnly?: boolean;
  onDelete: (index: number) => void;
  /** ความกว้างกล่องของตาราง (`useElementWidth`) — `undefined` = ยังไม่วัด ใช้ชุดแบ่งสัดส่วน */
  containerWidth?: number;
}

/**
 * กล่องกว้างถึงจุดนี้ = คอลัมน์ข้อมูลกว้างคงที่ แล้วคอลัมน์สุดท้ายรับที่เหลือ (กฎ 2 —
 * ช่องไม่ยืดตามจอ) · ผลรวมชุดกว้าง: โหมดแก้ 50+420+170+300 = 940 (+ ปุ่มลบ 40 = 980) ·
 * โหมดดู สินค้า 480 = 1000 — จุดสลับต้องสูงกว่าผลรวม ไม่งั้นคอลัมน์ grow ยุบเหลือขั้นต่ำ
 */
export const SRT_ITEM_WIDE_BOX = 1010;

export function useSrtItemTable({
  form,
  itemFields,
  disabled,
  readOnly = false,
  onDelete,
  containerWidth,
}: UseSrtItemTableOptions) {
  "use no memo";
  const tfl = useTranslations("field");
  const wide = (containerWidth ?? 0) >= SRT_ITEM_WIDE_BOX;
  const allColumns = useMemo<ColumnDef<SrtItemField>[]>(() => {
    const indexColumn: ColumnDef<SrtItemField> = {
      id: "index",
      header: "#",
      cell: ({ row }) => row.index + 1,
      enableSorting: false,
      size: 50,
      meta: {
        headerClassName: "text-center",
        cellClassName: "text-center text-muted-foreground",
      },
    };

    const dataColumns: ColumnDef<SrtItemField>[] = [
      {
        accessorKey: "product_id",
        header: ({ column }) => (
          <DataGridColumnHeader column={column} title={tfl("product")} />
        ),
        // เรียงตามชื่อสินค้าสดในฟอร์ม — `itemFields` เป็น snapshot ตอน mount
        sortingFn: (a, b) =>
          (form.getValues(`items.${a.index}.product_name`) ?? "").localeCompare(
            form.getValues(`items.${b.index}.product_name`) ?? "",
          ),
        cell: ({ row }) => (
          <ProductCell
            control={form.control}
            form={form}
            index={row.index}
            disabled={disabled}
            readOnly={readOnly}
          />
        ),
        size: wide ? (readOnly ? 480 : 420) : 300,
      },
      {
        id: "requested_qty",
        header: tfl("requested"),
        enableSorting: false,
        cell: ({ row }) => (
          <QtyUnitCell
            control={form.control}
            form={form}
            index={row.index}
            disabled={disabled}
            readOnly={readOnly}
          />
        ),
        size: wide ? 170 : 150,
        meta: {
          headerClassName: "text-right",
          cellClassName: "text-right",
        },
      },
      {
        id: "description",
        header: tfl("description"),
        enableSorting: false,
        cell: ({ row }) => (
          <DescriptionCell
            control={form.control}
            form={form}
            index={row.index}
            disabled={disabled}
            readOnly={readOnly}
          />
        ),
        size: wide ? 300 : 200,
        // โหมดดูไม่มีคอลัมน์ปุ่ม — คอลัมน์ข้อมูลสุดท้ายรับที่เหลือ
        meta: { grow: wide && readOnly },
      },
    ];

    const actionColumn: ColumnDef<SrtItemField> = {
      id: "action",
      header: () => "",
      cell: ({ row }: { row: { index: number } }) => (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          aria-label="Remove"
          disabled={disabled}
          onClick={() => onDelete(row.index)}
        >
          <Trash2 />
        </Button>
      ),
      enableSorting: false,
      size: 40,
      meta: {
        // โหมดแก้: ปุ่มลบรับที่เหลือ ช่องกรอกจึงไม่ยืดตามจอ และปุ่มชิดขวาของกรอบ
        grow: wide,
        headerClassName: "text-right",
        cellClassName: "text-right",
      },
    };

    return [indexColumn, ...dataColumns, ...(readOnly ? [] : [actionColumn])];
  }, [tfl, readOnly, form, disabled, onDelete, wide]);

  const [sorting, setSorting] = useState<SortingState>([]);

  const table = useReactTable({
    data: itemFields,
    columns: allColumns,
    // เรียงที่ table ไม่ใช่ที่ `data` — ทุก cell ผูก `items.${row.index}` ไว้กับฟอร์ม
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return { table };
}
