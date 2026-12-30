import type { Query } from "@tanstack/react-query";

/**
 * `placeholderData` ของหน้ารายการแบบแบ่งหน้า — คงแถวเดิมไว้ระหว่างโหลดหน้า/ตัวกรองใหม่
 *
 * ถ้ากลับเป็น skeleton แถบแบ่งหน้าจะถูกถอด แล้วโฟกัสของปุ่มที่เพิ่งกดหลุดไปต้นหน้า
 * · สลับ BU ไม่คง (ห้ามเห็นเอกสารของ BU เดิม) — query key ต้องเป็น `[ชื่อ, buCode, …]`
 * · ห้ามใช้กับ infinite scroll: `useGridPagination` ใช้ isLoading กันโหลดหน้าซ้อน
 */
export const keepSameBu =
  <T>(buCode: string | undefined) =>
  (
    previous: T | undefined,
    previousQuery: Query<T> | undefined,
  ): T | undefined =>
    previousQuery?.queryKey[1] === buCode ? previous : undefined;
