import { useContext, useState } from "react";
import { CalendarIcon, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { FilterInlineContext } from "@/components/ui/filter-inline-context";
import { useProfile } from "@/hooks/use-profile";
import { formatDate } from "@/lib/date-utils";
import { cn } from "@/lib/utils";

export interface DateRange {
  from: string;
  to: string;
}

interface DateRangePickerProps {
  readonly value?: DateRange;
  readonly onValueChange?: (value: DateRange) => void;
  readonly disabled?: boolean;
  readonly placeholder?: string;
  readonly className?: string;
  readonly numberOfMonths?: number;
  readonly size?: "xs" | "sm" | "default";
}

export function DateRangePicker({
  value,
  onValueChange,
  disabled,
  placeholder = "Pick a date range",
  className,
  numberOfMonths = 2,
  size = "sm",
}: DateRangePickerProps) {
  const { dateFormat } = useProfile();
  const [open, setOpen] = useState(false);
  // วันแรกที่คลิกในรอบที่ popover เปิดอยู่ — ยังไม่ส่งค่าออกจนกว่าจะคลิกวันที่สอง
  // react-day-picker v9 คืน { from: d, to: d } ตั้งแต่คลิกแรก ถ้าส่งต่อทันที popover
  // จะปิดก่อนได้เลือกวันสิ้นสุด (เลือกได้แค่วันเดียว ต้องเปิดใหม่ถึงจะขยายช่วงได้)
  const [draftFrom, setDraftFrom] = useState<Date>();
  const inline = useContext(FilterInlineContext);

  const selected =
    value?.from || value?.to
      ? {
          from: value.from ? new Date(value.from) : undefined,
          to: value.to ? new Date(value.to) : undefined,
        }
      : undefined;

  const changeOpen = (next: boolean) => {
    setOpen(next);
    setDraftFrom(undefined);
  };

  // คลิกแรก = วันเริ่ม คลิกที่สอง = วันสิ้นสุด (คลิกวันก่อนวันเริ่มก็สลับให้)
  // คลิกวันเดิมซ้ำ = ช่วงวันเดียว แล้วจึงส่งค่าและปิด
  const pickDay = (day: Date) => {
    if (!draftFrom) {
      setDraftFrom(day);
      return;
    }
    const [from, to] = day < draftFrom ? [day, draftFrom] : [draftFrom, day];
    onValueChange?.({ from: from.toISOString(), to: to.toISOString() });
    changeOpen(false);
  };

  let displayValue: string | null = null;
  if (value?.from && value.to) {
    displayValue = `${formatDate(value.from, dateFormat)} - ${formatDate(value.to, dateFormat)}`;
  } else if (value?.from) {
    displayValue = formatDate(value.from, dateFormat);
  }

  // ใน submenu ของ ListFilterMenu — โชว์ปฏิทินตรง ๆ ไม่ต้องมีปุ่ม trigger ซ้อน
  // (ล้างค่าใช้ chip X / Clear ของเมนูแทนปุ่ม X บน trigger) ไม่มีจังหวะ "ปิด"
  // จึงส่งค่าทุกคลิก: คลิกแรกกรองวันเดียว คลิกต่อไปขยายช่วง
  if (inline) {
    return (
      <Calendar
        mode="range"
        selected={selected}
        onSelect={(range) => {
          if (!range) return;
          onValueChange?.({
            from: range.from?.toISOString() ?? "",
            to: range.to?.toISOString() ?? "",
          });
        }}
        defaultMonth={selected?.from}
        numberOfMonths={numberOfMonths}
      />
    );
  }

  return (
    <Popover open={open} onOpenChange={changeOpen} modal>
      <div className="relative">
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            size={size}
            className={cn(
              "justify-start font-normal",
              displayValue && !disabled && "pr-7",
              !displayValue && "text-muted-foreground",
              className,
            )}
          >
            <CalendarIcon className="mr-2 h-4 w-4" />
            {displayValue ?? <span>{placeholder}</span>}
          </Button>
        </PopoverTrigger>
        {displayValue && !disabled && (
          <button
            type="button"
            className="absolute top-1/2 right-2 -translate-y-1/2 opacity-50 hover:opacity-100"
            onClick={() => onValueChange?.({ from: "", to: "" })}
            aria-label="Clear"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>
      <PopoverContent
        className="w-auto p-0"
        align="start"
        onPointerDownOutside={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <Calendar
          mode="range"
          selected={draftFrom ? { from: draftFrom, to: undefined } : selected}
          onSelect={(_range, day) => pickDay(day)}
          defaultMonth={selected?.from}
          numberOfMonths={numberOfMonths}
        />
      </PopoverContent>
    </Popover>
  );
}
