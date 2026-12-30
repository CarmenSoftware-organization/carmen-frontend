import { useEffect, useMemo, useRef } from "react";
import { useTranslations } from "use-intl";
import { format as formatDate } from "date-fns";
import { ChevronDown, ChevronUp, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  parseConfig,
  previewSegments,
  restartRule,
  serializeConfig,
  type CodePart,
  type PartKind,
} from "./running-code-config";
import { RunningCodeExample, useRestartText } from "./running-code-cells";

const DATE_PATTERNS = ["yyMM", "yyyyMM", "yy", "yyyy", "yyMMdd", "yyyyMMdd"];

type PartAct = "kind" | "up" | "down" | "remove";

interface Props {
  readonly value: string;
  readonly onChange: (next: string) => void;
  readonly disabled?: boolean;
  /** id ของข้อความผิดของรูปแบบ — ผูกกับปุ่มเพิ่มส่วน ซึ่งเป็นที่แก้และที่รับโฟกัส */
  readonly errorId?: string;
}

/**
 * ตัวแก้ config ของ running code แบบ "ต่อชิ้นส่วน" แทนการพิมพ์ JSON
 *
 * คนที่ตั้งเลขเอกสารคือแอดมินของโรงแรม ไม่ใช่ dev — `running(5, '0')` กับ
 * `{A}{B}{C}` ไม่มีทางเดาความหมายได้ ฟอร์มนี้เลยให้เลือกทีละชิ้น (ตัวอักษรคงที่ ·
 * วันที่ · เลขลำดับ · ค่าจากข้อมูล) แล้ว**โชว์ตัวอย่างเลขจริงตลอดเวลา** ซึ่งเป็น
 * สิ่งเดียวที่คนหน้างานใช้ตัดสินว่าตั้งถูกหรือยัง
 *
 * ยัง sync กับช่อง JSON ขั้นสูงตัวเดิมอยู่ — ทั้งสองอ่าน/เขียน `value` ตัวเดียวกัน
 * แก้ทางไหนอีกทางเห็นทันที
 *
 * อ่าน config ไม่ออก (รูปแบบแปลกไปจากที่รู้จัก) = ไม่ render อะไรเลย ปล่อยให้แก้
 * ทาง JSON ดีกว่าเดาแล้วเขียนทับของเดิมพัง
 */
export function RunningCodeConfigFields({
  value,
  onChange,
  disabled,
  errorId,
}: Props) {
  const t = useTranslations("systemAdmin.runningCode");
  const tc = useTranslations("common");
  const restartText = useRestartText();
  const now = useMemo(() => new Date(), []);

  const parsed = useMemo(() => {
    try {
      return parseConfig(JSON.parse(value?.trim() || "{}"));
    } catch {
      return null; // JSON พัง — ช่องขั้นสูงจะฟ้องเอง
    }
  }, [value]);

  // ย้าย/ลบ/เพิ่มส่วนแล้วโฟกัสต้องตามไป: ปุ่มเดิมอาจถูก disable (ถึงปลายแถว) หรือ
  // หายไปทั้งแถว ถ้าไม่ย้ายเองโฟกัสจะตกไปที่กรอบ dialog แล้วต้องกด Tab ใหม่ตั้งแต่ต้น
  const rowsRef = useRef<HTMLDivElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const nextFocus = useRef<{ index: number; acts: PartAct[] } | null>(null);
  useEffect(() => {
    const next = nextFocus.current;
    if (!next) return;
    nextFocus.current = null;
    const row = rowsRef.current?.children[next.index];
    const target = next.acts
      .map((act) =>
        row?.querySelector<HTMLElement>(
          `[data-part-act="${act}"]:not(:disabled)`,
        ),
      )
      .find(Boolean);
    (target ?? addRef.current)?.focus();
  }, [value]);

  if (!parsed) return null;

  const { parts, extra } = parsed;
  const commit = (next: CodePart[]) =>
    onChange(JSON.stringify(serializeConfig(next, extra), null, 2));

  const patch = (index: number, changes: Partial<CodePart>) =>
    commit(parts.map((p, i) => (i === index ? { ...p, ...changes } : p)));

  const move = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= parts.length) return;
    const next = [...parts];
    [next[index], next[target]] = [next[target], next[index]];
    nextFocus.current = {
      index: target,
      acts: delta < 0 ? ["up", "down"] : ["down", "up"],
    };
    commit(next);
  };

  const remove = (index: number) => {
    nextFocus.current = {
      index: Math.min(index, parts.length - 2),
      acts: ["remove"],
    };
    commit(parts.filter((_, i) => i !== index));
  };

  const add = () => {
    nextFocus.current = { index: parts.length, acts: ["kind"] };
    commit([...parts, { kind: "text", text: "" }]);
  };

  const restart = restartText(restartRule(serializeConfig(parts)));

  const KIND_LABEL: Record<PartKind, string> = {
    text: t("partText"),
    date: t("partDate"),
    running: t("partRunning"),
    token: t("partToken"),
  };

  /** "ส่วนที่ 2 วันที่" — ปุ่มทุกแถวหน้าตาเหมือนกัน ชื่อต้องบอกว่าเป็นของส่วนไหน */
  const partName = (part: CodePart, index: number) =>
    `${t("partKind", { no: index + 1 })} ${KIND_LABEL[part.kind]}`;

  return (
    // text-foreground กันสีแดงของ Field ที่ผิดไหลลงมาทุกช่อง — ที่ผิดคือทั้งรูปแบบ
    // (ขาดเลขลำดับ) ไม่ใช่คำนำหน้าหรือวันที่ที่กรอกไว้ถูกแล้ว
    <div className="text-foreground space-y-3">
      {/* ตัวอย่างมาก่อนช่องกรอก — คนอ่านจากบนลงล่าง เห็นผลลัพธ์ก่อนแล้วค่อยเห็น
          ว่าอะไรทำให้เป็นแบบนั้น ไม่ใช่กรอกจนจบแล้วค่อยรู้ว่าได้อะไร */}
      {/* role="status": แก้ส่วนไหนแล้วได้เลขอะไร screen reader ได้ยินด้วย */}
      <div
        role="status"
        aria-atomic="true"
        className="bg-muted/40 border-border/60 rounded-lg border px-3 py-2"
      >
        <div className="text-muted-foreground text-micro">
          {t("previewLabel")}
        </div>
        <RunningCodeExample
          segments={parts.length > 0 ? previewSegments(parts, now) : null}
          className="text-lg"
        />
        {restart && (
          <div className="text-muted-foreground text-micro">
            {t("restartLabel")}: {restart}
          </div>
        )}
      </div>

      <div className="space-y-2" ref={rowsRef}>
        {parts.map((part, index) => (
          <div
            // ตำแหน่งคือ identity จริง ๆ ของแถวนี้ — ชื่อช่อง A/B/C ฝั่ง backend ก็ไล่
            // ตามตำแหน่งเหมือนกัน ไม่มี id อื่นให้ใช้และไม่ควรสร้างขึ้นมาเอง
            key={index}
            role="group"
            aria-label={partName(part, index)}
            className="border-border/60 flex flex-wrap items-center gap-2 rounded-lg border p-2"
          >
            <Select
              value={part.kind}
              onValueChange={(kind) => patch(index, { kind: kind as PartKind })}
              disabled={disabled}
            >
              <SelectTrigger
                size="xs"
                className="w-32"
                data-part-act="kind"
                aria-label={t("partKind", { no: index + 1 })}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(KIND_LABEL) as PartKind[]).map((k) => (
                  <SelectItem key={k} value={k}>
                    {KIND_LABEL[k]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {part.kind === "text" && (
              <Input
                value={part.text ?? ""}
                onChange={(e) => patch(index, { text: e.target.value })}
                placeholder={t("partTextPlaceholder")}
                aria-label={KIND_LABEL.text}
                disabled={disabled}
                className="h-6 w-28 text-xs"
                maxLength={20}
              />
            )}

            {part.kind === "date" && (
              <Select
                value={part.pattern ?? "yyMM"}
                onValueChange={(pattern) => patch(index, { pattern })}
                disabled={disabled}
              >
                <SelectTrigger
                  size="xs"
                  className="w-40"
                  aria-label={KIND_LABEL.date}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {/* โชว์ทั้งชื่อรูปแบบและตัวอย่างของวันนี้ — ชื่อรูปแบบไว้ให้คนที่
                      รู้อยู่แล้วเทียบกับของเดิมได้ ตัวอย่างไว้ให้คนที่ไม่รู้เลือก
                      รูปร่างที่อยากได้ · รูปแบบเดิมที่ไม่อยู่ในลิสต์ถูกใส่เพิ่มไว้
                      ไม่งั้นเปิดมาแล้วโดนเปลี่ยนเงียบ ๆ */}
                  {[...new Set([...DATE_PATTERNS, part.pattern ?? "yyMM"])].map(
                    (p) => (
                      <SelectItem key={p} value={p}>
                        <span className="flex items-center gap-1.5">
                          <span className="text-muted-foreground font-mono">
                            {p}
                          </span>
                          <span className="text-muted-foreground/60">-</span>
                          <span>
                            {(() => {
                              try {
                                return formatDate(now, p);
                              } catch {
                                return p;
                              }
                            })()}
                          </span>
                        </span>
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
            )}

            {part.kind === "running" && (
              <div className="flex items-center gap-1.5">
                <Input
                  type="number"
                  min={1}
                  max={10}
                  aria-label={`${KIND_LABEL.running}: ${t("partRunningDigits")}`}
                  value={part.digits ?? 4}
                  onChange={(e) =>
                    patch(index, { digits: Number(e.target.value) || 1 })
                  }
                  disabled={disabled}
                  className="h-6 w-14 text-xs"
                />
                <span className="text-muted-foreground text-micro">
                  {t("partRunningDigits")}
                </span>
              </div>
            )}

            {part.kind === "token" && (
              <Input
                value={part.token ?? ""}
                onChange={(e) => patch(index, { token: e.target.value })}
                placeholder={t("partTokenPlaceholder")}
                aria-label={KIND_LABEL.token}
                disabled={disabled}
                className="h-6 w-44 text-xs"
              />
            )}

            <div className="ms-auto flex items-center gap-0.5">
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => move(index, -1)}
                disabled={disabled || index === 0}
                data-part-act="up"
                aria-label={`${t("partMoveUp")}: ${partName(part, index)}`}
              >
                <ChevronUp aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => move(index, 1)}
                disabled={disabled || index === parts.length - 1}
                data-part-act="down"
                aria-label={`${t("partMoveDown")}: ${partName(part, index)}`}
              >
                <ChevronDown aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => remove(index)}
                disabled={disabled}
                data-part-act="remove"
                aria-label={`${tc("delete")}: ${partName(part, index)}`}
                className="text-muted-foreground hover:text-destructive"
              >
                <X aria-hidden="true" />
              </Button>
            </div>
          </div>
        ))}

        <Button
          type="button"
          variant="secondary"
          size="xs"
          onClick={add}
          ref={addRef}
          id="rc-add-part"
          aria-describedby={errorId}
          disabled={disabled}
        >
          <Plus aria-hidden="true" />
          {t("addPart")}
        </Button>
      </div>
    </div>
  );
}
