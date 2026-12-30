import { describe, expect, it } from "vitest";
import { PERMISSIONS, type Permission } from "@/constant/permissions";
import { jvPermissionLayoutOf } from "@/hooks/use-jv-permission-layout";
import type { JournalVoucherCapabilities } from "@/types/journal-voucher";
import { jvAccessFor, restrictJvCapabilities } from "./jv-access";

const gl = PERMISSIONS.accounting.gl;
const canWith =
  (...granted: Permission[]) =>
  (permission: Permission) =>
    granted.includes(permission);

const ALL_ON: JournalVoucherCapabilities = {
  can_edit_accounting_fields: true,
  can_submit: true,
  can_approve: true,
  can_reject: true,
  can_send_back: true,
  can_delete: true,
  can_void_draft: true,
  can_void: true,
  can_reverse: true,
  can_open_source: true,
};

describe("jvPermissionLayoutOf", () => {
  it("มี workflow ของ gl_jv ที่ active ตัวเดียวก็เป็นแบบ workflow", () => {
    expect(jvPermissionLayoutOf([{ id: "wf-1" }])).toBe("workflow");
  });

  it("ไม่มี workflow = แบบ CRUD", () => {
    expect(jvPermissionLayoutOf([])).toBe("crud");
  });

  it("ยังไม่มีข้อมูล = ยังไม่รู้แบบ ไม่เดาเป็นแบบใดแบบหนึ่ง", () => {
    expect(jvPermissionLayoutOf(undefined)).toBeUndefined();
  });
});

describe("jvAccessFor", () => {
  it("แบบ CRUD: การร่างตามสิทธิ์ create / update / delete และ submit ต้องมี post", () => {
    expect(jvAccessFor("crud", canWith(gl.view))).toEqual({
      canCreate: false,
      canUpdate: false,
      canDelete: false,
      canSubmit: false,
      canVoid: false,
      canReverse: false,
    });
    expect(
      jvAccessFor("crud", canWith(gl.create, gl.update, gl.delete, gl.post)),
    ).toMatchObject({
      canCreate: true,
      canUpdate: true,
      canDelete: true,
      canSubmit: true,
    });
  });

  it("แบบ CRUD: สร้างและแก้ได้แต่ไม่มี post = บันทึกร่างได้ ส่งไม่ได้", () => {
    const access = jvAccessFor("crud", canWith(gl.create, gl.update));
    expect(access.canCreate).toBe(true);
    expect(access.canUpdate).toBe(true);
    expect(access.canSubmit).toBe(false);
  });

  it("แบบ workflow: ไม่ตัดการร่าง — workflow เป็นผู้ตัดสิน ไม่อ่าน create / update / delete", () => {
    expect(jvAccessFor("workflow", canWith(gl.view))).toMatchObject({
      canCreate: true,
      canUpdate: true,
      canDelete: true,
      canSubmit: true,
    });
  });

  it("ยังไม่รู้แบบ: ไม่ตัดการร่าง (backend เป็นด่านจริง) ปุ่มจึงไม่กะพริบหายตอนโหลด", () => {
    expect(jvAccessFor(undefined, canWith())).toMatchObject({
      canCreate: true,
      canUpdate: true,
      canDelete: true,
      canSubmit: true,
    });
  });

  it("void / reverse เป็นสิทธิ์ของ ledger — เช็กเหมือนกันทุกแบบ", () => {
    for (const layout of ["workflow", "crud", undefined] as const) {
      expect(jvAccessFor(layout, canWith(gl.void))).toMatchObject({
        canVoid: true,
        canReverse: false,
      });
    }
  });
});

describe("restrictJvCapabilities", () => {
  it("ตัดเฉพาะปุ่มที่ผู้ใช้ไม่มีสิทธิ์ ปุ่มของผู้อนุมัติมาจาก backend จึงไม่แตะ", () => {
    const restricted = restrictJvCapabilities(
      ALL_ON,
      jvAccessFor("crud", canWith(gl.view)),
    );
    expect(restricted).toEqual({
      ...ALL_ON,
      can_edit_accounting_fields: false,
      can_submit: false,
      can_delete: false,
      can_void_draft: false,
      can_void: false,
      can_reverse: false,
    });
  });

  it("มีสิทธิ์ก็ไม่เปิดปุ่มที่สถานะของใบไม่ยอม", () => {
    const allOff = Object.fromEntries(
      Object.keys(ALL_ON).map((key) => [key, false]),
    ) as unknown as JournalVoucherCapabilities;
    const restricted = restrictJvCapabilities(
      allOff,
      jvAccessFor(
        "crud",
        canWith(gl.create, gl.update, gl.delete, gl.post, gl.void, gl.reverse),
      ),
    );
    expect(restricted).toEqual(allOff);
  });

  it("แบบ workflow ที่มี void / reverse: คงทุกปุ่มตามสถานะของใบ", () => {
    expect(
      restrictJvCapabilities(
        ALL_ON,
        jvAccessFor("workflow", canWith(gl.void, gl.reverse)),
      ),
    ).toEqual(ALL_ON);
  });
});
