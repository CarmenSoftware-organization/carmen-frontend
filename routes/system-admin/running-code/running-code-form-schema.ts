import { z } from "zod";
import type { TranslationFn } from "@/lib/i18n-schema";
import type { RunningCode } from "@/types/running-code";
import {
  countRunning,
  parseConfig,
  serializeConfig,
} from "./running-code-config";

export function createRunningCodeSchema(
  tv: TranslationFn,
  tf: TranslationFn,
  sequenceMessage: string,
) {
  return z.object({
    type: z.string().min(1, tv("required", { field: tf("type") })),
    config: z
      .string()
      .refine(
        (v) => {
          if (!v) return true;
          try {
            JSON.parse(v);
            return true;
          } catch {
            return false;
          }
        },
        { message: tv("invalidJson", { field: tf("config") }) },
      )
      // backend ปฏิเสธ config ที่ไม่มีเลขลำดับหนึ่งส่วนพอดี — บอกตรงนี้ก่อนกดบันทึก
      // ที่ตัวช่วยอ่านไม่ออกปล่อยผ่าน ให้ backend เป็นคนตัดสิน
      .refine(
        (v) => {
          try {
            const parsed = parseConfig(JSON.parse(v.trim() || "{}"));
            return !parsed || countRunning(parsed.parts) === 1;
          } catch {
            return true;
          }
        },
        { message: sequenceMessage },
      ),
    note: z.string(),
  });
}

export type RunningCodeFormValues = z.infer<
  ReturnType<typeof createRunningCodeSchema>
>;

/** ของใหม่เริ่มจากโครงที่เอกสารส่วนใหญ่ใช้ (คำนำหน้า + ปีเดือน + เลขลำดับ 4 หลัก) */
const NEW_CONFIG = serializeConfig([
  { kind: "text", text: "" },
  { kind: "date", pattern: "yyMM" },
  { kind: "running", digits: 4, pad: "0" },
]);

export const EMPTY_FORM: RunningCodeFormValues = {
  type: "",
  config: JSON.stringify(NEW_CONFIG, null, 2),
  note: "",
};

export function getDefaultValues(
  runningCode?: RunningCode,
): RunningCodeFormValues {
  if (!runningCode) return { ...EMPTY_FORM };
  return {
    type: runningCode.type,
    config: runningCode.config
      ? JSON.stringify(runningCode.config, null, 2)
      : "",
    note: runningCode.note ?? "",
  };
}
