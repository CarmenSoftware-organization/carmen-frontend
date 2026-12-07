import { describe, expect, it } from "vitest";
import { apPostFailureReason, postToApAction } from "./grn-ap-post";

describe("apPostFailureReason — ผล post AP อัตโนมัติที่แนบมากับ save / commit / แก้ไข", () => {
  it("คืนข้อความเมื่อ post AP ล้ม (ใบรับสินค้ายังสำเร็จ)", () => {
    expect(
      apPostFailureReason({
        data: {
          id: "grn-1",
          ap_post: {
            status: "failed",
            app_code: "GL_PERIOD_NOT_OPEN",
            params: null,
            message: "งวดบัญชียังไม่เปิด",
          },
        },
      }),
    ).toBe("งวดบัญชียังไม่เปิด");
  });

  it("คืนสตริงว่างเมื่อล้มแต่ไม่มีข้อความ — ผู้เรียกใช้ข้อความกลางแทน", () => {
    expect(
      apPostFailureReason({ data: { ap_post: { status: "failed" } } }),
    ).toBe("");
  });

  it("คืน null เมื่อสำเร็จ ถูกข้าม หรือ backend รุ่นก่อนไม่ส่ง ap_post", () => {
    expect(
      apPostFailureReason({
        data: { ap_post: { status: "done", action: "created" } },
      }),
    ).toBeNull();
    expect(
      apPostFailureReason({ data: { ap_post: { status: "skipped" } } }),
    ).toBeNull();
    expect(apPostFailureReason({ data: { id: "grn-1" } })).toBeNull();
    expect(apPostFailureReason(undefined)).toBeNull();
    expect(apPostFailureReason(null)).toBeNull();
  });
});

describe("postToApAction — action ของ POST .../post-to-ap", () => {
  it.each(["created", "reissued", "voided", "unchanged"] as const)(
    "อ่าน %s",
    (action) => {
      expect(postToApAction({ data: { action } })).toBe(action);
    },
  );

  it("ค่าที่ไม่รู้จักหรือไม่มี envelope → null", () => {
    expect(postToApAction({ data: { action: "boom" } })).toBeNull();
    expect(postToApAction(undefined)).toBeNull();
  });
});
