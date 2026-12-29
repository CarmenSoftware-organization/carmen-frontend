/**
 * โครงของหน้ารายละเอียดผู้ใช้ — ใช้ร่วมกันระหว่างฟอร์มกับโครงรอโหลด เนื้อหาจึงไม่กระโดด
 *
 * ตัดสินจากความกว้างของฟอร์มเอง (`@container/user`) ไม่ใช่ของจอ:
 * - ต่ำกว่า 1024px: เรียงลงมา ข้อมูล → บทบาท → คลัง
 * - 1024px ขึ้นไป: ซ้ายคงที่ 22rem ที่เหลือเป็นตารางคลัง (ต้องเหลือ ≥ 600px ให้ครบทุกคอลัมน์)
 * - 1536px ขึ้นไป: แบ่ง 2 : 3
 */
export const USER_LAYOUT = {
  container: "@container/user",
  grid: "@5xl/user:grid @5xl/user:grid-cols-[22rem_minmax(0,1fr)] @5xl/user:gap-x-5 @min-[96rem]/user:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]",
  aside: "flex min-w-0 flex-col",
  main: "mt-5 flex min-w-0 flex-col @5xl/user:mt-0",
} as const;
