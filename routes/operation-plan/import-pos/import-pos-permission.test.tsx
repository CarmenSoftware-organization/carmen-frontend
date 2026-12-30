import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import en from "@/messages/en.json";
import { TooltipProvider } from "@/components/ui/tooltip";
import { renderForm } from "@/lib/test-utils/form-characterization";
import type { PosImportListItem } from "@/types/pos-sale";

/**
 * ปุ่มอัปโหลดและปุ่มยกเลิกการนำเข้าของหน้า Import POS ต้องตามสิทธิ์ `stock_out.create`
 *
 * เดิมสองปุ่มนี้ดูแค่สัญญา BU (`canWrite`): สมาชิก BU ที่ไม่มีสิทธิ์ stock_out เลยก็เห็นปุ่ม
 * และ backend ไม่ได้ตรวจสิทธิ์ของเส้น POST imports/* (ยืนยันบน dev 2026-12-23) —
 * ตอนนี้ทั้งหน้าจอและ backend ใช้สิทธิ์เดียวกับการผูก Outlet/เมนู และการ post
 */

const CREATE = "inventory_management.stock_out.create";

const granted = new Set<string>();
vi.mock("@/hooks/use-can", () => ({
  useCan: () => ({
    can: (p: string) => granted.has(p),
    canAny: () => true,
    canAll: () => true,
    guard: (_p: unknown, fn: () => void) => fn,
    isAdmin: false,
    permissions: [...granted],
    canWrite: true,
  }),
}));
vi.mock("@/hooks/use-pos-status", () => ({
  usePosStatus: () => ({
    enabledBrands: ["simphony", "micros3700"],
    isEnabled: true,
    isLoading: false,
    error: null,
  }),
}));
vi.mock("@/hooks/use-interface-entitlement", () => ({
  useInterfaceEntitlement: () => ({ entitlementOf: () => "active" }),
}));
vi.mock("@/hooks/use-profile", () => ({
  useProfile: () => ({ dateFormat: "DD/MM/YYYY", defaultBu: undefined }),
}));
// jsdom ไม่มี window.matchMedia ที่ useIsMobile เรียกตอน mount
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
// ส่วนสถานะ SFTP ไม่เกี่ยวกับสิทธิ์ของสองปุ่มนี้
vi.mock("./pos-sftp-last-pull", () => ({ PosSftpLastPull: () => null }));

// reference ต้องนิ่งข้าม render — ตารางใช้ data เป็น dep
const stub = vi.hoisted(() => {
  const pending = {
    id: "imp-1",
    status: "success",
    warnings: [],
    error_message: null,
    doc_date: "2026-12-20",
    source: "simphony",
    total_records: 3,
    total_sales_amount: 1500,
    brand: "simphony",
    file_name: "sales.csv",
    ingest_method: "manual",
    store_name: "MGCC",
    cancelled_at: null,
    created_at: "2026-12-21T03:00:00.000Z",
    line_count: 3,
    confirmed_line_count: 0,
    batch_id: null,
    outlet_id: null,
    replaced_by_id: null,
    sales_consumption: null,
  };
  return {
    imports: {
      data: { data: [pending], paginate: { total: 1 } },
      isLoading: false,
      error: null,
      refetch: () => undefined,
    },
    mutation: { mutate: () => undefined, isPending: false },
  };
});
vi.mock("../shared/use-pos-sale", async (orig) => ({
  ...(await orig<typeof import("../shared/use-pos-sale")>()),
  usePosImports: () => stub.imports,
  useCancelPosImport: () => stub.mutation,
  useUploadSimphony: () => stub.mutation,
  useCheckMicros3700: () => stub.mutation,
  useImportMicros3700: () => stub.mutation,
}));

const { ImportPosPage } = await import("./import-pos-page");

const POS = en.operationPlan.posSale;
// แถวในตารางต้องเป็นชนิดเดียวกับที่หน้าใช้ — กันเทสต์ผ่านด้วยรูปข้อมูลที่ไม่มีจริง
const row: PosImportListItem = stub.imports.data.data[0] as PosImportListItem;

const renderPage = () =>
  renderForm(
    <TooltipProvider>
      <ImportPosPage />
    </TooltipProvider>,
  );
const button = (name: string) => screen.queryByRole("button", { name });

beforeEach(() => {
  granted.clear();
  vi.clearAllMocks();
});

describe("Import POS — อัปโหลดและยกเลิกการนำเข้าต้องมี stock_out.create", () => {
  it("แถวทดสอบเป็นการนำเข้าที่ยังรอยืนยัน (ปุ่มยกเลิกควรขึ้นเมื่อมีสิทธิ์)", () => {
    expect(row.status).toBe("success");
    expect(row.confirmed_line_count).toBe(0);
    expect(row.cancelled_at).toBeNull();
  });

  it("ไม่มีสิทธิ์ stock_out เลย → ไม่มีปุ่มอัปโหลดและปุ่มยกเลิก แต่ยังดูประวัติและบรรทัดได้", () => {
    renderPage();
    expect(button(POS.upload.action)).toBeNull();
    expect(button(POS.micros3700Upload.action)).toBeNull();
    expect(button(POS.history.actions.cancel)).toBeNull();
    expect(button(POS.history.actions.viewLines)).toBeInTheDocument();
    expect(screen.getByText("sales.csv")).toBeInTheDocument();
  });

  it("มีแค่ stock_out.view → ยังไม่มีปุ่มอัปโหลดและปุ่มยกเลิก", () => {
    granted.add("inventory_management.stock_out.view");
    renderPage();
    expect(button(POS.upload.action)).toBeNull();
    expect(button(POS.micros3700Upload.action)).toBeNull();
    expect(button(POS.history.actions.cancel)).toBeNull();
  });

  it("มี stock_out.create → เห็นปุ่มอัปโหลดทั้งสองแบรนด์และปุ่มยกเลิก", () => {
    granted.add(CREATE);
    renderPage();
    expect(button(POS.upload.action)).toBeInTheDocument();
    expect(button(POS.micros3700Upload.action)).toBeInTheDocument();
    expect(button(POS.history.actions.cancel)).toBeInTheDocument();
  });
});
