import { useMemo } from "react";
import { useTranslations } from "use-intl";
import { PagedChecklist } from "@/components/lookup/paged-checklist";
import { useChartOfAccount } from "@/hooks/use-chart-of-account";
import { useEntitiesByIds } from "@/hooks/use-entities-by-ids";
import { parseAccountList, serializeAccountList } from "./config-account-list";
import type { ChartOfAccount } from "@/types/chart-of-accounts";

const accountLabel = (account: ChartOfAccount) =>
  `${account.code} · ${account.description_1}`;

/**
 * เลือกบัญชีหลายรายการจากผังบัญชี — โหมดดูแสดงรหัส · ชื่อ ของบัญชีที่เลือก
 * โหมดแก้เป็น checklist ค้นที่ server ใช้ `PagedChecklist` (ชื่อของค่าที่เลือกดึงตาม id)
 */
export function ConfigAccountListField({
  editing,
  value,
  onChange,
  id,
}: {
  readonly editing: boolean;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly id: string;
}) {
  const t = useTranslations("defaultSetting.config");
  const ids = useMemo(() => parseAccountList(value), [value]);
  const { items } = useEntitiesByIds<ChartOfAccount>({
    useListHook: useChartOfAccount,
    ids,
    enabled: !editing,
  });

  if (!editing) {
    if (ids.length === 0)
      return (
        <span className="text-muted-foreground text-xs">
          {t("accountListEmpty")}
        </span>
      );
    const byId = new Map(items.map((a) => [a.id, accountLabel(a)] as const));
    return (
      <ul className="text-foreground flex flex-col gap-0.5 text-xs font-medium">
        {ids.map((accountId) => (
          <li key={accountId}>{byId.get(accountId) ?? accountId}</li>
        ))}
      </ul>
    );
  }

  return (
    <div id={id}>
      <PagedChecklist<ChartOfAccount>
        useListHook={useChartOfAccount}
        getId={(a) => a.id}
        getLabel={accountLabel}
        value={ids}
        onChange={(next) => onChange(serializeAccountList(next))}
        maxHeight={220}
        searchPlaceholder={t("accountListSearch")}
        emptyMessage={
          <span className="text-muted-foreground text-xs">
            {t("accountListEmpty")}
          </span>
        }
        noResultMessage={
          <span className="text-muted-foreground text-xs">
            {t("accountListNoResult")}
          </span>
        }
      />
    </div>
  );
}
