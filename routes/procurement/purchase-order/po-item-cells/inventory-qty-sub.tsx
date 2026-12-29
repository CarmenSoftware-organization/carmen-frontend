import { useWatch, type Control } from "react-hook-form";
import { useTranslations } from "use-intl";
import { CellSub } from "@/components/ui/data-grid/cell-text";
import type { PoFormValues } from "../po-form-schema";
import { InventoryQtyLine } from "../../shared/inventory-qty-line";
import { useInventoryQty } from "../../shared/use-inventory-qty";

type QtyRole = "order" | "foc";

interface QtyCellProps {
  readonly control: Control<PoFormValues>;
  readonly index: number;
  readonly role: QtyRole;
}

/**
 * สินค้า + หน่วยของจำนวนในแถว ที่ใช้แปลงเป็น inventory unit
 *
 * ไม่อ่าน `order_unit_conversion_factor` ในฟอร์ม — backend ที่ยังไม่ส่งค่านี้มา
 * ทำให้ฟอร์มของใบเดิมเป็น 1 เสมอ
 */
function useInventorySource({ control, index, role }: QtyCellProps) {
  "use no memo";
  const base = `items.${index}` as const;
  const [productId, orderUnitId, focUnitId, baseUnitId, baseUnitName] =
    useWatch({
      control,
      name: [
        `${base}.product_id`,
        `${base}.order_unit_id`,
        `${base}.foc_unit_id`,
        `${base}.base_unit_id`,
        `${base}.base_unit_name`,
      ] as const,
    });
  return {
    productId,
    // ใบเดิมไม่มีหน่วยของแถมส่งมา — ใช้หน่วยสั่งซื้อเหมือนชื่อหน่วยที่ `FocQtyCell` แสดง
    unitId: role === "foc" ? focUnitId || orderUnitId : orderUnitId,
    fallbackUnit: { id: baseUnitId, name: baseUnitName },
  };
}

/** จำนวนตาม inventory unit ใต้จำนวนที่สั่ง / ของแถม */
export function InventoryQtySub(props: QtyCellProps) {
  "use no memo";
  const source = useInventorySource(props);
  const qty = useWatch({
    control: props.control,
    name: `items.${props.index}.${props.role}_qty`,
  });
  return <InventoryQtyLine {...source} qty={qty} />;
}

/**
 * จำนวนที่รับแล้ว (GRN) เป็น inventory unit — ยอดที่ PO เก็บเป็นหน่วยของช่องด้านบน
 *
 * โชว์แม้ยังไม่รับ (0) — บรรทัดที่โผล่บ้างหายบ้างทำให้แยกไม่ออกว่าแถวที่ไม่มีบรรทัดคือ
 * "ยังไม่รับ" หรือ "ใบนี้ไม่มีข้อมูลรับของ" · แถวที่ไม่มีของแถม `FocQtyCell` ไม่เรียกตัวนี้
 */
export function ReceivedQtySub({
  fallbackText,
  ...props
}: QtyCellProps & {
  /** ข้อความตามหน่วยเดิมของช่อง ใช้เมื่อแปลงเป็น inventory unit ไม่ได้ */
  readonly fallbackText: (received: number) => string;
}) {
  "use no memo";
  const tfl = useTranslations("field");
  const inventory = useInventoryQty(useInventorySource(props));
  const received = Number(
    useWatch({
      control: props.control,
      name: `items.${props.index}.${props.role === "foc" ? "foc_received_qty" : "received_qty"}`,
    }) ?? 0,
  );
  return (
    <CellSub className="text-right tabular-nums">
      {tfl("grn")}{" "}
      {inventory ? inventory.format(received) : fallbackText(received)}
    </CellSub>
  );
}
