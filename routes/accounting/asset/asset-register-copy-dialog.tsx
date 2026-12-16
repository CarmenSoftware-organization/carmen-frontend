import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useNavigate } from "react-router";
import { useTranslations } from "use-intl";
import { toast } from "sonner";
import { LookupAssetDepartment } from "@/components/lookup/lookup-asset-department";
import { LookupAssetLocation } from "@/components/lookup/lookup-asset-location";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ASSET_REGISTER_PATH } from "./asset-register-model";
import {
  ASSET_REGISTER_MAX_COPIES,
  useCopyAssetRegister,
} from "./use-asset-register";

interface CopyRow {
  readonly key: number;
  readonly locationId: string | null;
  readonly departmentId: string | null;
  readonly holderName: string;
}

/** ค่าตั้งต้นของแถวแรก — ดึงจากใบต้นฉบับ */
export interface AssetRegisterCopySource {
  readonly id: string;
  readonly code: string;
  readonly locationId: string | null;
  readonly departmentId: string | null;
  readonly holderName: string;
}

/**
 * Dialog Copy ใบ Register — ตารางแถวปลายทาง (สูงสุด 50) แต่ละแถวเลือก Asset Location / Department / ผู้ถือครอง
 * ใบใหม่ทุกใบเป็นฉบับร่าง backend สร้างทั้งหมดใน transaction เดียว สำเร็จแล้วพาไปหน้ารายการ
 */
export function AssetRegisterCopyDialog({
  open,
  onOpenChange,
  source,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly source: AssetRegisterCopySource;
}) {
  const t = useTranslations("accounting.assetRegister");
  const tc = useTranslations("common");
  const navigate = useNavigate();
  const copy = useCopyAssetRegister();
  const [nextKey, setNextKey] = useState(1);
  const [rows, setRows] = useState<readonly CopyRow[]>(() => [
    firstRow(source),
  ]);

  const complete = rows.every((row) => row.locationId && row.departmentId);
  const patch = (key: number, change: Partial<CopyRow>) =>
    setRows((previous) =>
      previous.map((row) => (row.key === key ? { ...row, ...change } : row)),
    );

  function handleOpenChange(next: boolean) {
    if (copy.isPending) return;
    if (next) {
      setRows([firstRow(source)]);
      setNextKey(1);
    }
    onOpenChange(next);
  }

  function addRow() {
    setRows((previous) => [...previous, { ...firstRow(source), key: nextKey }]);
    setNextKey((key) => key + 1);
  }

  function submit() {
    copy.mutate(
      {
        id: source.id,
        copies: rows.map((row) => ({
          asset_location_id: row.locationId!,
          asset_department_id: row.departmentId!,
          holder_name: row.holderName.trim() || null,
        })),
      },
      {
        onSuccess: (response) => {
          toast.success(
            t("copied", { count: response?.data?.length ?? rows.length }),
          );
          onOpenChange(false);
          navigate(ASSET_REGISTER_PATH);
        },
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>{t("copyTitle", { number: source.code })}</DialogTitle>
          <DialogDescription>{t("copyHint")}</DialogDescription>
        </DialogHeader>
        <div className="max-h-[60vh] overflow-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-muted-foreground text-left text-xs">
                <th className="w-8 pb-1 font-medium">#</th>
                <th className="pb-1 font-medium">{t("assetLocation")}</th>
                <th className="pb-1 font-medium">{t("assetDepartment")}</th>
                <th className="pb-1 font-medium">{t("holder")}</th>
                <th className="w-10 pb-1" />
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={row.key} className="align-top">
                  <td className="text-muted-foreground py-1 pr-2 text-xs">
                    {index + 1}
                  </td>
                  <td className="py-1 pr-2">
                    <LookupAssetLocation
                      modal
                      value={row.locationId}
                      onValueChange={(id) => patch(row.key, { locationId: id })}
                    />
                  </td>
                  <td className="py-1 pr-2">
                    <LookupAssetDepartment
                      modal
                      value={row.departmentId}
                      onValueChange={(id) =>
                        patch(row.key, { departmentId: id })
                      }
                    />
                  </td>
                  <td className="py-1 pr-2">
                    <Input
                      value={row.holderName}
                      maxLength={200}
                      aria-label={t("holder")}
                      onChange={(event) =>
                        patch(row.key, { holderName: event.target.value })
                      }
                    />
                  </td>
                  <td className="py-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={rows.length === 1 || copy.isPending}
                      aria-label={t("copyRemoveRow")}
                      onClick={() =>
                        setRows((previous) =>
                          previous.filter((item) => item.key !== row.key),
                        )
                      }
                    >
                      <Trash2 />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={
              rows.length >= ASSET_REGISTER_MAX_COPIES || copy.isPending
            }
            onClick={addRow}
          >
            <Plus />
            {t("copyAddRow")}
          </Button>
          <span className="text-muted-foreground text-xs">
            {t("copyCount", {
              count: rows.length,
              max: ASSET_REGISTER_MAX_COPIES,
            })}
          </span>
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={copy.isPending}
            onClick={() => handleOpenChange(false)}
          >
            {tc("cancel")}
          </Button>
          <Button
            type="button"
            disabled={copy.isPending || !complete}
            onClick={submit}
          >
            {t("copyConfirm", { count: rows.length })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function firstRow(source: AssetRegisterCopySource): CopyRow {
  return {
    key: 0,
    locationId: source.locationId,
    departmentId: source.departmentId,
    holderName: source.holderName,
  };
}
