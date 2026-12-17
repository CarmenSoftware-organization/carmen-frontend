"use no memo";

import { useMemo, useRef, useState } from "react";
import { Check } from "lucide-react";
import {
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table";
import { toast } from "sonner";
import { useTranslations } from "use-intl";
import { LookupAssetLocation } from "@/components/lookup/lookup-asset-location";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DataGrid,
  DataGridContainer,
} from "@/components/ui/data-grid/data-grid";
import { DataGridTable } from "@/components/ui/data-grid/data-grid-table";
import { FieldInput } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useProfile } from "@/hooks/use-profile";
import { formatDate } from "@/lib/date-utils";
import { cn } from "@/lib/utils";
import {
  ASSET_COUNT_RESULTS,
  RESULT_BADGE,
  type AssetCount,
  type AssetCountLine,
  type AssetCountResult,
} from "./asset-count-model";
import {
  useSetAssetCountResults,
  type AssetCountResultLine,
} from "./use-asset-count";

type Filter = "all" | AssetCountResult;
const FILTERS: readonly Filter[] = ["all", ...ASSET_COUNT_RESULTS];

/** ช่องหมายเหตุ — บันทึกเมื่อออกจากช่อง (blur) และค่าเปลี่ยนจริงเท่านั้น */
function NoteCell({
  value,
  disabled,
  onCommit,
}: {
  readonly value: string | null;
  readonly disabled: boolean;
  readonly onCommit: (note: string | null) => void;
}) {
  const [text, setText] = useState(value ?? "");
  return (
    <FieldInput
      value={text}
      disabled={disabled}
      maxLength={255}
      className="min-w-40"
      onChange={(event) => setText(event.target.value)}
      onBlur={() => {
        const next = text.trim() || null;
        if (next !== (value ?? null)) onCommit(next);
      }}
    />
  );
}

/**
 * ตารางบรรทัดของใบนับ — ทุกการแก้บันทึกทันทีผ่าน `setResults` (ไม่มีปุ่ม Save)
 * ทุกครั้งต้องส่ง `note` ปัจจุบันของบรรทัดไปด้วย เพราะ backend เขียนทับเป็น null เมื่อไม่ส่ง
 * wrong_location ที่ยังไม่เลือกสถานที่ถูกเก็บในหน้านี้ ยังไม่ยิง API จนกว่าจะเลือก
 */
export function AssetCountLines({
  count,
  editable,
}: {
  readonly count: AssetCount;
  readonly editable: boolean;
}) {
  const t = useTranslations("accounting.assetCount");
  const { dateFormat } = useProfile();
  const setResults = useSetAssetCountResults();
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [awaitingLocation, setAwaitingLocation] = useState<ReadonlySet<string>>(
    new Set(),
  );
  // setResults เพิ่ม doc_version ทุกครั้ง · เก็บค่าล่าสุดจากคำตอบไว้ใช้ก่อน refetch เสร็จ
  const latestVersion = useRef(count.doc_version);
  const lines = useMemo(() => count.lines ?? [], [count.lines]);
  const pending = setResults.isPending;
  const readOnly = !editable;

  const counts = useMemo(() => {
    const tally: Record<Filter, number> = {
      all: lines.length,
      pending: 0,
      matched: 0,
      wrong_location: 0,
      not_found: 0,
    };
    for (const line of lines) tally[line.result] += 1;
    return tally;
  }, [lines]);

  const rows = useMemo(
    () =>
      filter === "all" ? lines : lines.filter((line) => line.result === filter),
    [lines, filter],
  );

  function save(
    changes: readonly AssetCountResultLine[],
    onSuccess?: () => void,
  ) {
    if (readOnly || changes.length === 0) return;
    setResults.mutate(
      {
        id: count.id,
        doc_version: Math.max(latestVersion.current, count.doc_version),
        lines: [...changes],
      },
      {
        onSuccess: (response) => {
          latestVersion.current = Math.max(
            latestVersion.current,
            response.data.doc_version,
          );
          onSuccess?.();
        },
      },
    );
  }

  const setWaiting = (lineId: string, waiting: boolean) =>
    setAwaitingLocation((current) => {
      const next = new Set(current);
      if (waiting) next.add(lineId);
      else next.delete(lineId);
      return next;
    });

  function changeResult(line: AssetCountLine, result: AssetCountResult) {
    if (result === "wrong_location") {
      // ใช้สถานที่ที่บันทึกไว้เดิมได้ ไม่งั้นรอผู้ใช้เลือกก่อนค่อยยิง API
      if (line.verified_location_id) {
        setWaiting(line.id, false);
        save([
          {
            line_id: line.id,
            result,
            verified_location_id: line.verified_location_id,
            note: line.note,
          },
        ]);
      } else setWaiting(line.id, true);
      return;
    }
    setWaiting(line.id, false);
    if (result === line.result) return;
    save([{ line_id: line.id, result, note: line.note }]);
  }

  function changeLocation(line: AssetCountLine, locationId: string | null) {
    if (!locationId) return;
    save(
      [
        {
          line_id: line.id,
          result: "wrong_location",
          verified_location_id: locationId,
          note: line.note,
        },
      ],
      () => setWaiting(line.id, false),
    );
  }

  function markMatched() {
    const targets = lines.filter(
      (line) => selected.has(line.id) && line.result !== "matched",
    );
    save(
      targets.map((line) => ({
        line_id: line.id,
        result: "matched" as const,
        note: line.note,
      })),
      () => {
        toast.success(t("markedMatched", { count: targets.length }));
        setSelected(new Set());
        setAwaitingLocation(new Set());
      },
    );
  }

  const allShownSelected =
    rows.length > 0 && rows.every((line) => selected.has(line.id));
  const someShownSelected = rows.some((line) => selected.has(line.id));

  const columns = useMemo<ColumnDef<AssetCountLine>[]>(() => {
    const cols: ColumnDef<AssetCountLine>[] = [];
    if (editable)
      cols.push({
        id: "select",
        header: () => (
          <Checkbox
            checked={
              allShownSelected
                ? true
                : someShownSelected
                  ? "indeterminate"
                  : false
            }
            onCheckedChange={(value) =>
              setSelected((current) => {
                const next = new Set(current);
                for (const line of rows)
                  if (value === true) next.add(line.id);
                  else next.delete(line.id);
                return next;
              })
            }
            aria-label={t("selectAll")}
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={selected.has(row.original.id)}
            onCheckedChange={(value) =>
              setSelected((current) => {
                const next = new Set(current);
                if (value === true) next.add(row.original.id);
                else next.delete(row.original.id);
                return next;
              })
            }
            aria-label={`${t("selectRow")} ${row.original.asset_no}`}
          />
        ),
      });
    cols.push(
      {
        id: "asset_no",
        header: t("columns.assetNo"),
        cell: ({ row }) => (
          <span className="font-medium break-all">
            {row.original.asset_no}
            {row.original.added_by_scan && (
              <span className="text-muted-foreground ml-1.5 text-xs font-normal">
                {t("addedByScan")}
              </span>
            )}
          </span>
        ),
      },
      {
        id: "name",
        header: t("columns.name"),
        cell: ({ row }) => (
          <span className="block max-w-56 truncate" title={row.original.name}>
            {row.original.name}
          </span>
        ),
      },
      {
        id: "expected_location",
        header: t("columns.expectedLocation"),
        cell: ({ row }) => row.original.expected_location_name || "—",
      },
      {
        id: "result",
        header: t("columns.result"),
        cell: ({ row }) => {
          const line = row.original;
          const shown: AssetCountResult = awaitingLocation.has(line.id)
            ? "wrong_location"
            : line.result;
          if (readOnly)
            return (
              <span
                className={cn(
                  "inline-block rounded-md px-2 py-0.5 text-xs",
                  RESULT_BADGE[shown],
                )}
              >
                {t(`resultLabels.${shown}`)}
              </span>
            );
          return (
            <Select
              value={shown}
              disabled={pending}
              onValueChange={(value) =>
                changeResult(line, value as AssetCountResult)
              }
            >
              <SelectTrigger size="xs" className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ASSET_COUNT_RESULTS.map((value) => (
                  <SelectItem key={value} value={value}>
                    {t(`resultLabels.${value}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          );
        },
      },
      {
        id: "verified_location",
        header: t("columns.verifiedLocation"),
        cell: ({ row }) => {
          const line = row.original;
          const isWrong =
            awaitingLocation.has(line.id) || line.result === "wrong_location";
          if (!isWrong) return "—";
          if (readOnly) return line.verified_location_name || "—";
          return (
            <div className="min-w-48">
              <LookupAssetLocation
                size="xs"
                modal
                allowDeselect={false}
                disabled={pending}
                value={line.verified_location_id}
                defaultLabel={line.verified_location_name ?? undefined}
                onValueChange={(id) => changeLocation(line, id)}
              />
              {awaitingLocation.has(line.id) && (
                <p className="text-warning-ink mt-0.5 text-xs">
                  {t("locationPending")}
                </p>
              )}
            </div>
          );
        },
      },
      {
        id: "note",
        header: t("columns.note"),
        cell: ({ row }) => {
          const line = row.original;
          if (readOnly)
            return <span className="break-words">{line.note || "—"}</span>;
          return (
            <NoteCell
              key={`${line.id}:${line.note ?? ""}`}
              value={line.note}
              disabled={pending || awaitingLocation.has(line.id)}
              onCommit={(note) =>
                save([
                  {
                    line_id: line.id,
                    result: line.result,
                    verified_location_id:
                      line.result === "wrong_location"
                        ? line.verified_location_id
                        : undefined,
                    note,
                  },
                ])
              }
            />
          );
        },
      },
      {
        id: "counted_at",
        header: t("columns.countedAt"),
        cell: ({ row }) =>
          row.original.counted_at
            ? formatDate(row.original.counted_at, dateFormat)
            : "—",
      },
    );
    return cols;
    // save/changeResult/changeLocation อ่านค่าจาก closure ล่าสุดของ props/state ที่อยู่ใน deps
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    editable,
    readOnly,
    rows,
    selected,
    awaitingLocation,
    pending,
    allShownSelected,
    someShownSelected,
    dateFormat,
    count.doc_version,
    t,
  ]);

  const gridColumns = useMemo(
    () =>
      columns.map((column) => ({
        ...column,
        meta: {
          ...column.meta,
          headerClassName: `whitespace-nowrap ${column.meta?.headerClassName ?? ""}`,
        },
      })),
    [columns],
  );
  const table = useReactTable({
    data: rows,
    columns: gridColumns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((value) => (
          <Button
            key={value}
            type="button"
            size="sm"
            variant={filter === value ? "secondary" : "outline"}
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
          >
            {value === "all" ? t("filterAll") : t(`resultLabels.${value}`)}
            <span className="text-muted-foreground tabular-nums">
              {counts[value]}
            </span>
          </Button>
        ))}
        {editable && selected.size > 0 && (
          <div className="ml-auto flex items-center gap-2">
            <span className="text-muted-foreground text-xs">
              {t("selectedCount", { count: selected.size })}
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={markMatched}
            >
              <Check />
              {t("markMatched")}
            </Button>
          </div>
        )}
      </div>
      <DataGrid
        table={table}
        recordCount={rows.length}
        emptyMessage={lines.length === 0 ? t("noLines") : t("noLinesFiltered")}
        tableLayout={{
          width: "auto",
          dense: false,
          rowBorder: true,
          cellBorder: false,
          rowClamp: false,
          checkbox: true,
        }}
      >
        <DataGridContainer border={false} scroll>
          <DataGridTable />
        </DataGridContainer>
      </DataGrid>
    </div>
  );
}
