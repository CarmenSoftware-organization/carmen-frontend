import { Outlet } from "react-router";
import { Toaster } from "@/components/ui/toaster";
import { I18nProvider } from "@/components/i18n-provider";
import Providers from "@/components/providers";
import { useTranslations } from "use-intl";
import { TopLoader } from "@/components/top-loader";

/** แยกเป็นคอมโพเนนต์เพราะต้องอ่านคำแปลจากใน `I18nProvider` */
function SkipLink() {
  const t = useTranslations("common");
  return (
    <a
      href="#main-content"
      className="focus:bg-background focus:text-foreground sr-only focus:not-sr-only focus:absolute focus:z-50 focus:p-2"
    >
      {t("skipToContent")}
    </a>
  );
}

export default function AppRoot() {
  return (
    <I18nProvider>
      <Providers>
        {/* Skip link (WCAG 2.4.1) — คงพฤติกรรมเดิม */}
        <SkipLink />
        <TopLoader />
        <Outlet />
        <Toaster />
      </Providers>
    </I18nProvider>
  );
}
