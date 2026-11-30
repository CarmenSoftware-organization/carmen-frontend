import { useState } from "react";
import { Input } from "@/components/ui/input";

/** ช่องยอดเงิน — แสดง 2 ตำแหน่งเมื่อไม่โฟกัส รับค่าติดลบได้ commit ตอน blur */
export function AmountCell({
  value,
  disabled,
  ariaLabel,
  onCommit,
}: {
  readonly value: number;
  readonly disabled: boolean;
  readonly ariaLabel: string;
  readonly onCommit: (v: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Input
      type="text"
      inputMode="decimal"
      size="xs"
      aria-label={ariaLabel}
      disabled={disabled}
      className="min-w-28 text-right tabular-nums"
      value={draft ?? value.toFixed(2)}
      onFocus={(e) => {
        setDraft(value === 0 ? "" : String(value));
        e.currentTarget.select();
      }}
      onChange={(e) => {
        const raw = e.target.value;
        if (/^-?\d*\.?\d*$/.test(raw)) setDraft(raw);
      }}
      onKeyDown={(e) => {
        // Enter ในช่องยอด = ยืนยันค่า ไม่ submit ฟอร์ม
        if (e.key === "Enter") {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
      onBlur={() => {
        const n = Number(draft);
        onCommit(draft == null || draft === "" || !Number.isFinite(n) ? 0 : n);
        setDraft(null);
      }}
    />
  );
}
