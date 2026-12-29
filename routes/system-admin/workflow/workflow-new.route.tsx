import {
  Navigate,
  useLocation,
  useParams,
  useSearchParams,
} from "react-router";
import WorkflowNewForm from "./wf-new-form";
import {
  WORKFLOW_DOC_TYPES,
  WORKFLOW_TYPE_BY_DOC_TYPE,
} from "@/hooks/use-workflow";

/**
 * สร้าง workflow — `/workflow/:docType/new` ล็อกชนิดตาม URL · `/workflow/new` = เลือกชนิดเอง ·
 * `/workflow/new?type=…` เป็นลิงก์แบบเก่า พาไป path ที่มีชนิด
 */
export function Component() {
  const params = useParams<{ docType: string }>();
  const [searchParams] = useSearchParams();
  const { state } = useLocation();
  const slug = params.docType ?? searchParams.get("type");
  const docType = WORKFLOW_DOC_TYPES.find((t) => t === slug);

  // มีชนิดมาแต่สะกดไม่ตรงสักชนิด = URL ถูกแก้มือ ไม่ใช่ flow ของปุ่ม New —
  // ห้ามเดาให้ ไม่งั้นได้ฟอร์มที่ล็อกชนิดผิดหรือเลือกชนิดเองได้ทั้งที่ไม่ควร
  // (ไม่มีชนิดเลย = ตั้งใจเข้ามาสร้างแบบเลือกชนิดเอง ปล่อยผ่าน)
  if (slug && !docType)
    return <Navigate to="/system-admin/workflow/purchase-request" replace />;
  if (docType && !params.docType)
    return (
      <Navigate
        to={`/system-admin/workflow/${docType}/new`}
        replace
        state={state}
      />
    );

  return (
    <WorkflowNewForm
      lockedType={docType ? WORKFLOW_TYPE_BY_DOC_TYPE[docType] : undefined}
    />
  );
}
