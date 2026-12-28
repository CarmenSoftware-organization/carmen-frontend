import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { CircleCheck, CircleDashed, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "use-intl";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  SignaturePad,
  type SignaturePadHandle,
} from "@/components/share/signature-pad";
import { cn } from "@/lib/utils";

export const MAX_RECEIVERS = 5;
const MAX_NAME_LENGTH = 100;
/** backend รับภาพละไม่เกิน 200 KB หลังถอด base64 */
const MAX_SIGNATURE_BYTES = 200 * 1024;

export interface ReceiverSignature {
  name: string;
  /** PNG แบบ base64 ไม่มี `data:` นำหน้า */
  signature: string;
}

export interface ReceiverSignatureListHandle {
  /** ผู้เซ็นทุกคนตามลำดับ · null = ยังมีคนที่ไม่ได้ใส่ชื่อหรือยังไม่เซ็น */
  getReceivers: () => Promise<ReceiverSignature[] | null>;
}

interface ReceiverRow {
  id: number;
  name: string;
  signed: boolean;
}

const isComplete = (row: ReceiverRow) => row.signed && row.name.trim() !== "";

const base64Of = (dataUrl: string) => dataUrl.slice(dataUrl.indexOf(",") + 1);

/** ย่อภาพลงครึ่งหนึ่งซ้ำจนไม่เกินเพดานของ backend — จอความละเอียดสูงให้ภาพใหญ่กว่าที่ต้องใช้ */
async function toUploadSize(dataUrl: string): Promise<string> {
  let base64 = base64Of(dataUrl);
  if (base64.length * 0.75 <= MAX_SIGNATURE_BYTES) return base64;
  const image = new Image();
  image.src = dataUrl;
  await image.decode();
  const canvas = document.createElement("canvas");
  let { width, height } = image;
  while (base64.length * 0.75 > MAX_SIGNATURE_BYTES && width > 100) {
    width = Math.round(width / 2);
    height = Math.round(height / 2);
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d")?.drawImage(image, 0, 0, width, height);
    base64 = base64Of(canvas.toDataURL("image/png"));
  }
  return base64;
}

/**
 * รายชื่อผู้รับของที่เซ็นบนเครื่องนี้ 1–5 คน — คนละ tab มีช่องชื่อกับช่องเซ็น
 * เพิ่มคน = สลับไป tab ใหม่ทันที · ไอคอนบน tab บอกว่าใครยังไม่ครบ เพราะช่องของคนอื่นถูกซ่อน
 *
 * ลายเซ็นอยู่ใน canvas ไม่ได้อยู่ใน state ผู้เรียกจึงดึงค่าผ่าน ref (`getReceivers`) ตอนยืนยัน
 * และรู้ว่าครบหรือยังจาก `onValidChange` · unmount = ลายเซ็นหาย ให้คง component ไว้จนส่งสำเร็จ
 */
export const ReceiverSignatureList = forwardRef<
  ReceiverSignatureListHandle,
  {
    readonly disabled?: boolean;
    readonly onValidChange: (valid: boolean) => void;
  }
>(function ReceiverSignatureList({ disabled = false, onValidChange }, ref) {
  const t = useTranslations("common.receiverSignature");
  const nextId = useRef(1);
  const pads = useRef(new Map<number, SignaturePadHandle>());
  const [rows, setRows] = useState<ReceiverRow[]>([
    { id: 0, name: "", signed: false },
  ]);
  const [activeId, setActiveId] = useState(0);

  const valid = rows.every(isComplete);
  useEffect(() => {
    onValidChange(valid);
  }, [valid, onValidChange]);

  useImperativeHandle(
    ref,
    () => ({
      getReceivers: async () => {
        const receivers: ReceiverSignature[] = [];
        for (const row of rows) {
          const dataUrl = pads.current.get(row.id)?.toPngDataUrl();
          const name = row.name.trim();
          if (!dataUrl || !name) return null;
          receivers.push({ name, signature: await toUploadSize(dataUrl) });
        }
        return receivers;
      },
    }),
    [rows],
  );

  const patchRow = (id: number, patch: Partial<ReceiverRow>) =>
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    );

  const addRow = () => {
    const id = nextId.current++;
    setRows((prev) => [...prev, { id, name: "", signed: false }]);
    setActiveId(id);
  };

  const removeRow = (id: number) => {
    const index = rows.findIndex((row) => row.id === id);
    const rest = rows.filter((row) => row.id !== id);
    setRows(rest);
    setActiveId(rest[Math.min(index, rest.length - 1)].id);
  };

  return (
    <Tabs
      value={String(activeId)}
      onValueChange={(value) => setActiveId(Number(value))}
      className="gap-3"
    >
      <div className="flex items-center gap-2">
        <TabsList className="max-w-full min-w-0 group-data-[orientation=horizontal]/tabs:h-11 sm:group-data-[orientation=horizontal]/tabs:h-9">
          {rows.map((row, index) => {
            const complete = isComplete(row);
            const StatusIcon = complete ? CircleCheck : CircleDashed;
            return (
              <TabsTrigger
                key={row.id}
                value={String(row.id)}
                className="gap-1 max-sm:px-1.5"
              >
                <StatusIcon
                  aria-hidden="true"
                  className={cn("size-3.5", complete && "text-success-ink")}
                />
                {t("tab", { n: index + 1 })}
                <span className="sr-only">
                  {t(complete ? "complete" : "incomplete")}
                </span>
              </TabsTrigger>
            );
          })}
        </TabsList>
        {rows.length < MAX_RECEIVERS && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="max-sm:h-11"
            disabled={disabled}
            onClick={addRow}
          >
            <Plus aria-hidden="true" />
            <span className={cn(rows.length > 1 && "max-sm:sr-only")}>
              {t("add")}
            </span>
          </Button>
        )}
      </div>

      {rows.map((row, index) => {
        const n = index + 1;
        const nameId = `receiver-name-${row.id}`;
        return (
          // forceMount: ลายเซ็นอยู่ใน canvas สลับ tab แล้ว unmount = ลายเซ็นของคนก่อนหาย
          <TabsContent
            key={row.id}
            value={String(row.id)}
            forceMount
            className="space-y-3 rounded-lg border p-3 data-[state=inactive]:hidden"
          >
            <Field>
              <FieldLabel htmlFor={nameId} required>
                {t("name")}
              </FieldLabel>
              <div className="flex items-start gap-2">
                <div className="flex-1">
                  <Input
                    id={nameId}
                    value={row.name}
                    maxLength={MAX_NAME_LENGTH}
                    autoComplete="off"
                    disabled={disabled}
                    onChange={(e) => patchRow(row.id, { name: e.target.value })}
                  />
                </div>
                {rows.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t("remove", { n })}
                    disabled={disabled}
                    onClick={() => removeRow(row.id)}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                )}
              </div>
            </Field>
            <div className="space-y-1">
              <div className="flex min-h-8 items-center justify-between gap-2">
                <span className="text-muted-foreground text-xs">
                  {t("sign")}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={disabled || !row.signed}
                  onClick={() => {
                    pads.current.get(row.id)?.clear();
                    patchRow(row.id, { signed: false });
                  }}
                >
                  {t("clear")}
                </Button>
              </div>
              <SignaturePad
                ref={(handle) => {
                  if (handle) pads.current.set(row.id, handle);
                  else pads.current.delete(row.id);
                }}
                label={`${t("sign")} — ${t("person", { n })}`}
                disabled={disabled}
                onBeginStroke={() => patchRow(row.id, { signed: true })}
              />
            </div>
          </TabsContent>
        );
      })}
    </Tabs>
  );
});
