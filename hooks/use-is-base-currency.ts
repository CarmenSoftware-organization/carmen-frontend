import { useCallback } from "react";
import { useProfile } from "@/hooks/use-profile";

/**
 * คืนฟังก์ชันตรวจว่า currency_id ที่ให้มาเป็นสกุลเงินหลักของ BU ปัจจุบันหรือไม่
 * (ใช้ล็อกช่องอัตราแลกเปลี่ยนเป็น 1 ในฟอร์มเอกสาร)
 *
 * คืน `false` เมื่อยังไม่รู้สกุลเงินหลัก (profile ยังโหลดไม่เสร็จ หรือ BU ไม่ได้ตั้งค่า)
 * หรือ currencyId ว่าง — ช่องจึงยังแก้ได้ตามเดิม และ backend เป็นด่านกันอีกชั้น
 * reference ของฟังก์ชันนิ่ง เปลี่ยนเฉพาะเมื่อสกุลเงินหลักเปลี่ยน
 */
export function useIsBaseCurrency(): (
  currencyId: string | null | undefined,
) => boolean {
  const { defaultCurrencyId } = useProfile();

  return useCallback(
    (currencyId: string | null | undefined) =>
      !!defaultCurrencyId && !!currencyId && currencyId === defaultCurrencyId,
    [defaultCurrencyId],
  );
}
