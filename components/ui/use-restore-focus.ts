import { useRef } from "react";

/**
 * คืนโฟกัสให้ปุ่มที่เปิด dialog ตอนปิด — ใช้ร่วมกันโดย `DialogContent` และ `AlertDialogContent`
 *
 * dialog เกือบทั้งแอปเปิดจาก state ไม่มี Trigger ให้ Radix คืน โฟกัสจึงตกไปที่ body
 * แล้วผู้ใช้คีย์บอร์ดต้องไล่ Tab ใหม่จากต้นหน้า
 *
 * - ปุ่มที่เปิดหายไปแล้ว ถูก disable หรือโฟกัสหลุดไปที่ body ก่อนเปิด → ใช้ปุ่มที่หน้าประกาศไว้ด้วย
 *   `data-focus-fallback` (มีหลายตัว = เอาตัวสุดท้าย ซึ่งอยู่ลึก/เจาะจงกว่าหัวหน้า list)
 * - เปิดจากรายการในเมนู → รายการหายไปพร้อมเมนู จึงจำปุ่มที่เปิดเมนูไว้ (Radix ผูกไว้ที่
 *   `aria-labelledby`)
 */
export function useRestoreFocus() {
  const restoreRef = useRef<HTMLElement | null>(null);
  const menuTriggerIdRef = useRef<string | null>(null);

  /** เรียกตอนเปิด ก่อนโฟกัสย้ายเข้า dialog */
  const capture = () => {
    restoreRef.current = document.activeElement as HTMLElement | null;
    menuTriggerIdRef.current =
      restoreRef.current
        ?.closest('[role="menu"]')
        ?.getAttribute("aria-labelledby") ?? null;
  };

  /** เรียกใน `onCloseAutoFocus` หลัง handler ของผู้เรียก */
  const restore = (event: Event) => {
    const previous = restoreRef.current;
    restoreRef.current = null;
    const menuTrigger = menuTriggerIdRef.current
      ? document.getElementById(menuTriggerIdRef.current)
      : null;
    menuTriggerIdRef.current = null;
    if (event.defaultPrevented || !previous) return;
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

  return { capture, restore };
}
