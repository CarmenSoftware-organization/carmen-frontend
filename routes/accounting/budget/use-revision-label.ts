import { useTranslations } from "use-intl";

/** ป้ายชื่อ revision: 0 = งบประจำปี (Annual), n ≥ 1 = "Rev n" */
export function useRevisionLabel() {
  const t = useTranslations("accounting.glBudget");
  return (n: number) =>
    n === 0 ? t("revisionAnnual") : t("revisionShort", { n });
}
