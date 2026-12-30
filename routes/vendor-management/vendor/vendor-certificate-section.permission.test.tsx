import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import en from "@/messages/en.json";
import { renderForm } from "@/lib/test-utils/form-characterization";

/**
 * หมวดใบรับรองของผู้ขายเขียนผ่าน API `vendor-certificates` ซึ่งตรวจ `vendor_certificate.*`
 * คนละคีย์กับ `vendor.update` ที่เปิดโหมดแก้ของหน้าผู้ขาย — เดิมปุ่มเพิ่ม/แก้/ลบไม่เช็คอะไรเลย
 * ผู้ใช้กรอกจนเสร็จแล้วค่อยเจอ 403
 */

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
const dispatchPermissionDenied = vi.fn();
vi.mock("@/components/permission-denied-dialog", () => ({
  dispatchPermissionDenied: (...a: unknown[]) => dispatchPermissionDenied(...a),
}));

// reference ต้องนิ่งข้าม render — ตารางใช้ data/columns เป็น dep ถ้าได้ของใหม่ทุกครั้ง
// เซลล์ปุ่มจะถูก mount ใหม่ระหว่างคลิก (ของจริง react-query คืน reference เดิมอยู่แล้ว)
const stub = vi.hoisted(() => ({
  list: {
    data: {
      data: [
        {
          id: "vc-1",
          master_certificate_id: "m-1",
          certificate_no: "VC-001",
          issued_date: "2026-01-01",
          expiry_date: "2099-01-01",
          is_active: true,
        },
      ],
    },
    isLoading: false,
  },
  masters: { items: [{ id: "m-1", name: "Halal" }] },
  mutation: { mutate: () => undefined, isPending: false },
  width: 900 as number | undefined,
  setRef: () => undefined,
}));
vi.mock("./use-vendor-certificate", () => ({
  useVendorCertificates: () => stub.list,
  useDeleteVendorCertificate: () => stub.mutation,
}));
vi.mock("@/hooks/use-entities-by-ids", () => ({
  useEntitiesByIds: () => stub.masters,
}));
vi.mock("../shared/use-certification", () => ({
  useCertification: () => ({}),
}));
vi.mock("@/hooks/use-profile", () => ({
  useProfile: () => ({ dateFormat: "DD/MM/YYYY" }),
}));
// ความกว้างกล่องตัดสินว่าเป็นตาราง (กว้าง) หรือการ์ด (แคบกว่า 560)
vi.mock("@/hooks/use-element-width", () => ({
  useElementWidth: () => [stub.setRef, stub.width],
}));
// จับ props ของ dialog — ที่นี่ดูแค่ว่า "เปิดหรือไม่เปิด เปิดด้วยแถวไหน"
const dialog = vi.hoisted(() => ({
  props: undefined as undefined | Record<string, unknown>,
}));
vi.mock("./vendor-certificate-dialog", () => ({
  VendorCertificateDialog: (props: Record<string, unknown>) => {
    dialog.props = props;
    return null;
  },
}));

const { VendorCertificateSection } =
  await import("./vendor-certificate-section");

const V = en.vendorManagement.vendor;
const KEY = "vendor_management.vendor_certificate";
const renderSection = () =>
  renderForm(<VendorCertificateSection vendorId="ven-1" readOnly={false} />);
const button = (name: string) => screen.getByRole("button", { name });

beforeEach(() => {
  granted.clear();
  vi.clearAllMocks();
  dialog.props = undefined;
  stub.width = 900;
});

describe("หมวดใบรับรองของผู้ขาย (โหมดแก้) — ปุ่มตามสิทธิ์ vendor_certificate", () => {
  it("ไม่มีสิทธิ์เขียน → ปุ่มเพิ่ม/แก้/ลบจาง กดแล้วเด้งกล่องไม่มีสิทธิ์ตามคีย์ของตัวเอง", () => {
    granted.add(`${KEY}.view`);
    renderSection();

    const cases = [
      [V.addCertificate, `${KEY}.create`],
      [en.common.edit, `${KEY}.update`],
      [en.common.delete, `${KEY}.delete`],
    ] as const;
    for (const [name, permission] of cases) {
      dispatchPermissionDenied.mockClear();
      expect(button(name)).toHaveAttribute("aria-disabled", "true");
      fireEvent.click(button(name));
      expect(dispatchPermissionDenied).toHaveBeenCalledWith(permission);
    }
    expect(dialog.props?.open).toBe(false);
    expect(screen.queryByText(V.deleteCertificateTitle)).toBeNull();
  });

  it("มี create → เพิ่มเปิดฟอร์มเปล่า · แก้/ลบยังจาง", () => {
    granted.add(`${KEY}.create`);
    renderSection();

    expect(button(V.addCertificate)).not.toHaveAttribute("aria-disabled");
    fireEvent.click(button(V.addCertificate));
    expect(dialog.props).toMatchObject({ open: true, certificate: null });
    expect(dispatchPermissionDenied).not.toHaveBeenCalled();
    expect(button(en.common.edit)).toHaveAttribute("aria-disabled", "true");
    expect(button(en.common.delete)).toHaveAttribute("aria-disabled", "true");
  });

  it("มี update → แก้เปิดฟอร์มด้วยแถวนั้น", () => {
    granted.add(`${KEY}.update`);
    renderSection();

    fireEvent.click(button(en.common.edit));
    expect(dialog.props).toMatchObject({
      open: true,
      certificate: { id: "vc-1" },
    });
    expect(dispatchPermissionDenied).not.toHaveBeenCalled();
  });

  it("มี delete → ลบเปิดกล่องยืนยัน", () => {
    granted.add(`${KEY}.delete`);
    renderSection();

    fireEvent.click(button(en.common.delete));
    expect(screen.getByText(V.deleteCertificateTitle)).toBeInTheDocument();
    expect(dispatchPermissionDenied).not.toHaveBeenCalled();
  });

  it("จอแคบ (การ์ด) → ปุ่มแก้/ลบของการ์ดตามสิทธิ์เดียวกัน", () => {
    stub.width = 320;
    granted.add(`${KEY}.update`);
    renderSection();

    expect(screen.queryByRole("table")).toBeNull();
    expect(button(en.common.edit)).not.toHaveAttribute("aria-disabled");
    fireEvent.click(button(en.common.edit));
    expect(dialog.props).toMatchObject({
      open: true,
      certificate: { id: "vc-1" },
    });

    expect(button(en.common.delete)).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(button(en.common.delete));
    expect(dispatchPermissionDenied).toHaveBeenCalledWith(`${KEY}.delete`);
    expect(screen.queryByText(V.deleteCertificateTitle)).toBeNull();
  });
});
