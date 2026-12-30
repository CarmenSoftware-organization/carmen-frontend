import {
  useFormState,
  type Control,
  type FieldErrors,
  type FieldValues,
} from "react-hook-form";

/**
 * errors ของฟอร์มที่ทำให้คอมโพเนนต์วาดใหม่เมื่อ error เปลี่ยน
 *
 * ใช้แทน `form.formState.errors` — `form` เป็น reference เดิมตลอด React Compiler จึงใช้ JSX เดิมซ้ำ
 * กด Save แล้วโฟกัสเด้งไปที่ช่อง แต่ไม่มีกรอบแดงหรือข้อความบอกว่าผิดอะไร
 *
 * คืนสำเนาใหม่ทุก render โดยตั้งใจ: RHF แก้ object `errors` ตัวเดิมตอน revalidate รายช่อง
 * ถ้าคืนตัวเดิม ผู้เรียกที่ผ่าน compiler จะเห็นว่าไม่เปลี่ยน แล้ว error ค้างหลังแก้ค่าแล้ว
 */
export function useFormErrors<TValues extends FieldValues>(
  control: Control<TValues>,
): FieldErrors<TValues> {
  "use no memo";
  const { errors } = useFormState({ control });
  return { ...errors };
}
