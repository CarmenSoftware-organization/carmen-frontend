import { describe, it, expect } from "vitest";
import { moduleList, type ModuleDto } from "./module-list";

/**
 * เทสต์กันการกลับมาของบั๊ก "เมนูคุมด้วย permission ระดับ module"
 *
 * role จริงได้ permission ระดับ resource (`inventory_management.stock_in.create`,
 * `operation_plan.recipe.view` …) ส่วน endpoint ของแต่ละหน้าที่ backend บังคับก็เป็นระดับ
 * resource (`permission.route-map.ts`: `app:inventory-adjustments` →
 * `inventory_management.inventory_adjustment`) — แต่ 11 leaf เคยถูกคุมด้วยคีย์ระดับ module
 * (`product_management.view` / `vendor_management.view` / `operation_plan.view` /
 * `inventory_management.view`) ซึ่งมีอยู่ใน tb_permission แต่ไม่มี API ไหนตรวจ ผลคือต้องถือ
 * **ทั้งสองคีย์** ถึงจะใช้หน้าได้: role ที่ได้แค่คีย์ระดับ resource (บัญชี fc ของ CARMEN-AVG
 * ที่มี stock_in/out + inventory_adjustment ครบ) เปิด Inventory Adjustment แล้วเจอ
 * Permission Denied (เจอจาก e2e เมื่อ 2026-10-02)
 *
 * admin ข้ามด่าน permission ทั้งหมด (`RouteGuard` เช็ค `isAdmin` ก่อน) บั๊กนี้จึงมองไม่เห็นเลย
 * ถ้าทดสอบด้วย admin
 */

function leaves(mods: ModuleDto[] = moduleList): ModuleDto[] {
  return mods.flatMap((m) =>
    m.subModules && m.subModules.length > 0 ? leaves(m.subModules) : [m],
  );
}

describe("moduleList → permission ของ leaf", () => {
  it("ทุก leaf ที่ระบุ permission ต้องเป็นคีย์ระดับ resource (`namespace.resource.action`)", () => {
    const moduleLevel = leaves()
      .filter((leaf) => leaf.permission !== undefined)
      .map((leaf) => ({
        path: leaf.path,
        permission: leaf.permission as string,
      }))
      .filter((x) => x.permission.split(".").length < 3);

    expect(moduleLevel).toEqual([]);
  });

  /**
   * Stock Replenishment กับ Wastage Reporting มี resource ของตัวเองใน tb_permission
   * (`store_operations.stock_replenishment` / `store_operations.wastage_reporting`) และ role
   * เริ่มต้น (Requestor) ถือ view ของสองตัวนี้ แต่ไม่ถือ view ของ Stock In / Stock Out —
   * เมนูเคยอ่านคีย์ของ Stock In / Stock Out แทน ผลคือคนที่ถูกติ๊กสิทธิ์สองหน้านี้ไม่เห็นเมนู
   * ส่วนคนที่ถือ Stock In / Stock Out เห็นเมนูทั้งที่ไม่ได้ถูกติ๊ก
   */
  it("Stock Replenishment / Wastage Reporting อ่านสิทธิ์ของหน้าตัวเอง", () => {
    const byPath = new Map(
      leaves().map((leaf) => [leaf.path, leaf.permission]),
    );

    expect(byPath.get("/store-operation/stock-replenishment")).toBe(
      "store_operations.stock_replenishment.view",
    );
    expect(byPath.get("/store-operation/wastage-reporting")).toBe(
      "store_operations.wastage_reporting.view",
    );
  });

  /**
   * leaf ที่ไม่ระบุ permission = `RouteGuard` ปล่อยทุกคนเข้าหน้า และของที่ derive prefix จากเมนู
   * (`usePermissionPrefix` → ปุ่มใน `ConfigListTemplate` / `FormToolbar` / `useDeleteGate`)
   * ไม่คุมอะไรเลย — หน้า master ฝั่งบัญชี 13 หน้าใต้ /config เคยหลุดแบบนี้: คนที่ไม่มีสิทธิ์
   * สักตัวเปิดผังบัญชี / บัญชีธนาคาร / JV prefix ได้ และเห็นปุ่มเพิ่ม-ลบครบ
   */
  it("ทุก leaf ใต้ /config ต้องระบุ permission", () => {
    const open = leaves()
      .filter((leaf) => leaf.path.startsWith("/config/"))
      .filter((leaf) => leaf.permission === undefined)
      .map((leaf) => leaf.path);

    expect(open).toEqual([]);
  });

  it("leaf ฝั่งบัญชีใต้ /config อ่านคีย์ view ของ resource ที่ API ของหน้านั้นตรวจ", () => {
    const byPath = new Map(
      leaves().map((leaf) => [leaf.path, leaf.permission]),
    );

    expect({
      coa: byPath.get("/config/chart-of-accounts"),
      grouping: byPath.get("/config/account-grouping"),
      mapping: byPath.get("/config/chart-of-account-mapping"),
      jvPrefix: byPath.get("/config/jv-prefix"),
      bank: byPath.get("/config/bank-account"),
      dimension: byPath.get("/config/dimension"),
      paymentType: byPath.get("/config/payment-type"),
      whtService: byPath.get("/config/wht-service-type"),
      whtForm: byPath.get("/config/wht-form"),
      assetCategory: byPath.get("/config/asset-category"),
      assetLocation: byPath.get("/config/asset-location"),
      assetDepartment: byPath.get("/config/asset-department"),
    }).toEqual({
      coa: "configuration.chart_of_accounts.view",
      grouping: "configuration.chart_of_accounts.view",
      mapping: "configuration.chart_of_account_mapping.view",
      jvPrefix: "accounting.config.gl.view",
      bank: "accounting.config.gl.view",
      dimension: "configuration.dimension.view",
      paymentType: "accounting.config.ap.view",
      whtService: "accounting.config.ap.view",
      whtForm: "accounting.config.ap.view",
      assetCategory: "accounting.config.asset.view",
      assetLocation: "accounting.config.asset.view",
      assetDepartment: "accounting.config.asset.view",
    });
  });

  /**
   * เมนูบัญชีที่ไม่ระบุ permission ได้มีแค่สองแบบ: เอกสารที่เดินตาม workflow (workflow ตัดสินว่าใคร
   * ทำอะไรได้ เหมือน PR / PO / SR) กับ dashboard ที่ยังเป็นข้อมูลตัวอย่าง — หน้าใหม่นอกสองแบบนี้
   * ที่ลืมใส่ permission ต้องทำให้เทสต์นี้แดง
   */
  it("เมนูบัญชีที่ไม่ผ่าน workflow ต้องระบุ permission", () => {
    const open = leaves()
      .filter((leaf) =>
        /^\/(general-ledger|accounts-payable|accounts-receivable|asset)(\/|$)/.test(
          leaf.path,
        ),
      )
      .filter((leaf) => leaf.permission === undefined)
      .map((leaf) => leaf.path);

    expect(open.sort()).toEqual(
      [
        // dashboard (ข้อมูลตัวอย่าง)
        "/general-ledger",
        "/accounts-payable",
        "/accounts-receivable",
        "/asset",
        // เอกสารที่เดินตาม workflow
        "/general-ledger/journal-voucher",
        "/accounts-payable/invoice",
        "/accounts-payable/deposit",
        "/accounts-payable/debit-note",
        "/accounts-payable/credit-note",
        "/accounts-payable/payment",
        "/accounts-payable/payment-approvals",
        "/accounts-receivable/invoice",
        "/accounts-receivable/receipt",
        "/asset/register",
        "/asset/disposal",
      ].sort(),
    );
  });

  it("AR Profile คุมด้วยสิทธิ์ลูกค้า แต่คนที่ดู AR ได้ยังเปิดดูได้", () => {
    const profile = leaves().find(
      (leaf) => leaf.path === "/accounts-receivable/profile",
    );

    expect(profile?.permission).toBe("configuration.customer.view");
    expect(profile?.alsoAllow).toEqual([
      { permission: "accounting.ar.view", licenseFeature: "accounting.ar" },
    ]);
  });
});
