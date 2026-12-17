import { Link } from "react-router";
import { useTranslations } from "use-intl";
import { CompactSection, FieldGrid } from "@/components/share/compact-section";
import { SettingField } from "@/components/share/setting-field";
import type { AssetDisposalAssetInfo } from "./asset-disposal-model";
import { ASSET_REGISTER_PATH } from "./asset-register-model";

/**
 * การ์ด "ทรัพย์สิน" ของใบจำหน่าย — อ่านอย่างเดียว ให้เห็นว่ากำลังจำหน่ายชิ้นไหน อยู่ที่ไหน ใครถือ
 * ทุน / ค่าเสื่อม / NBV ไม่อยู่ที่นี่ เพราะอยู่ในการ์ดสรุปแล้ว
 */
export function AssetDisposalAssetInfoSection({
  info,
  formatDate,
}: {
  readonly info: AssetDisposalAssetInfo;
  readonly formatDate: (value: string) => string | null;
}) {
  const t = useTranslations("accounting.assetDisposal");
  return (
    <CompactSection title={t("sections.asset")}>
      <FieldGrid dense>
        <SettingField label={t("assetInfo.assetNo")} value={info.assetNo} />
        <div className="min-w-0">
          <div className="text-muted-foreground text-xs">
            {t("assetInfo.register")}
          </div>
          <div className="mt-0.5 text-xs font-medium">
            {info.registerId ? (
              <Link
                className="text-primary hover:underline"
                to={`${ASSET_REGISTER_PATH}/${info.registerId}`}
              >
                {info.registerCode || t("assetInfo.register")}
              </Link>
            ) : (
              "—"
            )}
          </div>
        </div>
        <SettingField label={t("assetInfo.name")} value={info.name} />
        <SettingField label={t("assetInfo.category")} value={info.category} />
        <SettingField label={t("assetInfo.location")} value={info.location} />
        <SettingField
          label={t("assetInfo.department")}
          value={info.department}
        />
        <SettingField label={t("assetInfo.holder")} value={info.holder} />
        <SettingField label={t("assetInfo.serialNo")} value={info.serialNo} />
        <SettingField
          label={t("assetInfo.acquireDate")}
          value={info.acquireDate ? formatDate(info.acquireDate) : null}
        />
        <SettingField label={t("assetInfo.unit")} value={info.unit} />
      </FieldGrid>
    </CompactSection>
  );
}
