import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import SignatureCanvas from "react-signature-canvas";

export interface SignaturePadHandle {
  isEmpty: () => boolean;
  clear: () => void;
  toPngDataUrl: () => string | null;
}

interface SignaturePadProps {
  readonly disabled?: boolean;
  readonly onBeginStroke?: () => void;
  /** ชื่อของช่องสำหรับ screen reader */
  readonly label?: string;
}

/** ระยะเผื่อขอบขวาเมื่อต้องย่อเส้นให้พอดีช่องที่แคบลง */
const EDGE_PADDING = 8;

/**
 * วาดเส้นเดิมลงบนช่องที่กว้างเปลี่ยนไป (หมุนจอ) — canvas ต้องตั้งขนาดใหม่ ไม่งั้นภาพถูกยืด
 * และตำแหน่งนิ้วกับเส้นไม่ตรงกัน ย่อเท่ากันทั้งสองแกนเฉพาะเมื่อเส้นล้นช่อง ลายเซ็นจึงไม่เบี้ยว
 */
function refitCanvas(pad: SignatureCanvas, width: number) {
  const strokes = pad.toData();
  pad._resizeCanvas();
  if (strokes.length === 0) return;
  const right = Math.max(...strokes.flat().map((point) => point.x));
  const scale = Math.min(1, width / (right + EDGE_PADDING));
  pad.fromData(
    strokes.map(
      (stroke) =>
        stroke.map((point) => ({
          ...point,
          x: point.x * scale,
          y: point.y * scale,
        })),
      // signature_pad อ่านแค่ x/y/time/color ของแต่ละจุด แต่ type บังคับเป็นคลาส Point
    ) as ReturnType<SignatureCanvas["toData"]>,
  );
}

/**
 * ช่องวาดลายเซ็น — พื้นขาวเสมอทั้งสองธีม เพราะหมึกเป็นสีดำ
 */
export const SignaturePad = forwardRef<SignaturePadHandle, SignaturePadProps>(
  function SignaturePad(
    { disabled = false, onBeginStroke, label = "signature drawing area" },
    ref,
  ) {
    const boxRef = useRef<HTMLDivElement | null>(null);
    const padRef = useRef<SignatureCanvas | null>(null);

    useImperativeHandle(
      ref,
      () => ({
        isEmpty: () => padRef.current?.isEmpty() ?? true,
        clear: () => padRef.current?.clear(),
        toPngDataUrl: () => {
          const pad = padRef.current;
          if (!pad || pad.isEmpty()) return null;
          return pad.getCanvas().toDataURL("image/png");
        },
      }),
      [],
    );

    useEffect(() => {
      const box = boxRef.current;
      if (!box) return;
      let lastWidth = box.clientWidth;
      const observer = new ResizeObserver(() => {
        const width = box.clientWidth;
        // คีย์บอร์ดมือถือเปลี่ยนแค่ความสูงจอ — ไม่ต้องวาดใหม่
        if (width === 0 || width === lastWidth || !padRef.current) return;
        lastWidth = width;
        refitCanvas(padRef.current, width);
      });
      observer.observe(box);
      return () => observer.disconnect();
    }, []);

    return (
      <div
        ref={boxRef}
        className="relative w-full overflow-hidden rounded-lg border bg-white"
      >
        <SignatureCanvas
          ref={padRef}
          penColor="black"
          onBegin={onBeginStroke}
          canvasProps={{
            className: "w-full h-40 touch-none cursor-crosshair",
            "aria-label": label,
          }}
          clearOnResize={false}
        />
        {disabled && (
          <div className="absolute inset-0 cursor-not-allowed bg-transparent" />
        )}
      </div>
    );
  },
);
