import { ChevronRight } from "lucide-react";
import { useTranslations } from "use-intl";
import { ProviderIconMark } from "@/components/icons/provider-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { AskAiConfigItem } from "./use-ask-ai-config";

export const ASK_AI_PROMPT_MAX = 4000;

export interface AskAiDraft {
  readonly enabled: boolean;
  readonly prompt: string;
}

interface AskAiProviderCardProps {
  readonly item: AskAiConfigItem;
  readonly draft: AskAiDraft;
  readonly editing: boolean;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onChange: (next: AskAiDraft) => void;
}

/**
 * หนึ่งช่องต่อ provider (ช่องของ `FieldGrid size="item"`) — ยุบไว้ = ไอคอน · ชื่อ · ที่มาของ prompt · สถานะ + prompt ที่ใช้จริง 1 บรรทัด
 * (ตัด 2 บรรทัด) · ขยาย = กินเต็มแถวของกริด โชว์ prompt เต็ม (view) หรือ editor (edit) ·
 * ขยายได้ทีละตัว (parent คุม `open`)
 */
export function AskAiProviderCard({
  item,
  draft,
  editing,
  open,
  onOpenChange,
  onChange,
}: AskAiProviderCardProps) {
  const t = useTranslations("askAi");
  const custom = draft.prompt.trim() !== "";
  const effectivePrompt = custom ? draft.prompt : item.default_prompt;
  const idPrefix = `ask-ai-${item.code}`;
  const statusId = `${idPrefix}-status`;
  const hintId = `${idPrefix}-hint`;

  return (
    <Collapsible
      open={open}
      onOpenChange={onOpenChange}
      // ยุบ = ช่องหนึ่งของกริด · ขยาย = กินเต็มแถว ให้ prompt มีที่อ่าน
      className={cn("min-w-0", open && "col-span-full")}
    >
      <div className="flex items-start gap-3">
        {/* h3 = กระโดดระหว่าง provider ด้วยปุ่มหัวข้อของ screen reader ได้ */}
        <h3 className="flex min-w-0 flex-1">
          <CollapsibleTrigger asChild>
            <button
              type="button"
              // โหมดแก้มี Switch ที่อ่านสถานะเองอยู่แล้ว
              aria-describedby={editing ? undefined : statusId}
              className="hover:bg-muted/60 focus-visible:ring-ring/50 -mx-2 -my-1 flex min-w-0 flex-1 items-start gap-2 rounded-md px-2 py-1 text-left outline-none focus-visible:ring-[3px]"
            >
              <ChevronRight
                aria-hidden
                className={cn(
                  "text-muted-foreground mt-0.5 size-4 shrink-0 transition-transform",
                  open && "rotate-90",
                )}
              />
              {item.icon_url ? (
                <img
                  src={item.icon_url}
                  alt=""
                  referrerPolicy="no-referrer"
                  className={cn(
                    "mt-0.5 size-4 shrink-0",
                    !draft.enabled && "opacity-40 grayscale",
                  )}
                />
              ) : (
                <ProviderIconMark
                  iconKey={item.icon_key}
                  className={cn(
                    "mt-0.5 size-4 shrink-0",
                    !draft.enabled && "opacity-40 grayscale",
                  )}
                />
              )}
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span
                    className={cn(
                      "text-xs font-medium",
                      !draft.enabled && "text-muted-foreground",
                    )}
                  >
                    {item.label}
                  </span>
                  <Badge
                    size="xs"
                    variant={custom ? "primary-light" : "invert-light"}
                    className={cn(!custom && "text-muted-foreground")}
                  >
                    {custom ? t("customized") : t("usingDefault")}
                  </Badge>
                </span>
                {!open && (
                  // ตัวอย่างเท่านั้น — prompt เต็มอยู่ในส่วนที่ขยาย ไม่ให้ screen reader อ่านทั้งก้อนเป็นชื่อปุ่ม
                  <span
                    aria-hidden
                    className="text-muted-foreground mt-0.5 line-clamp-2 text-xs"
                  >
                    {effectivePrompt.replace(/\s+/g, " ")}
                  </span>
                )}
              </span>
            </button>
          </CollapsibleTrigger>
        </h3>

        {editing ? (
          <Switch
            id={`${idPrefix}-enabled`}
            aria-label={`${item.label} — ${t("enabled")}`}
            checked={draft.enabled}
            onCheckedChange={(enabled) => onChange({ ...draft, enabled })}
            className="mt-0.5"
          />
        ) : (
          <span
            id={statusId}
            className={cn(
              "mt-0.5 flex shrink-0 items-center gap-1.5 text-xs",
              draft.enabled ? "text-success-ink" : "text-muted-foreground",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "size-1.5 rounded-full",
                draft.enabled ? "bg-success" : "bg-muted-foreground/50",
              )}
            />
            {draft.enabled ? t("on") : t("off")}
          </span>
        )}
      </div>

      <CollapsibleContent>
        {/* prompt ที่แก้เองกับค่ามาตรฐานวางเคียงกันเมื่อกว้างพอ จะได้เทียบกันบรรทัดต่อบรรทัด */}
        <div className="@container pt-2 pb-1 pl-6">
          <div
            className={cn("grid gap-x-5 gap-y-3", custom && "@3xl:grid-cols-2")}
          >
            {editing ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={`${idPrefix}-prompt`}
                    className="text-xs font-medium"
                  >
                    {t("promptLabel")}
                  </label>
                  {custom ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onChange({ ...draft, prompt: "" })}
                    >
                      {t("resetPrompt")}
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        onChange({ ...draft, prompt: item.default_prompt })
                      }
                    >
                      {t("startFromDefault")}
                    </Button>
                  )}
                </div>
                <Textarea
                  id={`${idPrefix}-prompt`}
                  aria-label={`${item.label} — ${t("promptLabel")}`}
                  aria-describedby={hintId}
                  value={draft.prompt}
                  maxLength={ASK_AI_PROMPT_MAX}
                  placeholder={t("promptPlaceholder")}
                  onChange={(e) =>
                    onChange({ ...draft, prompt: e.target.value })
                  }
                  // Textarea กลางเลือกข้อความทั้งหมดตอนโฟกัส — prompt ยาว กดผิดปุ่มเดียวหายทั้งก้อน
                  onFocus={(e) => {
                    const end = e.currentTarget.value.length;
                    e.currentTarget.setSelectionRange(end, end);
                  }}
                  className="min-h-28"
                />
                <p id={hintId} className="text-muted-foreground text-xs">
                  {/* ห้ามใส่ {items} ใน messages (ICU) จึงเขียนใน JSX ตรง ๆ */}
                  {t("promptHintPrefix")} <code>{"{items}"}</code>{" "}
                  {t("promptHintSuffix")}
                </p>
              </div>
            ) : (
              <PromptBlock
                provider={item.label}
                label={
                  custom ? t("customPromptLabel") : t("defaultPromptLabel")
                }
                text={effectivePrompt}
              />
            )}

            {/* แก้ prompt เองแล้ว → ยังเห็นค่ามาตรฐานไว้เทียบ */}
            {custom && (
              <PromptBlock
                provider={item.label}
                label={t("defaultPromptLabel")}
                text={item.default_prompt}
                muted
              />
            )}
          </div>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

function PromptBlock({
  provider,
  label,
  text,
  muted,
}: {
  readonly provider: string;
  readonly label: string;
  readonly text: string;
  readonly muted?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-muted-foreground text-xs font-medium">{label}</p>
      {/* prompt ยาวเลื่อนในกล่อง — tabIndex ให้เลื่อนด้วยคีย์บอร์ดได้ทุกเบราว์เซอร์ */}
      <pre
        role="region"
        aria-label={`${provider} — ${label}`}
        tabIndex={0}
        className={cn(
          "bg-muted focus-visible:ring-ring/50 max-h-64 overflow-y-auto rounded-md p-3 font-sans text-xs leading-relaxed break-words whitespace-pre-wrap outline-none focus-visible:ring-[3px]",
          muted && "text-muted-foreground",
        )}
      >
        {text}
      </pre>
    </div>
  );
}
