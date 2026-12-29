import { useState, type ReactNode, type Ref } from "react";
import { useNavigate } from "react-router";
import { useTranslations } from "use-intl";
import { Lock, X } from "lucide-react";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { HighlightText } from "@/components/ui/highlight-text";
import { dispatchPermissionDenied } from "@/components/permission-denied-dialog";
import {
  useVisibleModules,
  type ModuleWithAccess,
} from "@/hooks/use-visible-modules";
import { searchMenu } from "@/lib/menu-search";
import { cn } from "@/lib/utils";

interface MenuEntry {
  readonly node: ModuleWithAccess;
  /** หัวข้อที่ครอบอยู่ จากโมดูลลงมา — หน้าแรกของโมดูลเป็น [] */
  readonly parents: readonly ModuleWithAccess[];
}

/**
 * ทุกหน้าที่เมนูพาไปได้ รวมหน้าแรกของโมดูลและหัวข้อที่มีลูก — path ซ้ำกัน (หน้าแรก
 * ของ GL กับ glDashboard) เก็บตัวที่ลึกกว่าไว้ เพราะชื่อเจาะจงกว่า
 */
function collectEntries(modules: ModuleWithAccess[]): MenuEntry[] {
  const byPath = new Map<string, MenuEntry>();
  const walk = (node: ModuleWithAccess, parents: ModuleWithAccess[]) => {
    byPath.set(node.path, { node, parents });
    node.subModules?.forEach((child) => walk(child, [...parents, node]));
  };
  modules.forEach((module) => walk(module, []));
  return [...byPath.values()];
}

interface MenuSearchProps {
  /** เมนูปกติ — แสดงเมื่อยังไม่พิมพ์ พิมพ์แล้วผลลัพธ์แทนที่ */
  readonly children: ReactNode;
  /** เรียกหลังพาไปหน้าที่เลือกแล้ว (ปิดแผง/แผ่นเมนู) */
  readonly onNavigate?: () => void;
  /** ซ่อนช่องค้นและแสดงเมนูปกติเสมอ (sidebar ที่ย่อเหลือไอคอน) */
  readonly hidden?: boolean;
  readonly inputRef?: Ref<HTMLInputElement>;
  /** class ของกล่องค้นหา + ผลลัพธ์ */
  readonly className?: string;
}

/**
 * ช่องค้นหาเมนูข้ามทุกโมดูล ใช้ร่วมกันใน sidebar และแผงรายการแอป
 *
 * รายการที่ locked/denied ยังขึ้นในผลลัพธ์แบบจาง กดแล้วบอกเหตุผล — กติกาเดียวกับ
 * เมนูสองที่นั้น (ต่างจาก ⌘K ที่ตัดออก)
 */
export function MenuSearch({
  children,
  onNavigate,
  hidden = false,
  inputRef,
  className,
}: MenuSearchProps) {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const t = useTranslations("modules");
  const tn = useTranslations("navbar");
  const tc = useTranslations("common");
  const modules = useVisibleModules();

  const searching = !hidden && query.trim() !== "";
  const results = searching
    ? searchMenu(
        collectEntries(modules).map(({ node, parents }) => ({
          node,
          path: node.path,
          label: t(node.name),
          // Workflow มีลูกชื่อซ้ำกับหน้าเอกสาร (Purchase Request) — ต้องบอกเส้นทางเต็ม
          trail: parents.map((parent) => t(parent.name)).join(" › "),
        })),
        query,
      )
    : [];

  const select = (node: ModuleWithAccess) => {
    if (node.locked || node.denied) {
      dispatchPermissionDenied(
        node.permission,
        undefined,
        node.locked ? "license" : "permission",
      );
      return;
    }
    setQuery("");
    navigate(node.path);
    onNavigate?.();
  };

  return (
    <>
      {!hidden && (
        <Command
          shouldFilter={false}
          label={tn("findMenu")}
          className={cn(
            "h-auto shrink-0 rounded-none bg-transparent",
            searching && "min-h-0 flex-1 shrink",
            className,
          )}
          onKeyDown={(e) => {
            // Esc ครั้งแรกล้างคำค้น ครั้งถัดไปค่อยปิดแผง/แผ่นเมนูที่ครอบอยู่
            if (e.key === "Escape" && query) {
              e.preventDefault();
              e.stopPropagation();
              setQuery("");
            }
          }}
        >
          <div className="relative shrink-0">
            {/* placeholder ต้องไม่มีคำว่า "search" — ปุ่มลัด "/" หาช่องค้นของหน้าจาก
                placeholder (keyboard-shortcuts-dialog) และช่องนี้มาก่อนใน DOM */}
            <CommandInput
              ref={inputRef}
              value={query}
              onValueChange={setQuery}
              placeholder={tn("findMenu")}
              className="pr-6"
            />
            {query && (
              <button
                type="button"
                aria-label={tc("clearSearch")}
                onClick={() => setQuery("")}
                // cmdk ดัก Enter ที่ตัวครอบเพื่อเลือกผลลัพธ์ — ไม่กันไว้ปุ่มนี้กดด้วยคีย์บอร์ดไม่ได้
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.stopPropagation();
                }}
                className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 absolute inset-y-0 right-1 flex w-7 items-center justify-center rounded-md outline-none focus-visible:ring-2"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
          {searching && (
            <CommandList className="max-h-none min-h-0 flex-1 overscroll-contain p-1">
              <CommandEmpty className="text-muted-foreground px-3 py-6 text-center text-xs">
                {tn("noMenuFound")}
              </CommandEmpty>
              {results.map(({ node, path, label, trail }) => {
                const Icon = node.icon;
                return (
                  <CommandItem
                    key={path}
                    value={path}
                    onSelect={() => select(node)}
                    className="cursor-pointer"
                  >
                    <Icon
                      aria-hidden="true"
                      className={cn(
                        "text-muted-foreground",
                        (node.locked || node.denied) && "opacity-50",
                      )}
                    />
                    <span
                      className={cn(
                        "min-w-0 flex-1",
                        (node.locked || node.denied) && "opacity-50",
                      )}
                    >
                      <span className="block truncate" title={label}>
                        <HighlightText text={label} query={query} matchWords />
                      </span>
                      {trail && (
                        <span
                          className="text-muted-foreground text-micro block truncate"
                          title={trail}
                        >
                          <HighlightText
                            text={trail}
                            query={query}
                            matchWords
                          />
                        </span>
                      )}
                    </span>
                    {node.locked && (
                      <Lock className="size-3 opacity-70" aria-hidden="true" />
                    )}
                  </CommandItem>
                );
              })}
            </CommandList>
          )}
        </Command>
      )}
      {!searching && children}
    </>
  );
}
