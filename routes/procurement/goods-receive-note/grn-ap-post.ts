/**
 * ผล post AP อัตโนมัติที่ backend แนบมากับคำตอบของ save / commit / approve / แก้ไข GRN (`data.ap_post`)
 *
 * GRN สำเร็จเสมอแม้ AP จะล้ม (AP รันแยก transaction หลังทำรายการ) — `failed` จึงมาพร้อม HTTP 200
 * และ `message` ที่ gateway แปลตามภาษาของผู้ใช้แล้ว · backend รุ่นก่อนไม่ส่ง `ap_post` มา
 */
export type GrnApPostOutcome =
  | { status: "skipped" }
  | { status: "done"; action: GrnPostToApAction }
  | {
      status: "failed";
      app_code: string;
      params: Record<string, string | number> | null;
      message: string;
    };

/** สิ่งที่ post-to-AP ทำในรอบนั้น (ค่าเดียวกับ `action` ของ POST .../post-to-ap) */
export type GrnPostToApAction = "created" | "reissued" | "voided" | "unchanged";

/**
 * เหตุผลที่ post AP อัตโนมัติล้ม อ่านจากคำตอบของ mutation (envelope `{ data: { ap_post } }`)
 * @returns ข้อความเหตุผล หรือ null เมื่อไม่ได้ล้ม / ไม่มี `ap_post`
 */
export function apPostFailureReason(response: unknown): string | null {
  const outcome = (
    response as { data?: { ap_post?: Partial<GrnApPostOutcome> } } | null
  )?.data?.ap_post;
  if (outcome?.status !== "failed") return null;
  const message = (outcome as { message?: unknown }).message;
  return typeof message === "string" && message.trim() ? message : "";
}

/**
 * `action` ของคำตอบ POST .../post-to-ap (envelope `{ data: { action } }`)
 * @returns action หรือ null เมื่ออ่านไม่ได้
 */
export function postToApAction(response: unknown): GrnPostToApAction | null {
  const action = (response as { data?: { action?: unknown } } | null)?.data
    ?.action;
  return action === "created" ||
    action === "reissued" ||
    action === "voided" ||
    action === "unchanged"
    ? action
    : null;
}
