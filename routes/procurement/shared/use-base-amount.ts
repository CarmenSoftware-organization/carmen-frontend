import { useCallback } from "react";
import { useIsBaseCurrency } from "@/hooks/use-is-base-currency";
import { useProfile } from "@/hooks/use-profile";
import { formatCurrency, round2 } from "@/lib/currency-utils";

export interface BaseAmountSource {
  /** ยอดในสกุลของเอกสาร */
  readonly amount: unknown;
  /** อัตราแลกเปลี่ยนของเอกสารหรือของแถว */
  readonly rate: unknown;
  readonly currencyId?: string | null;
}

/**
 * คืนฟังก์ชันตรวจว่าเป็นสกุลต่างประเทศ (รู้ทั้งสกุลที่ใช้และสกุลหลักของ BU แล้วไม่ตรงกัน)
 *
 * ดูจาก `defaultCurrencyId` ไม่ใช่ `defaultCurrencyCode` — ตัวหลังคืน "THB" เป็นค่าสำรอง
 * เมื่อ BU ไม่ได้ตั้งสกุลหลัก
 */
export function useIsForeignCurrency() {
  const { defaultCurrencyId } = useProfile();
  const isBaseCurrency = useIsBaseCurrency();
  return useCallback(
    (currencyId: string | null | undefined) =>
      !!defaultCurrencyId && !!currencyId && !isBaseCurrency(currencyId),
    [defaultCurrencyId, isBaseCurrency],
  );
}

/**
 * คืนฟังก์ชันแปลงยอดเป็นข้อความสกุลหลักของ BU เช่น "= 3,477.50 THB"
 *
 * คืน `null` เมื่อไม่ต้องแสดง: เป็นสกุลหลัก · ไม่รู้สกุลเงิน · ยอดหรือเรตไม่มากกว่า 0
 */
export function useBaseAmount() {
  const { defaultCurrencyCode } = useProfile();
  const isForeignCurrency = useIsForeignCurrency();
  return useCallback(
    ({ amount, rate, currencyId }: BaseAmountSource): string | null => {
      if (!isForeignCurrency(currencyId)) return null;
      const value = Number(amount);
      const exchangeRate = Number(rate);
      if (!(value > 0) || !(exchangeRate > 0)) return null;
      return `= ${formatCurrency(round2(value * exchangeRate))} ${defaultCurrencyCode}`;
    },
    [defaultCurrencyCode, isForeignCurrency],
  );
}
