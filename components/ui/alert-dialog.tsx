import * as React from "react";
import { AlertDialog as AlertDialogPrimitive } from "radix-ui";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

function AlertDialog({
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Root>) {
  return <AlertDialogPrimitive.Root data-slot="alert-dialog" {...props} />;
}

function AlertDialogTrigger({
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Trigger>) {
  return (
    <AlertDialogPrimitive.Trigger data-slot="alert-dialog-trigger" {...props} />
  );
}

function AlertDialogPortal({
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Portal>) {
  return (
    <AlertDialogPrimitive.Portal data-slot="alert-dialog-portal" {...props} />
  );
}

function AlertDialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Overlay>) {
  return (
    <AlertDialogPrimitive.Overlay
      data-slot="alert-dialog-overlay"
      className={cn(
        "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-black/50",
        className,
      )}
      {...props}
    />
  );
}

function AlertDialogContent({
  className,
  size = "default",
  onOpenAutoFocus,
  onCloseAutoFocus,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Content> & {
  size?: "default" | "sm";
}) {
  /**
   * Radix โฟกัสให้เฉพาะปุ่ม Cancel — dialog ที่มีปุ่มเดียวจึงเปิดโดยโฟกัสค้างอยู่หลังฉาก
   * screen reader ไม่อ่าน dialog และ Enter กดปุ่มเดิมซ้ำ → ไม่มี Cancel ให้โฟกัส Action แทน
   * แล้วคืนโฟกัสเองตอนปิด: dialog พวกนี้เปิดจาก state ไม่มี Trigger ให้ Radix คืน จึงตกไปที่ body
   * ตัวที่เปิดหายไปแล้ว (กด Cancel ของฟอร์ม → ยืนยันทิ้ง → หน้ากลับโหมดดู) → ใช้ปุ่มที่หน้า
   * ประกาศไว้ด้วย `data-focus-fallback` (มีหลายตัว = เอาตัวสุดท้าย ซึ่งอยู่ลึก/เจาะจงกว่าหัวหน้า list)
   * เปิดจากรายการในเมนู → รายการหายไปพร้อมเมนู จึงจำปุ่มที่เปิดเมนูไว้ (Radix ผูกไว้ที่ aria-labelledby)
   */
  const restoreRef = React.useRef<HTMLElement | null>(null);
  const menuTriggerIdRef = React.useRef<string | null>(null);
  const handleOpenAutoFocus = (event: Event) => {
    onOpenAutoFocus?.(event);
    restoreRef.current = document.activeElement as HTMLElement | null;
    menuTriggerIdRef.current =
      restoreRef.current
        ?.closest('[role="menu"]')
        ?.getAttribute("aria-labelledby") ?? null;
    if (event.defaultPrevented) return;
    const content = event.currentTarget as HTMLElement;
    if (content.querySelector('[data-slot="alert-dialog-cancel"]')) return;
    event.preventDefault();
    const action = content.querySelector<HTMLElement>(
      '[data-slot="alert-dialog-action"]',
    );
    (action ?? content).focus({ preventScroll: true });
  };

  const handleCloseAutoFocus = (event: Event) => {
    onCloseAutoFocus?.(event);
    const previous = restoreRef.current;
    restoreRef.current = null;
    const menuTrigger = menuTriggerIdRef.current
      ? document.getElementById(menuTriggerIdRef.current)
      : null;
    menuTriggerIdRef.current = null;
    if (event.defaultPrevented || !previous) return;
    // ปุ่มที่เปิดยังอยู่แต่ถูก disable (เช่นปิดงวดแล้วงวดถัดไปต้องรอโมดูลอื่น) รับโฟกัสไม่ได้
    // หรือโฟกัสหลุดไปที่ body ก่อนเปิด (dialog นี้เปิดต่อจากอีกใบที่ปุ่มถูก disable ระหว่างรอ)
    const origin = menuTrigger ?? previous;
    const next =
      origin !== document.body &&
      origin.isConnected &&
      !origin.matches(":disabled")
        ? origin
        : Array.from(
            document.querySelectorAll<HTMLElement>("[data-focus-fallback]"),
          ).at(-1);
    if (!next) return;
    event.preventDefault();
    next.focus({ preventScroll: true });
  };

  return (
    <AlertDialogPortal>
      <AlertDialogOverlay />
      <AlertDialogPrimitive.Content
        data-slot="alert-dialog-content"
        data-size={size}
        onOpenAutoFocus={handleOpenAutoFocus}
        onCloseAutoFocus={handleCloseAutoFocus}
        className={cn(
          "bg-background data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 group/alert-dialog-content fixed top-[50%] left-[50%] z-50 grid w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] grid-cols-[minmax(0,1fr)] gap-4 rounded-lg border p-6 shadow-lg duration-200 data-[size=sm]:max-w-xs data-[size=default]:sm:max-w-lg",
          className,
        )}
        {...props}
      />
    </AlertDialogPortal>
  );
}

function AlertDialogHeader({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-dialog-header"
      className={cn(
        "grid grid-rows-[auto_1fr] place-items-center gap-1.5 text-center has-data-[slot=alert-dialog-media]:grid-rows-[auto_auto_1fr] has-data-[slot=alert-dialog-media]:gap-x-6 sm:group-data-[size=default]/alert-dialog-content:place-items-start sm:group-data-[size=default]/alert-dialog-content:text-left sm:group-data-[size=default]/alert-dialog-content:has-data-[slot=alert-dialog-media]:grid-rows-[auto_1fr]",
        className,
      )}
      {...props}
    />
  );
}

function AlertDialogFooter({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-dialog-footer"
      className={cn(
        "flex flex-col-reverse gap-2 group-data-[size=sm]/alert-dialog-content:grid group-data-[size=sm]/alert-dialog-content:grid-cols-2 sm:flex-row sm:justify-end",
        className,
      )}
      {...props}
    />
  );
}

function AlertDialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Title>) {
  return (
    <AlertDialogPrimitive.Title
      data-slot="alert-dialog-title"
      className={cn(
        "text-sm font-semibold sm:group-data-[size=default]/alert-dialog-content:group-has-data-[slot=alert-dialog-media]/alert-dialog-content:col-start-2",
        className,
      )}
      {...props}
    />
  );
}

function AlertDialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Description>) {
  return (
    <AlertDialogPrimitive.Description
      data-slot="alert-dialog-description"
      className={cn("text-muted-foreground text-xs", className)}
      {...props}
    />
  );
}

function AlertDialogMedia({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-dialog-media"
      className={cn(
        // 36/18 ไม่ใช่ 64/32 — ให้เท่ากับกล่องไอคอนของ DeleteDialog กล่อง 64px
        // ในเนื้อหาสองบรรทัดกลายเป็นของที่ใหญ่ที่สุดบนจอ ทั้งที่สาระอยู่ที่ข้อความ
        // (DESIGN.md: error state = red icon only ไอคอนเป็นสัญญาณ ไม่ใช่ตัวเอก)
        "bg-muted mb-2 inline-flex size-9 items-center justify-center rounded-lg sm:group-data-[size=default]/alert-dialog-content:row-span-2 *:[svg:not([class*='size-'])]:size-4.5",
        className,
      )}
      {...props}
    />
  );
}

function AlertDialogAction({
  className,
  variant = "default",
  size = "default",
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Action> &
  Pick<React.ComponentProps<typeof Button>, "variant" | "size">) {
  return (
    <Button variant={variant} size={size} asChild>
      <AlertDialogPrimitive.Action
        data-slot="alert-dialog-action"
        className={cn(className)}
        {...props}
      />
    </Button>
  );
}

function AlertDialogCancel({
  className,
  variant = "outline",
  size = "default",
  ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Cancel> &
  Pick<React.ComponentProps<typeof Button>, "variant" | "size">) {
  return (
    <Button variant={variant} size={size} asChild>
      <AlertDialogPrimitive.Cancel
        data-slot="alert-dialog-cancel"
        className={cn(className)}
        {...props}
      />
    </Button>
  );
}

export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogOverlay,
  AlertDialogPortal,
  AlertDialogTitle,
  AlertDialogTrigger,
};
