import { useRef } from "react";
import { useTranslations } from "use-intl";
import {
  ClipboardList,
  FileText,
  ShoppingCart,
  PackageOpen,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useApprovalPending, useApprovalPendingSummary } from "./use-approval";
import { useDataGridState } from "@/hooks/use-data-grid-state";
import { useProfile } from "@/hooks/use-profile";
import { ErrorState } from "@/components/ui/error-state";
import { ListPageShell } from "@/components/share/list-page-shell";
import type { ApprovalPendingSummary } from "@/types/approval";
import ApprovalQueueList from "./approve-queue-list";
import { cn } from "@/lib/utils";
import SearchInput from "@/components/search-input";
import { SENDBACK_FILTER_CLAUSE } from "@/constant/last-action";

export default function ApprovalComponent() {
  const t = useTranslations("procurement.approval");
  const tc = useTranslations("common");
  const { dateFormat } = useProfile();

  const SUMMARY_CARDS: {
    key: keyof ApprovalPendingSummary;
    label: string;
    /** ป้ายสั้นเมื่อแถบเครื่องมือแคบ (มือถือ) — ชื่อเต็มยังอยู่ใน title / aria-label */
    shortLabel: string;
    icon: LucideIcon;
    // class เต็มเป็น string คงที่ — Tailwind สแกนเจอเฉพาะ class ที่เขียนครบในซอร์ส
    // เดิมประกอบเป็น `bg-${color}/10` ทำให้ PR / SR ไม่มีสีเลย
    iconClassName: string;
  }[] = [
    {
      key: "total",
      label: t("totalPending"),
      shortLabel: t("totalShort"),
      icon: ClipboardList,
      iconClassName: "bg-primary/10 text-primary",
    },
    {
      key: "pr",
      label: t("purchaseRequest"),
      shortLabel: t("pr"),
      icon: FileText,
      iconClassName: "bg-info/10 text-info-ink",
    },
    {
      key: "po",
      label: t("purchaseOrder"),
      shortLabel: t("po"),
      icon: ShoppingCart,
      iconClassName: "bg-warning/10 text-warning-ink",
    },
    {
      key: "sr",
      label: t("storeRequisition"),
      shortLabel: t("sr"),
      icon: PackageOpen,
      iconClassName: "bg-success/10 text-success-ink",
    },
  ];

  const { params, search, setSearch, filter, setFilter, tableConfig } =
    useDataGridState({
      defaultPerpage: 10,
      // ตรงกับ MY_PENDING_DEFAULT_SORT ของ backend (เอกสารที่รอนานสุดขึ้นก่อน)
      // ประกาศไว้ฝั่งนี้ด้วยเพื่อให้หัวคอลัมน์โชว์ลูกศรตั้งแต่เปิดหน้า และการคลิก
      // สลับ asc↔desc ได้ตลอด ไม่ตกไปอยู่สถานะ "ไม่เรียง" ที่มองไม่ออกว่าต่างกัน
      defaultSort: "doc_date:asc",
    });

  // filter ประกอบจากสองส่วนที่เลือกได้อิสระต่อกัน — ประเภทเอกสาร กับ "เฉพาะใบที่ถูก
  // ตีกลับ" · backend รวม clause ที่คั่นด้วย ";" เป็น AND
  const activeType = filter?.match(/doc_type:(\w+)/)?.[1] ?? "total";
  const sendBackOnly = !!filter?.includes(SENDBACK_FILTER_CLAUSE);

  const applyFilter = (type: string, sendBack: boolean) => {
    setFilter(
      [
        type === "total" ? "" : `doc_type:${type}`,
        sendBack ? SENDBACK_FILTER_CLAUSE : "",
      ]
        .filter(Boolean)
        .join(";"),
    );
  };

  const handleCardClick = (key: keyof ApprovalPendingSummary) => {
    applyFilter(key, sendBackOnly);
  };

  const { data, isLoading, isPlaceholderData, error, refetch } =
    useApprovalPending(params);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const { data: summary, isLoading: summaryLoading } =
    useApprovalPendingSummary();
  // endpoint สรุปนับแค่ตามประเภท — จำนวนใบที่ถูกตีกลับจึงอ่านจาก paginate.total
  // ของรายการที่กรองแล้ว (perpage 1 พอ ไม่ได้ใช้แถว) · อยู่ใต้ query key เดียวกับ
  // รายการ จึงถูก invalidate พร้อมกันเมื่ออนุมัติหรือตีกลับ
  const { data: sendBackData } = useApprovalPending({
    page: 1,
    perpage: 1,
    filter: SENDBACK_FILTER_CLAUSE,
  });
  const sendBackCount = sendBackData?.paginate.total ?? 0;

  const items = data?.data ?? [];
  // จำนวนจริงของรายการที่เข้าเงื่อนไข มาจาก backend ที่กรองและแบ่งหน้าให้แล้ว
  // เดิมต้องเดาจากการ์ดสรุปหรือ items.length เพราะรายการไม่ได้ถูกแบ่งหน้าจริง
  const totalRecords = data?.paginate.total ?? 0;

  // ผลเดิมว่างแล้วกำลังโหลดชุดใหม่ — โชว์ skeleton ไม่ใช่ข้อความว่างของเงื่อนไขเก่า
  const showSkeleton = isLoading || (isPlaceholderData && items.length === 0);
  const hasFilters = !!(search || filter);

  const clearFilters = () => {
    // ปุ่มล้างหายไปพร้อมข้อความว่าง — พาโฟกัสไปช่องค้นหา (แบบเดียวกับปุ่มล้างในช่องค้น)
    toolbarRef.current?.querySelector("input")?.focus();
    setSearch("");
    setFilter("");
  };

  // ว่างระหว่างโหลด แล้วค่อยใส่ผล screen reader จึงอ่านทุกครั้งที่กรอง แม้จำนวนเท่าเดิม
  const resultStatus = (() => {
    if (isLoading || isPlaceholderData) return "";
    if (totalRecords > 0) return t("resultCount", { count: totalRecords });
    return hasFilters ? t("noMatch") : t("noPendingApprovals");
  })();

  if (error) return <ErrorState error={error} onRetry={() => refetch()} />;

  return (
    <ListPageShell
      title={t("title")}
      description={t("desc")}
      // ไม่ใช้ ListToolbar — หน้านี้ไม่มีฟิลด์ให้กรอง ปุ่ม Filter กับ saved view จึง
      // เปิดมาเจอแค่ของว่าง ตัวกรองจริงคือชิปประเภท/ตีกลับ วางแถวเดียวกับช่องค้น
      // (ชิปซ้ายเป็นตัวหลัก ช่องค้นชิดขวา) · ค้นหาและ filter ทำที่ SQL ทั้งคู่ ใช้ร่วมกันได้
      // มือถือ (แถบแคบกว่า 896px): ชิปใช้ป้ายสั้น (ทั้งหมด / PR / PO / SR) ได้สองแถว
      // แทนห้าแถว (ป้ายเต็มภาษาไทยยาวจนชิปละบรรทัด กิน ~230px ก่อนถึงรายการ) ·
      // แคบกว่า 672px ช่องค้นลงบรรทัดใหม่เต็มความกว้าง — ตัดสินจากความกว้างแถบเอง
      toolbar={
        <div ref={toolbarRef} className="@container/approval-toolbar">
          <div className="flex flex-col gap-2 @2xl/approval-toolbar:flex-row @2xl/approval-toolbar:flex-wrap @2xl/approval-toolbar:items-center @2xl/approval-toolbar:justify-between">
            {/* แถบกรองตามประเภท — ตัวเลขคือจำนวนที่รอ คลิกเพื่อกรองตาราง */}
            <div
              className="flex flex-wrap items-center gap-2"
              role="group"
              aria-label={tc("filter")}
            >
              {SUMMARY_CARDS.map((card) => {
                const Icon = card.icon;
                if (summaryLoading) {
                  return (
                    <Skeleton
                      key={card.key}
                      className="h-8 w-20 rounded-md @4xl/approval-toolbar:w-40"
                    />
                  );
                }
                const active = activeType === card.key;
                return (
                  <button
                    type="button"
                    key={card.key}
                    className={cn(
                      "bg-card flex h-8 cursor-pointer items-center gap-2 rounded-md border pr-3 pl-1.5 text-left transition-colors",
                      active
                        ? "border-primary ring-primary ring-1"
                        : "hover:bg-accent",
                    )}
                    onClick={() => handleCardClick(card.key)}
                    aria-pressed={active}
                    title={card.label}
                  >
                    <span
                      className={cn(
                        "flex size-6 items-center justify-center rounded",
                        card.iconClassName,
                      )}
                    >
                      <Icon className="size-3.5" />
                    </span>
                    <span
                      className={cn(
                        "text-xs",
                        active ? "text-foreground" : "text-muted-foreground",
                      )}
                    >
                      <span className="@4xl/approval-toolbar:hidden">
                        {card.shortLabel}
                      </span>
                      <span className="sr-only @4xl/approval-toolbar:not-sr-only">
                        {card.label}
                      </span>
                    </span>
                    <span className="text-xs font-semibold tabular-nums">
                      {summary?.[card.key] ?? 0}
                    </span>
                  </button>
                );
              })}

              <span
                aria-hidden
                className="bg-border mx-1 hidden h-6 w-px self-center @4xl/approval-toolbar:block"
              />

              {/* ใบที่ถูกตีกลับมาหาฉัน — ใช้ร่วมกับตัวกรองประเภทได้ (เช่น PO ที่ถูกตีกลับ)
                ไฮไลต์เฉพาะตัวเลขเมื่อมีค้าง เพราะเป็นงานที่ต้องรีบแก้ก่อนใบใหม่ */}
              <button
                type="button"
                className={cn(
                  "bg-card flex h-8 cursor-pointer items-center gap-2 rounded-md border pr-3 pl-1.5 text-left transition-colors",
                  sendBackOnly
                    ? "border-primary ring-primary ring-1"
                    : "hover:bg-accent",
                )}
                onClick={() => applyFilter(activeType, !sendBackOnly)}
                aria-pressed={sendBackOnly}
              >
                <span className="bg-muted text-muted-foreground flex size-6 items-center justify-center rounded">
                  <Undo2 className="size-3.5" />
                </span>
                <span
                  className={cn(
                    "text-xs",
                    sendBackOnly ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {tc("sendBack")}
                </span>
                <span
                  className={cn(
                    "text-xs font-semibold tabular-nums",
                    sendBackCount > 0 && "text-destructive",
                  )}
                >
                  {sendBackCount}
                </span>
              </button>
            </div>
            {/* แถบกว้าง: ยืดเต็มที่เหลือข้างชิป (กว้างสุด max-w-xs) ชิดขวา — ความกว้างตายตัว
              ของ SearchInput (xl 380px) ดันตัวเองลงบรรทัดใหม่บนจอ laptop · แถบแคบ: เต็มบรรทัด
              ([&>div]:w-full = กล่องนอกของ SearchInput ที่ปกติกว้างเท่าเนื้อหา) */}
            <div className="w-full @2xl/approval-toolbar:ml-auto @2xl/approval-toolbar:w-auto @2xl/approval-toolbar:max-w-xs @2xl/approval-toolbar:min-w-48 @2xl/approval-toolbar:flex-1 [&>div]:w-full">
              <SearchInput
                defaultValue={search}
                onSearch={setSearch}
                containerClassName="w-full"
              />
            </div>
          </div>
        </div>
      }
    >
      <p role="status" className="sr-only">
        {resultStatus}
      </p>
      <ApprovalQueueList
        items={items}
        totalRecords={totalRecords}
        isLoading={showSkeleton}
        isRefreshing={isPlaceholderData}
        dateFormat={dateFormat}
        params={params}
        tableConfig={tableConfig}
        onClearFilters={hasFilters ? clearFilters : undefined}
      />
    </ListPageShell>
  );
}
