import { createContext, useContext } from "react";

/**
 * จำนวนรับที่ AI เติมจากใบส่งของ (key = ocrRowKey) · ไม่อยู่ในค่าฟอร์ม เพื่อไม่ให้
 * lineInputKey / payload เพี้ยน · ป้ายโชว์เฉพาะตอนค่าในช่องยังตรงกับที่ AI เติม
 */
export const AiQtyContext = createContext<Record<string, number> | null>(null);

export function useAiQtyByRow() {
  return useContext(AiQtyContext);
}
