import React, { useMemo, useState } from "react";
import { useTranslations } from "use-intl";
import { useDataGrid } from "@/components/ui/data-grid/data-grid";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ChevronsLeftIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsRightIcon,
  type LucideIcon,
} from "lucide-react";

interface DataGridPaginationProps {
  sizes?: number[];
  className?: string;
  siblings?: number;
}

/**
 * คำนวณรายการเลขหน้าสำหรับแสดง pagination
 *
 * คืน array ของ page index พร้อม marker `"ellipsis-start"` / `"ellipsis-end"`
 * เมื่อจำนวนหน้ามากกว่าจำนวน slot ที่แสดงได้ (`siblings*2 + 5`) เพื่อลด
 * ความยาวของแถวเลขหน้า รักษา first/last page เสมอ
 *
 * @param pageIndex - index ของหน้าปัจจุบัน (0-based)
 * @param pageCount - จำนวนหน้าทั้งหมด
 * @param siblings - จำนวนเลขหน้าข้างเคียง current page
 * @returns Array ของ page index หรือ ellipsis marker
 * @example
 * ```ts
 * buildPageRange(5, 20, 1); // [0, "ellipsis-start", 4, 5, 6, "ellipsis-end", 19]
 * ```
 */
function buildPageRange(
  pageIndex: number,
  pageCount: number,
  siblings: number,
): (number | "ellipsis-start" | "ellipsis-end")[] {
  const totalSlots = siblings * 2 + 5;
  if (pageCount <= totalSlots) {
    return Array.from({ length: pageCount }, (_, i) => i);
  }

  const leftSibling = Math.max(pageIndex - siblings, 1);
  const rightSibling = Math.min(pageIndex + siblings, pageCount - 2);

  const showLeftEllipsis = leftSibling > 1;
  const showRightEllipsis = rightSibling < pageCount - 2;

  const pages: (number | "ellipsis-start" | "ellipsis-end")[] = [0];

  if (showLeftEllipsis) {
    pages.push("ellipsis-start");
  } else {
    for (let i = 1; i < leftSibling; i++) pages.push(i);
  }

  for (let i = leftSibling; i <= rightSibling; i++) pages.push(i);

  if (showRightEllipsis) {
    pages.push("ellipsis-end");
  } else {
    for (let i = rightSibling + 1; i < pageCount - 1; i++) pages.push(i);
  }

  if (pageCount > 1) pages.push(pageCount - 1);

  return pages;
}

interface PageStepButtonProps {
  label: string;
  icon: LucideIcon;
  /** อยู่สุดทางแล้ว (หน้าแรก/หน้าสุดท้าย) — กดไม่ได้ */
  atEdge: boolean;
  onClick: () => void;
}

/**
 * ปุ่มเลื่อนหน้า — สุดทางแล้วใช้ `aria-disabled` แทน `disabled`
 *
 * กด "หน้าถัดไป" จนถึงหน้าสุดท้าย ปุ่มที่โฟกัสอยู่จะถูกปิด ถ้าใช้ `disabled` จริง browser
 * ทิ้งโฟกัสไปต้นหน้า · `tabIndex=-1` ให้ Tab ข้ามปุ่มที่สุดทางเหมือนเดิม โดยไม่ดึงโฟกัส
 * ออกจากปุ่มที่เพิ่งกด · จางเฉพาะไอคอน ไม่ใช่ทั้งปุ่ม กรอบโฟกัสจึงยังชัด
 */
function PageStepButton({
  label,
  icon: Icon,
  atEdge,
  onClick,
}: PageStepButtonProps) {
  return (
    <Button
      type="button"
      size="icon-sm"
      variant="outline"
      className="border-border/40 aria-disabled:bg-muted aria-disabled:text-muted-foreground size-6 aria-disabled:pointer-events-none aria-disabled:[&_svg]:opacity-50"
      onClick={atEdge ? undefined : onClick}
      aria-disabled={atEdge || undefined}
      tabIndex={atEdge ? -1 : undefined}
      aria-label={label}
    >
      <Icon className="size-3" aria-hidden="true" />
    </Button>
  );
}

function DataGridPagination({
  sizes = [5, 10, 25, 50, 100],
  className,
  siblings = 1,
}: DataGridPaginationProps): React.JSX.Element {
  // "use no memo" opts out of React Compiler's automatic memoization.
  // The TanStack `table` instance is referentially stable but internally
  // mutable, so the compiler would freeze derived reads like
  // `table.getState().pagination.pageIndex` at their first value — leaving the
  // active page / "showing X–Y" stale after a page change. Same reason
  // `use-config-table.ts` opts out.
  "use no memo";

  const { table, recordCount: currentCount, isLoading } = useDataGrid();
  const t = useTranslations("pagination");

  const pageIndex = table.getState().pagination.pageIndex;
  const pageSize = table.getState().pagination.pageSize;
  const currentPages = table.getPageCount();

  // ระหว่างโหลด หน้ารายการส่วนใหญ่ส่งจำนวนมาเป็น 0 — ถ้าถอดแถบนี้ไปโชว์ skeleton โฟกัสของปุ่ม
  // ที่เพิ่งกดหลุดไปต้นหน้า จึงคงแถบเดิมด้วยจำนวนล่าสุดไว้จนข้อมูลใหม่มา
  const [settled, setSettled] = useState({ count: 0, pages: 0 });
  if (
    !isLoading &&
    (settled.count !== currentCount || settled.pages !== currentPages)
  ) {
    setSettled({ count: currentCount, pages: currentPages });
  }
  const recordCount = isLoading ? settled.count : currentCount;
  const pageCount = isLoading ? settled.pages : currentPages;

  // ระหว่างโหลด table ยังรู้ว่ามี 0 หน้า — setPageIndex จะบีบกลับไปหน้าแรก จึงไม่รับการกด
  const goTo = (page: number) => {
    if (!isLoading) table.setPageIndex(page);
  };
  const atFirst = pageIndex <= 0;
  const atLast = pageIndex >= pageCount - 1;
  const from = pageIndex * pageSize + 1;
  const to = Math.min((pageIndex + 1) * pageSize, recordCount);

  const pages = useMemo(
    () => buildPageRange(pageIndex, pageCount, siblings),
    [pageIndex, pageCount, siblings],
  );

  if (!isLoading && recordCount <= 0) return <></>;

  if (isLoading && recordCount <= 0) {
    return (
      <div
        className={cn(
          "border-border/50 bg-muted/10 flex items-center justify-between border-t px-3 py-1.5",
          className,
        )}
      >
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-6 w-44" />
      </div>
    );
  }

  return (
    <div
      data-slot="data-grid-pagination"
      role="navigation"
      aria-label={t("label")}
      aria-busy={isLoading || undefined}
      className={cn(
        "border-border/50 bg-muted/10 flex flex-col items-center gap-2 border-t px-3 py-1.5 transition-opacity motion-reduce:transition-none sm:flex-row sm:justify-between",
        isLoading && "opacity-60",
        className,
      )}
    >
      {/* Left: record info + rows per page */}
      <div className="flex items-center gap-3">
        <p className="text-muted-foreground text-xs tabular-nums">
          {t("showing")}{" "}
          <span className="text-foreground font-semibold">
            {from}–{to}
          </span>{" "}
          {t("of")}{" "}
          <span className="text-foreground font-semibold">{recordCount}</span>
        </p>

        <span className="bg-border hidden h-3.5 w-px sm:block" />

        <div className="flex items-center gap-1.5">
          <label
            htmlFor="page-size-select"
            className="text-muted-foreground text-xs"
          >
            {t("rows")}
          </label>
          <Select
            value={`${pageSize}`}
            onValueChange={(v) => table.setPageSize(Number(v))}
          >
            <SelectTrigger
              id="page-size-select"
              className="h-6 w-fit text-xs font-semibold"
              size="sm"
              aria-label={t("rowsPerPage")}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent side="top" className="min-w-14">
              {sizes.map((size) => (
                <SelectItem key={size} value={`${size}`} className="text-xs">
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Right: page navigation */}
      {pageCount > 1 && (
        <div className="flex items-center gap-1">
          <PageStepButton
            label={t("firstPage")}
            icon={ChevronsLeftIcon}
            atEdge={atFirst}
            onClick={() => goTo(0)}
          />

          <PageStepButton
            label={t("previousPage")}
            icon={ChevronLeftIcon}
            atEdge={atFirst}
            onClick={() => goTo(pageIndex - 1)}
          />

          <div className="flex items-center gap-1">
            {pages.map((page) => {
              if (page === "ellipsis-start" || page === "ellipsis-end") {
                return (
                  <span
                    key={page}
                    className="text-muted-foreground flex h-6 min-w-6 items-center justify-center px-1 text-xs select-none"
                    aria-hidden="true"
                  >
                    ···
                  </span>
                );
              }

              const isActive = page === pageIndex;
              return (
                <button
                  key={page}
                  type="button"
                  className={cn(
                    "inline-flex h-6 min-w-6 cursor-pointer items-center justify-center rounded px-1.5 text-xs font-semibold transition-all duration-150",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                  aria-current={isActive ? "page" : undefined}
                  aria-label={t("page", { page: page + 1 })}
                  onClick={() => goTo(page)}
                >
                  {page + 1}
                </button>
              );
            })}
          </div>

          <PageStepButton
            label={t("nextPage")}
            icon={ChevronRightIcon}
            atEdge={atLast}
            onClick={() => goTo(pageIndex + 1)}
          />

          <PageStepButton
            label={t("lastPage")}
            icon={ChevronsRightIcon}
            atEdge={atLast}
            onClick={() => goTo(pageCount - 1)}
          />
        </div>
      )}

      <div aria-live="polite" className="sr-only">
        {!isLoading &&
          t("status", {
            page: pageIndex + 1,
            total: pageCount,
            count: table.getRowModel().rows.length,
          })}
      </div>
    </div>
  );
}

export { DataGridPagination, type DataGridPaginationProps };
