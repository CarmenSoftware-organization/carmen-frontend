import { useEffect, useState, type ComponentType } from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { act } from "@testing-library/react";
import { renderForm } from "@/lib/test-utils/form-characterization";

/**
 * กล่อง "คงเหลือ" / "สั่งซื้อ" (เปิดจากกล่องข้อมูลสต็อกของ SR/PR/PO/IA) ต้องไม่วน render
 * ตอนไม่มีข้อมูล — กดปิดแล้ว query ถูกปิด `data` เป็น undefined ขณะ animation ปิดยังเล่นอยู่
 * ถ้า `rows` เป็น array ใหม่ทุก render useReactTable จะ reset หน้า → setState → render วนไม่จบ
 * (เจอจริง: SR261100001 BLAVG กดปิดแล้วหน้าค้าง CPU เต็ม) ใน jsdom ไม่มี animation
 * จึงจำลองด้วยกล่องที่เปิดอยู่แต่ไม่มีข้อมูล แล้วให้ parent render ซ้ำหนึ่งครั้ง
 */

// เพดานกันเทสต์ค้าง: ลูปนี้วนใน microtask ไม่คืน event loop timeout ของ vitest
// จึงไม่มีวันทำงาน — ให้ hook โยน error เองเมื่อถูกเรียกเกินจำนวนที่ render ปกติไม่มีทางถึง
const RENDER_CAP = 200;
let onHandCalls = 0;
let onOrderCalls = 0;
function capped(calls: number) {
  if (calls > RENDER_CAP) throw new Error("render loop");
  return { data: undefined, isLoading: false };
}
vi.mock("@/hooks/use-product-on-hand", () => ({
  useProductOnHand: () => capped(++onHandCalls),
}));
vi.mock("@/hooks/use-product-on-order", () => ({
  useProductOnOrder: () => capped(++onOrderCalls),
}));
vi.mock("@/hooks/use-profile", () => ({
  useProfile: () => ({ dateFormat: "dd/MM/yyyy" }),
}));

const { OnHandDialog } = await import("./on-hand-dialog");
const { OnOrderDialog } = await import("./on-order-dialog");

beforeEach(() => {
  onHandCalls = 0;
  onOrderCalls = 0;
});

type DialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  productId: string;
};

// parent render ซ้ำหนึ่งรอบ (เหมือนแถวในตาราง SR ที่ render ใหม่ตอนกดปิด) — ต้องรอผ่าน
// timer ก่อน: TanStack เปิด auto-reset หลัง microtask แรก ถ้า render ซ้ำทันทีใน act
// แบบ sync ยังไม่ถึงจังหวะนั้น ลูปไม่เริ่ม เทสต์จะเขียวทั้งที่โค้ดยังพัง
// "use no memo" กันคอมไพเลอร์แช่ JSX ของ dialog ไว้ ไม่งั้น dialog ไม่ render ซ้ำ
function Harness({ Dialog }: { readonly Dialog: ComponentType<DialogProps> }) {
  "use no memo";
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => setTick(1), 0);
    return () => clearTimeout(timer);
  }, []);
  return <Dialog open onOpenChange={() => {}} productId="prod-1" />;
}

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });

describe("กล่องคงเหลือ/สั่งซื้อ ที่ไม่มีข้อมูล ไม่วน render", () => {
  it("OnHandDialog", async () => {
    renderForm(<Harness Dialog={OnHandDialog} />);
    await settle();

    expect(onHandCalls).toBeGreaterThan(1);
    expect(onHandCalls).toBeLessThan(20);
  });

  it("OnOrderDialog", async () => {
    renderForm(<Harness Dialog={OnOrderDialog} />);
    await settle();

    expect(onOrderCalls).toBeGreaterThan(1);
    expect(onOrderCalls).toBeLessThan(20);
  });
});
