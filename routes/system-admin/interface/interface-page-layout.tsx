import { useState } from "react";
import { useParams } from "react-router";
import { useTranslations } from "use-intl";
import { FormPageShell } from "@/components/share/form-page-shell";
import { FormToolbar } from "@/components/share/form-toolbar";
import { ErrorState } from "@/components/ui/error-state";
import { DiscardDialog } from "@/components/ui/discard-dialog";
import { CompactSectionSkeleton } from "@/components/share/compact-section";
import { useNavigationGuard } from "@/hooks/use-navigation-guard";
import { useInterfaceEntitlement } from "@/hooks/use-interface-entitlement";
import { FIRST_SECTION_PAIR } from "./interface-fields";
import { InterfaceReadModeContext } from "./interface-read-mode";

/** resource ที่ gateway ตรวจตอนบันทึก config ของ interface (`PUT app-config/:key`) */
const INTERFACE_WRITE_RESOURCE = "configuration.app_config";

/**
 * โครงหน้าที่ทุก interface form ใช้ร่วมกัน — header, ปุ่ม Save, skeleton, ErrorState
 * และ guard กันออกจากหน้าตอนแก้ค้าง
 *
 * ไม่ถือ form state เอง: form component เป็นคนถือ `useForm` แล้วส่ง `handleSubmit`
 * เข้ามาเป็น `onSave` กับส่ง `formState.isDirty` เข้ามาเป็น `isDirty` เหตุที่ไม่ให้
 * layout ถือ form state เพราะจะต้องมี generic schema ซึ่งทำให้ interface ที่หน้าตา
 * ต่างกัน (เช่นมี mapping table) ใส่เพิ่มไม่ได้
 *
 * guard อยู่ที่นี่ไม่ใช่ในแต่ละ form เพื่อไม่ให้ก๊อปโค้ดเดียวกันสามรอบ
 *
 * **โหมด view/edit อยู่ที่นี่ที่เดียวเช่นกัน** — เปิดหน้ามาเป็นโหมดอ่าน กด Edit ถึงแก้ได้
 * โหมดส่งลงไปทาง `InterfaceReadModeContext`: field ใน `interface-fields.tsx` แสดงค่าเป็น
 * ข้อความในโหมดอ่าน และเป็นช่องกรอกในโหมดแก้ · `<fieldset disabled>` ยังครอบ children ไว้เป็น
 * ตาข่ายชั้นสอง — คอนโทรลที่ฟอร์มใส่เองโดยไม่ผ่าน field กลาง (input / select / switch รวมถึง
 * Radix ที่ render เป็น <button>) ก็ถูกปิดในโหมดอ่านด้วย
 *
 * resolve entitlement เองที่นี่แทนที่จะรับ prop เข้ามา — ทุก brand form (4 ไฟล์) mount
 * ผ่านตัวนี้ตัวเดียว จึงล็อกจุดเดียวครอบทุก brand ได้โดยไม่ต้องเจาะ prop `readOnly` ทะลุ
 * ทั้งสี่ฟอร์ม เมื่อ entitlement เป็น `"expired"` ปุ่ม Save และการ submit ฟอร์ม (เช่น กด
 * Enter ใน field) ถูกปิดทั้งคู่
 *
 * **การ์ดนี้เป็น client-side เท่านั้น** — backend ยังไม่มี per-brand gate สำหรับการเขียน
 * interface config: `PUT /api/config/:buCode/app-config/:key` เช็คแค่ feature รวม
 * `configuration.app_config` ไม่มี entry แยกต่อ interface ใน license catalog ที่ generate
 * ไว้ ผู้ใช้ที่แก้ payload เองข้าม UI (เช่นยิง API ตรง) ยังเขียนทับได้อยู่ — ต้องปิดที่ backend
 * ด้วยถึงจะนับเป็นการบังคับใช้จริงตาม design spec (เห็นได้แต่แก้ไม่ได้)
 *
 * @param props.onSave - handleSubmit ของ form ที่ครอบอยู่
 * @param props.isDirty - `form.formState.isDirty` ของ form ที่ครอบอยู่
 * @param props.children - field ของ form (ปกติเป็น CompactSection หลายอัน)
 * @returns React element ของโครงหน้า interface
 */
export function InterfacePageLayout({
  title,
  description,
  onSave,
  isSaving,
  isLoading,
  isError,
  isDirty,
  onRetry,
  errorMessage,
  saveLabel,
  onCancel,
  notice,
  afterForm,
  skeleton,
  children,
}: {
  readonly title: string;
  readonly description: string;
  readonly onSave: () => void;
  readonly isSaving: boolean;
  readonly isLoading: boolean;
  readonly isError: boolean;
  readonly isDirty: boolean;
  readonly onRetry: () => void;
  readonly errorMessage: string;
  readonly onCancel: () => void;
  readonly saveLabel: string;
  /** แถบแจ้งเตือนเหนือฟอร์ม อยู่นอก fieldset จึงกดปุ่มข้างในได้แม้เป็นโหมดอ่าน */
  readonly notice?: React.ReactNode;
  /** ส่วนใต้ฟอร์มที่ทำงานทันทีด้วยตัวเอง (ไม่ผ่านปุ่ม Save) — อยู่นอก fieldset/form */
  readonly afterForm?: React.ReactNode;
  /**
   * โครงรอโหลดของฟอร์มนี้เอง — ไม่ส่ง = หมวดคู่หนึ่งคู่ (รูปของฟอร์มส่วนใหญ่) ฟอร์มที่จำนวน
   * หมวดต่างออกไปต้องส่งมา ไม่งั้นเนื้อหากระโดดตอนข้อมูลมา
   */
  readonly skeleton?: React.ReactNode;
  readonly children: React.ReactNode;
}) {
  const t = useTranslations("systemAdmin.interface");
  // เปิดหน้ามาเป็นโหมดอ่านเสมอ — การตั้งค่า interface เป็นของที่คนเข้ามาดูบ่อยกว่าแก้
  // และแก้พลาดแล้วทำให้การเชื่อมต่อล่มทั้ง BU
  const [isEditing, setIsEditing] = useState(false);

  // แก้ค้างแล้วกดลิงก์/กด back → ถามก่อนทิ้ง
  // ไม่ต้องกัน `!isSaving`: ช่วงที่ save กำลังวิ่งคือช่วงที่เสี่ยงเสียงานที่สุด ต้องกันด้วย
  // และพอ save สำเร็จ form.reset ทำให้ isDirty เป็น false เองอยู่แล้ว (ตาม default-setting)
  const navGuard = useNavigationGuard(isDirty);

  const { category, brand } = useParams<{ category: string; brand: string }>();
  const { entitlementOf } = useInterfaceEntitlement();
  const isExpired = entitlementOf(category ?? "", brand ?? "") === "expired";

  // ปิดทั้งปุ่มและ native submit ของ <form> (เช่นกด Enter ใน field ก็ยังยิง onSubmit ได้
  // แม้ปุ่ม disabled อยู่) — `e?.preventDefault()` ยังต้องเรียกเพื่อกัน browser submit จริง
  // ตอนไม่ expired forward event เดิมต่อให้ `onSave` (ผลลัพธ์ของ `form.handleSubmit`) เพราะ
  // ตัวมันเองก็ต้องใช้ event เรียก preventDefault ของมันเองเช่นกัน
  const guardedSave = (e?: React.SyntheticEvent) => {
    if (isExpired) {
      e?.preventDefault();
      return;
    }
    (onSave as unknown as (e?: React.SyntheticEvent) => void)(e);
  };

  return (
    // wide ทุกแบรนด์ — เนื้อหาเต็มความกว้างจอ (skill `carmen-blue-ui-design`)
    <FormPageShell
      width="wide"
      header={
        <FormToolbar
          mode={isEditing ? "edit" : "view"}
          formId="interface-config-form"
          isPending={isSaving}
          title={title}
          subtitle={description}
          submitLabel={saveLabel}
          writeDisabledReason={isExpired ? t("expiredNotice") : undefined}
          // leaf ของหน้า Interface จงใจไม่มี permission (คุมด้วยใบ INF) FormToolbar จึงหา
          // prefix จากเมนูไม่ได้และไม่ gate อะไรเลย — แต่ปุ่มบันทึกของทุกแบรนด์ยิง
          // `PUT app-config/interface_<key>` ซึ่ง gateway ตรวจ `configuration.app_config.update`
          // ระบุ prefix ตรงนี้ให้ปุ่ม แก้ไข/บันทึก จางตามสิทธิ์เดียวกับที่ API ตรวจจริง
          permissionPrefix={INTERFACE_WRITE_RESOURCE}
          onCancel={() => {
            onCancel();
            setIsEditing(false);
          }}
          onEdit={!isError && !isLoading ? () => setIsEditing(true) : undefined}
        />
      }
    >
      {isError && <ErrorState message={errorMessage} onRetry={onRetry} />}

      {!isError && isLoading && skeleton}

      {!isError && isLoading && !skeleton && (
        <div className={FIRST_SECTION_PAIR}>
          <CompactSectionSkeleton className="h-18" />
          <CompactSectionSkeleton className="h-18" />
        </div>
      )}

      {!isError && !isLoading && notice}

      {!isError && !isLoading && (
        <form id="interface-config-form" onSubmit={guardedSave}>
          {/* `min-w-0` เพราะ fieldset ตั้ง min-width เป็น min-content เอง ซึ่งทำให้
              grid ข้างในล้นออกนอกกรอบเมื่อจอแคบ */}
          <fieldset disabled={!isEditing} className="min-w-0 border-0 p-0">
            <InterfaceReadModeContext.Provider value={!isEditing}>
              {children}
            </InterfaceReadModeContext.Provider>
          </fieldset>
        </form>
      )}

      {!isError && !isLoading && afterForm}

      <DiscardDialog
        open={navGuard.isOpen}
        onOpenChange={(o) => {
          if (!o) navGuard.cancel();
        }}
        onConfirm={navGuard.confirm}
        onCancel={navGuard.cancel}
        variant="warning"
      />
    </FormPageShell>
  );
}
