import { useLocation } from "react-router";
import { useTranslations } from "use-intl";

import { ClosePeriodPanel } from "@/components/accounting-period/close-period-panel";
import { ListPageShell } from "@/components/share/list-page-shell";
import type { PeriodLedger } from "@/types/accounting-master";

const MODULE_LEDGER: Record<
  string,
  { ledger: PeriodLedger; labelKey: string }
> = {
  "general-ledger": { ledger: "gl", labelKey: "generalLedger" },
  "accounts-payable": { ledger: "ap", labelKey: "accountsPayable" },
  "accounts-receivable": { ledger: "ar", labelKey: "accountsReceivable" },
  asset: { ledger: "asset", labelKey: "asset" },
};

export function Component() {
  const { pathname } = useLocation();
  const t = useTranslations("closePeriod");
  const tm = useTranslations("modules");
  const segment = pathname.split("/").filter(Boolean)[0] ?? "";
  const entry = MODULE_LEDGER[segment] ?? MODULE_LEDGER["general-ledger"];

  return (
    <ListPageShell
      title={t("pageTitle", { ledger: tm(entry.labelKey) })}
      description={t("pageDescription")}
    >
      <ClosePeriodPanel ledger={entry.ledger} />
    </ListPageShell>
  );
}
