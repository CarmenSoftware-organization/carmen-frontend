import { createBrowserRouter, Navigate, redirect } from "react-router";
import { RequireAuth } from "@/components/auth/require-auth";
import { BusinessUnitPrefetch } from "@/components/business-unit-prefetch";
import LandingRedirect from "./landing-redirect";
import AppRoot from "./app-root";
import RootLayout from "./root-layout";
import { RouteErrorBoundaryAdapter } from "./module-error-boundary-adapter";
import { RootErrorBoundary } from "./root-error-boundary";
import { legacyAccountingPath } from "./accounting/shared/legacy-accounting-path";

const ProtectedShell = () => (
  <RequireAuth>
    <BusinessUnitPrefetch />
    <RootLayout />
  </RequireAuth>
);

export const router = createBrowserRouter([
  {
    Component: AppRoot,
    ErrorBoundary: RootErrorBoundary,
    children: [
      { path: "/login", lazy: () => import("./login/login.route") },
      // ปลายทางของ Google sign-in — public เพราะมาถึงโดยยังไม่มี token (token อยู่ใน URL fragment)
      {
        path: "/login/callback",
        lazy: () => import("./login/auth-callback.route"),
      },
      { path: "/register", lazy: () => import("./register/register.route") },
      {
        path: "/register/verify",
        lazy: () => import("./register/register-verify.route"),
      },
      // กู้คืนรหัสผ่าน — public เพราะคนที่ใช้เส้นทางนี้เข้าระบบไม่ได้อยู่แล้ว
      // ปลายทางของลิงก์ในอีเมลมาจาก Backstage config คีย์ `password_reset.base_url` ต้องตั้งให้
      // ชี้มาที่ `/reset-password` ของแอปนี้ ไม่งั้นลิงก์จะพาไปที่อื่นทั้งที่โค้ดทั้งสองฝั่งถูกต้อง
      {
        path: "/forgot-password",
        lazy: () => import("./forgot-password/forgot-password.route"),
      },
      {
        path: "/reset-password",
        lazy: () => import("./reset-password/reset-password.route"),
      },
      // เอกสารกฎหมาย — public ทั้งคู่ ต้องอ่านได้ก่อนกดสมัคร
      { path: "/terms", lazy: () => import("./legal/terms.route") },
      { path: "/privacy", lazy: () => import("./legal/privacy.route") },
      // หน้ารับคำเชิญ — public เพราะผู้ถูกเชิญอาจยังไม่มีบัญชี และสมัครจบได้ในลิงก์นี้เลย
      // สอง path ชี้คอมโพเนนต์เดียวกัน: backend ต่อ token เป็น `?token=` ท้าย Base URL ที่ผู้ดูแล
      // ตั้งไว้ ส่วนรูปแบบ path เป็นสิ่งที่คนตั้งค่ามักเดาว่าใช่ รับทั้งคู่จึงไม่มีลิงก์ไหนตายเพราะรูปแบบ
      {
        path: "/invitations",
        lazy: () => import("./invitation/invitation.route"),
      },
      {
        path: "/invitations/:token",
        lazy: () => import("./invitation/invitation.route"),
      },
      // Public price-list route — vendor ภายนอกเปิดจากลิงก์ในอีเมล (ไม่ต้อง auth)
      {
        path: "/pl/:url_token",
        lazy: () => import("./external/pl/price-list-external.route"),
      },
      // เอกสาร API ขาเข้า — public เพราะคนอ่านคือนักพัฒนาฝั่งลูกค้าที่ไม่มีบัญชี Carmen
      {
        path: "/developers/api",
        lazy: () => import("./developers/api/api-docs.route"),
      },
      {
        Component: ProtectedShell,
        children: [
          { index: true, element: <LandingRedirect /> },
          {
            path: "dashboard",
            lazy: () => import("./dashboard/dashboard.route"),
            ErrorBoundary: RouteErrorBoundaryAdapter,
          },
          {
            path: "profile",
            lazy: () => import("./profile/profile.route"),
            ErrorBoundary: RouteErrorBoundaryAdapter,
          },
          {
            path: "profile/setting",
            lazy: () => import("./profile/profile-setting.route"),
            ErrorBoundary: RouteErrorBoundaryAdapter,
          },
          {
            path: "notifications",
            lazy: () => import("./notifications/notifications.route"),
            ErrorBoundary: RouteErrorBoundaryAdapter,
          },
          // ปลายทางของ QR บนเอกสารที่พิมพ์ใบเดียว (micro-report) — route ชื่อคงที่ที่พาไปหน้าจริงของเอกสาร
          // กระดาษที่พิมพ์ไปแล้วจึงยังสแกนได้แม้วันหลังย้าย route ของหน้าเอกสาร · ไม่อยู่ใน module-list
          // (ไม่ขึ้นเมนู ไม่ผูก permission เอง — หน้าเอกสารปลายทางเช็คเอง)
          {
            path: "qr/:type/:id",
            lazy: () => import("./qr/qr-redirect.route"),
            ErrorBoundary: RouteErrorBoundaryAdapter,
          },
          // หน้าอ้างอิง design system — เครื่องมือของทีมพัฒนา ไม่ใช่โมดูลใช้งาน
          // จึงไม่อยู่ใน constant/module-list.ts (ไม่ขึ้นเมนู ไม่ผูก permission
          // และไม่ผูก license feature) แต่ยังอยู่หลัง auth เพราะไม่มีเหตุให้เปิด public
          {
            path: "design-system",
            lazy: () => import("./design-system/design-system.route"),
            ErrorBoundary: RouteErrorBoundaryAdapter,
          },
          {
            path: "config",
            ErrorBoundary: RouteErrorBoundaryAdapter,
            children: [
              { index: true, lazy: () => import("./config/config.route") },
              {
                path: "chart-of-accounts",
                lazy: () =>
                  import("./config/chart-of-accounts/chart-of-accounts.route"),
              },
              {
                path: "chart-of-accounts/new",
                lazy: () => import("./config/chart-of-accounts/coa-new.route"),
              },
              {
                path: "chart-of-accounts/:id",
                lazy: () => import("./config/chart-of-accounts/coa-edit.route"),
              },
              {
                path: "account-grouping",
                lazy: () =>
                  import("./config/account-grouping/account-grouping.route"),
              },
              {
                path: "jv-prefix",
                lazy: () => import("./config/jv-prefix/jv-prefix.route"),
              },
              {
                path: "dimension",
                lazy: () => import("./config/dimension/dimension.route"),
              },
              {
                path: "cost-center-group",
                lazy: () =>
                  import("./config/cost-center-group/cost-center-group.route"),
              },
              {
                path: "cost-center",
                lazy: () => import("./config/cost-center/cost-center.route"),
              },
              {
                path: "bank-account",
                lazy: () => import("./config/bank-account/bank-account.route"),
              },
              {
                path: "gl-period",
                element: <Navigate to="/system-admin/period" replace />,
              },
              {
                path: "payment-type",
                lazy: () => import("./config/payment-type/payment-type.route"),
              },
              {
                path: "wht-service-type",
                lazy: () =>
                  import("./config/wht-service-type/wht-service-type.route"),
              },
              {
                path: "wht-form",
                lazy: () => import("./config/wht-form/wht-form.route"),
              },
              {
                path: "asset-category",
                lazy: () =>
                  import("./config/asset-category/asset-category.route"),
              },
              {
                path: "asset-location",
                lazy: () =>
                  import("./config/asset-location/asset-location.route"),
              },
              {
                path: "asset-department",
                lazy: () =>
                  import("./config/asset-department/asset-department.route"),
              },
              {
                path: "title-master",
                lazy: () => import("./config/title-master/title-master.route"),
              },
              {
                path: "chart-of-account-mapping",
                lazy: () =>
                  import("./config/chart-of-account-mapping/coam.route"),
              },
              // path เดิมก่อนเปลี่ยนชื่อหน้า — คง redirect ไว้ให้ bookmark เก่าไม่ 404
              // ถอดออกได้หลังปล่อยไปแล้วหนึ่งรอบ release
              {
                path: "account-mapping",
                element: (
                  <Navigate to="/config/chart-of-account-mapping" replace />
                ),
              },
              { path: "unit", lazy: () => import("./config/unit/unit.route") },
              {
                path: "currency",
                lazy: () => import("./config/currency/currency.route"),
              },
              {
                path: "adjustment-type",
                lazy: () =>
                  import("./config/adjustment-type/adjustment-type.route"),
              },
              {
                path: "business-type",
                lazy: () =>
                  import("./config/business-type/business-type.route"),
              },
              {
                path: "credit-note-reason",
                lazy: () =>
                  import("./config/credit-note-reason/credit-note-reason.route"),
              },
              {
                path: "credit-term",
                lazy: () => import("./config/credit-term/credit-term.route"),
              },
              {
                path: "delivery-point",
                lazy: () =>
                  import("./config/delivery-point/delivery-point.route"),
              },
              {
                path: "exchange-rate",
                lazy: () =>
                  import("./config/exchange-rate/exchange-rate.route"),
              },
              {
                path: "extra-cost",
                lazy: () => import("./config/extra-cost/extra-cost.route"),
              },
              {
                path: "tax-profile",
                lazy: () => import("./config/tax-profile/tax-profile.route"),
              },
              {
                path: "department",
                lazy: () => import("./config/department/department.route"),
              },
              {
                path: "department/new",
                lazy: () => import("./config/department/department-new.route"),
              },
              {
                path: "department/:id",
                lazy: () => import("./config/department/department-edit.route"),
              },
              {
                path: "location",
                lazy: () => import("./config/location/location.route"),
              },
              {
                path: "location/new",
                lazy: () => import("./config/location/location-new.route"),
              },
              {
                path: "location/:id",
                lazy: () => import("./config/location/location-edit.route"),
              },
              {
                path: "shelf",
                lazy: () => import("./config/shelf/shelf.route"),
              },
            ],
          },
          {
            path: "procurement",
            ErrorBoundary: RouteErrorBoundaryAdapter,
            children: [
              {
                index: true,
                lazy: () => import("./procurement/procurement.route"),
              },
              {
                path: "purchase-request-template",
                lazy: () =>
                  import("./procurement/purchase-request-template/purchase-request-template.route"),
              },
              {
                path: "purchase-request-template/new",
                lazy: () =>
                  import("./procurement/purchase-request-template/purchase-request-template-new.route"),
              },
              {
                path: "purchase-request-template/:id",
                lazy: () =>
                  import("./procurement/purchase-request-template/purchase-request-template-edit.route"),
              },
              {
                path: "credit-note",
                lazy: () =>
                  import("./procurement/credit-note/credit-note.route"),
              },
              {
                path: "credit-note/new",
                lazy: () =>
                  import("./procurement/credit-note/credit-note-new.route"),
              },
              {
                path: "credit-note/:id",
                lazy: () =>
                  import("./procurement/credit-note/credit-note-edit.route"),
              },
              {
                path: "goods-receive-note",
                lazy: () =>
                  import("./procurement/goods-receive-note/goods-receive-note.route"),
              },
              {
                path: "goods-receive-note/new",
                lazy: () =>
                  import("./procurement/goods-receive-note/goods-receive-note-new.route"),
              },
              {
                path: "goods-receive-note/from-po",
                lazy: () =>
                  import("./procurement/goods-receive-note/from-po/from-po.route"),
              },
              {
                path: "goods-receive-note/:id",
                lazy: () =>
                  import("./procurement/goods-receive-note/goods-receive-note-edit.route"),
              },
              {
                path: "purchase-order",
                lazy: () =>
                  import("./procurement/purchase-order/purchase-order.route"),
              },
              {
                path: "purchase-order/new",
                lazy: () =>
                  import("./procurement/purchase-order/purchase-order-new.route"),
              },
              {
                path: "purchase-order/from-price-list",
                lazy: () =>
                  import("./procurement/purchase-order/from-price-list/from-price-list.route"),
              },
              {
                path: "purchase-order/from-pr",
                lazy: () =>
                  import("./procurement/purchase-order/from-pr/from-pr.route"),
              },
              {
                path: "purchase-order/:id",
                lazy: () =>
                  import("./procurement/purchase-order/purchase-order-edit.route"),
              },
              {
                path: "purchase-request",
                lazy: () =>
                  import("./procurement/purchase-request/purchase-request.route"),
              },
              {
                path: "purchase-request/new",
                lazy: () =>
                  import("./procurement/purchase-request/purchase-request-new.route"),
              },
              {
                path: "purchase-request/from-template",
                lazy: () =>
                  import("./procurement/purchase-request/from-template/from-template.route"),
              },
              {
                path: "purchase-request/:id",
                lazy: () =>
                  import("./procurement/purchase-request/purchase-request-edit.route"),
              },
              {
                path: "my-approval",
                lazy: () =>
                  import("./procurement/my-approval/my-approval.route"),
              },
              // path เดิมก่อนเปลี่ยนชื่อหน้า — คง redirect ไว้ให้ bookmark เก่าไม่ 404
              // ถอดออกได้หลังปล่อยไปแล้วหนึ่งรอบ release
              {
                path: "approval",
                element: <Navigate to="/procurement/my-approval" replace />,
              },
            ],
          },
          {
            path: "inventory-management",
            ErrorBoundary: RouteErrorBoundaryAdapter,
            children: [
              {
                index: true,
                lazy: () =>
                  import("./inventory-management/inventory-management.route"),
              },
              {
                path: "inventory-adjustment",
                lazy: () =>
                  import("./inventory-management/inventory-adjustment/inventory-adjustment.route"),
              },
              {
                path: "inventory-adjustment/new",
                lazy: () =>
                  import("./inventory-management/inventory-adjustment/inventory-adjustment-new.route"),
              },
              {
                path: "inventory-adjustment/:id",
                lazy: () =>
                  import("./inventory-management/inventory-adjustment/inventory-adjustment-edit.route"),
              },
              {
                path: "transaction",
                lazy: () =>
                  import("./inventory-management/transaction/transaction.route"),
              },
              {
                path: "physical-count",
                lazy: () =>
                  import("./inventory-management/physical-count/physical-count.route"),
              },
              {
                path: "physical-count/new",
                lazy: () =>
                  import("./inventory-management/physical-count/physical-count-new.route"),
              },
              {
                path: "physical-count/:id",
                lazy: () =>
                  import("./inventory-management/physical-count/physical-count-edit.route"),
              },
              {
                path: "physical-count/:id/entry",
                lazy: () =>
                  import("./inventory-management/physical-count/physical-count-entry.route"),
              },
              {
                path: "physical-count/:id/review",
                lazy: () =>
                  import("./inventory-management/physical-count/physical-count-review.route"),
              },
              {
                path: "spot-check",
                lazy: () =>
                  import("./inventory-management/spot-check/spot-check.route"),
              },
              {
                path: "spot-check/history",
                lazy: () =>
                  import("./inventory-management/spot-check/spot-check-history.route"),
              },
              {
                path: "spot-check/location/:location_id",
                lazy: () =>
                  import("./inventory-management/spot-check/spot-check-by-location.route"),
              },
              {
                path: "spot-check/:id",
                lazy: () =>
                  import("./inventory-management/spot-check/spot-check-edit.route"),
              },
              {
                path: "spot-check/:id/review",
                lazy: () =>
                  import("./inventory-management/spot-check/spot-check-review.route"),
              },
              {
                path: "period-end",
                lazy: () =>
                  import("./inventory-management/period-end/period-end.route"),
              },
              {
                path: "period-end/review",
                lazy: () =>
                  import("./inventory-management/period-end/period-end-review.route"),
              },
            ],
          },
          {
            path: "vendor-management",
            ErrorBoundary: RouteErrorBoundaryAdapter,
            children: [
              {
                index: true,
                lazy: () =>
                  import("./vendor-management/vendor-management.route"),
              },
              {
                path: "certification",
                lazy: () =>
                  import("./vendor-management/certification/certification.route"),
              },
              {
                path: "vendor",
                lazy: () => import("./vendor-management/vendor/vendor.route"),
              },
              {
                path: "vendor/new",
                lazy: () =>
                  import("./vendor-management/vendor/vendor-new.route"),
              },
              {
                path: "vendor/:id",
                lazy: () =>
                  import("./vendor-management/vendor/vendor-edit.route"),
              },
              {
                path: "price-list",
                lazy: () =>
                  import("./vendor-management/price-list/price-list.route"),
              },
              {
                path: "price-list/new",
                lazy: () =>
                  import("./vendor-management/price-list/price-list-new.route"),
              },
              {
                path: "price-list/:id",
                lazy: () =>
                  import("./vendor-management/price-list/price-list-edit.route"),
              },
              {
                path: "price-list-template",
                lazy: () =>
                  import("./vendor-management/price-list-template/price-list-template.route"),
              },
              {
                path: "price-list-template/new",
                lazy: () =>
                  import("./vendor-management/price-list-template/price-list-template-new.route"),
              },
              {
                path: "price-list-template/:id",
                lazy: () =>
                  import("./vendor-management/price-list-template/price-list-template-edit.route"),
              },
              {
                path: "request-price-list",
                lazy: () =>
                  import("./vendor-management/request-price-list/request-price-list.route"),
              },
              {
                path: "request-price-list/new",
                lazy: () =>
                  import("./vendor-management/request-price-list/request-price-list-new.route"),
              },
              {
                path: "request-price-list/:id",
                lazy: () =>
                  import("./vendor-management/request-price-list/request-price-list-edit.route"),
              },
            ],
          },
          {
            path: "store-operation",
            ErrorBoundary: RouteErrorBoundaryAdapter,
            children: [
              {
                index: true,
                lazy: () => import("./store-operation/store-operation.route"),
              },
              {
                path: "store-requisition",
                lazy: () =>
                  import("./store-operation/store-requisition/store-requisition.route"),
              },
              {
                path: "store-requisition/new",
                lazy: () =>
                  import("./store-operation/store-requisition/store-requisition-new.route"),
              },
              {
                path: "store-requisition/:id",
                lazy: () =>
                  import("./store-operation/store-requisition/store-requisition-edit.route"),
              },
              {
                path: "wastage-reporting",
                lazy: () =>
                  import("./store-operation/wastage-reporting/wastage-reporting.route"),
              },
              {
                path: "stock-replenishment",
                lazy: () =>
                  import("./store-operation/stock-replenishment/stock-replenishment.route"),
              },
            ],
          },
          {
            path: "operation-plan",
            ErrorBoundary: RouteErrorBoundaryAdapter,
            children: [
              {
                index: true,
                lazy: () => import("./operation-plan/operation-plan.route"),
              },
              {
                path: "category",
                lazy: () => import("./operation-plan/category/category.route"),
              },
              {
                path: "category/new",
                lazy: () =>
                  import("./operation-plan/category/category-new.route"),
              },
              {
                path: "category/:id",
                lazy: () =>
                  import("./operation-plan/category/category-edit.route"),
              },
              {
                path: "cuisine",
                lazy: () => import("./operation-plan/cuisine/cuisine.route"),
              },
              {
                path: "cuisine/new",
                lazy: () =>
                  import("./operation-plan/cuisine/cuisine-new.route"),
              },
              {
                path: "cuisine/:id",
                lazy: () =>
                  import("./operation-plan/cuisine/cuisine-edit.route"),
              },
              {
                path: "recipe",
                lazy: () => import("./operation-plan/recipe/recipe.route"),
              },
              {
                path: "recipe/new",
                lazy: () => import("./operation-plan/recipe/recipe-new.route"),
              },
              {
                path: "recipe/:id",
                lazy: () => import("./operation-plan/recipe/recipe-cook.route"),
              },
              {
                path: "recipe/:id/edit",
                lazy: () => import("./operation-plan/recipe/recipe-edit.route"),
              },
              {
                path: "equipment",
                lazy: () =>
                  import("./operation-plan/equipment/equipment.route"),
              },
              {
                path: "equipment/new",
                lazy: () =>
                  import("./operation-plan/equipment/equipment-new.route"),
              },
              {
                path: "equipment/:id",
                lazy: () =>
                  import("./operation-plan/equipment/equipment-edit.route"),
              },
              {
                path: "recipe-equipment-category",
                lazy: () =>
                  import("./operation-plan/recipe-equipment-category/recipe-equipment-category.route"),
              },
              {
                path: "equipment-category",
                lazy: () =>
                  import("./operation-plan/equipment-category/equipment-category.route"),
              },
              {
                path: "import-pos",
                lazy: () =>
                  import("./operation-plan/import-pos/import-pos.route"),
              },
              {
                path: "sales-consumption",
                lazy: () =>
                  import("./operation-plan/sales-consumption/sales-consumption.route"),
              },
              {
                path: "sales-consumption/:id",
                lazy: () =>
                  import("./operation-plan/sales-consumption/sales-consumption-detail.route"),
              },
            ],
          },
          {
            path: "product-management",
            ErrorBoundary: RouteErrorBoundaryAdapter,
            children: [
              {
                index: true,
                lazy: () =>
                  import("./product-management/product-management.route"),
              },
              {
                path: "eco",
                lazy: () => import("./product-management/eco/eco.route"),
              },
              {
                path: "category",
                lazy: () =>
                  import("./product-management/category/category.route"),
              },
              {
                path: "product",
                lazy: () =>
                  import("./product-management/product/product.route"),
              },
              {
                path: "product/new",
                lazy: () =>
                  import("./product-management/product/product-new.route"),
              },
              {
                path: "product/:id",
                lazy: () =>
                  import("./product-management/product/product-edit.route"),
              },
            ],
          },
          {
            path: "system-admin",
            ErrorBoundary: RouteErrorBoundaryAdapter,
            children: [
              {
                index: true,
                lazy: () => import("./system-admin/system-admin.route"),
              },
              {
                path: "role",
                lazy: () => import("./system-admin/role/role.route"),
              },
              {
                path: "role/new",
                lazy: () => import("./system-admin/role/role-new.route"),
              },
              {
                path: "role/:id",
                lazy: () => import("./system-admin/role/role-edit.route"),
              },
              {
                path: "notification-template",
                lazy: () =>
                  import("./system-admin/notification-template/notification-template.route"),
              },
              {
                path: "notification-template/new",
                lazy: () =>
                  import("./system-admin/notification-template/notification-template-new.route"),
              },
              {
                path: "notification-template/:id",
                lazy: () =>
                  import("./system-admin/notification-template/notification-template-edit.route"),
              },
              {
                path: "period",
                lazy: () => import("./system-admin/period/period.route"),
              },
              // หน้าเดิมชื่อ Accounting Period — ย้ายไป /system-admin/period แล้ว
              // คง ?tab= ไว้ให้ bookmark ที่ชี้แท็บ GL/AP/AR/Asset ยังเปิดแท็บเดิม
              {
                path: "accounting-period",
                loader: ({ request }) =>
                  redirect(
                    `/system-admin/period${new URL(request.url).search}`,
                  ),
              },
              // หน้า Inventory Period เดิมรวมเป็นแท็บ Inventory ในหน้า Period — กัน bookmark เก่าพัง
              {
                path: "inventory-period",
                element: (
                  <Navigate to="/system-admin/period?tab=inventory" replace />
                ),
              },
              {
                path: "user-activity",
                lazy: () =>
                  import("./system-admin/user-activity/user-activity.route"),
              },
              {
                path: "user",
                lazy: () => import("./system-admin/user/user.route"),
              },
              {
                path: "user/:id",
                lazy: () => import("./system-admin/user/user-edit.route"),
              },
              {
                path: "document",
                lazy: () => import("./system-admin/document/document.route"),
              },
              {
                // หน้า Storage รวมเข้าหน้า Document แล้ว — เก็บ path ไว้ให้ bookmark เก่า
                path: "storage",
                element: <Navigate to="/system-admin/document" replace />,
              },
              {
                path: "activity-log",
                lazy: () =>
                  import("./system-admin/activity-log/activity-log.route"),
              },
              {
                path: "workflow",
                lazy: () =>
                  import("./system-admin/workflow/workflow-landing.route"),
              },
              // เส้นทางชนิดเอกสารเหล่านี้ต้องมาก่อน `workflow/:id` — react-router จัดลำดับ static
              // เหนือ dynamic ให้อยู่แล้ว แต่เขียนติดกันไว้จะได้เห็นความสัมพันธ์
              {
                path: "workflow/purchase-request",
                lazy: () =>
                  import("./system-admin/workflow/workflow-doc-type.route"),
              },
              {
                path: "workflow/purchase-order",
                lazy: () =>
                  import("./system-admin/workflow/workflow-doc-type.route"),
              },
              {
                path: "workflow/store-requisition",
                lazy: () =>
                  import("./system-admin/workflow/workflow-doc-type.route"),
              },
              {
                path: "workflow/journal-voucher",
                lazy: () =>
                  import("./system-admin/workflow/workflow-doc-type.route"),
              },
              {
                path: "workflow/ap-invoice",
                lazy: () =>
                  import("./system-admin/workflow/workflow-doc-type.route"),
              },
              {
                path: "workflow/ap-payment",
                lazy: () =>
                  import("./system-admin/workflow/workflow-doc-type.route"),
              },
              {
                path: "workflow/ar-invoice",
                lazy: () =>
                  import("./system-admin/workflow/workflow-doc-type.route"),
              },
              {
                path: "workflow/ar-receipt",
                lazy: () =>
                  import("./system-admin/workflow/workflow-doc-type.route"),
              },
              {
                path: "workflow/asset-register",
                lazy: () =>
                  import("./system-admin/workflow/workflow-doc-type.route"),
              },
              {
                path: "workflow/asset-disposal",
                lazy: () =>
                  import("./system-admin/workflow/workflow-doc-type.route"),
              },
              {
                path: "workflow/new",
                lazy: () =>
                  import("./system-admin/workflow/workflow-new.route"),
              },
              // ชนิดเอกสารอยู่ใน path ให้เมนูซ้ายกับ breadcrumb ชี้ชนิดที่เปิดอยู่ · `workflow/:id`
              // ข้างล่างคือลิงก์เก่า ตัวหน้าพาไป path ที่มีชนิดเอง
              {
                path: "workflow/:docType/new",
                lazy: () =>
                  import("./system-admin/workflow/workflow-new.route"),
              },
              {
                path: "workflow/:docType/:id",
                lazy: () =>
                  import("./system-admin/workflow/workflow-edit.route"),
              },
              {
                path: "workflow/:id",
                lazy: () =>
                  import("./system-admin/workflow/workflow-edit.route"),
              },
              {
                path: "running-code",
                lazy: () =>
                  import("./system-admin/running-code/running-code.route"),
              },
              {
                path: "company-profile",
                lazy: () =>
                  import("./system-admin/company-profile/company-profile.route"),
              },
              {
                path: "default-setting",
                lazy: () =>
                  import("./system-admin/default-setting/default-setting.route"),
              },
              {
                path: "ask-ai",
                lazy: () => import("./system-admin/ask-ai/ask-ai.route"),
              },
              {
                path: "interface",
                lazy: () => import("./system-admin/interface/interface.route"),
              },
              {
                // External ย้ายจากหมวด accounting ไป export — คงลิงก์/บุ๊กมาร์กเก่าไว้
                path: "interface/accounting/external",
                element: (
                  <Navigate
                    to="/system-admin/interface/export/external"
                    replace
                  />
                ),
              },
              {
                path: "interface/:category/:brand",
                lazy: () =>
                  import("./system-admin/interface/interface-detail.route"),
              },
              {
                path: "email-profile",
                lazy: () =>
                  import("./system-admin/email-profile/email-profile.route"),
              },
              {
                path: "email-template",
                lazy: () =>
                  import("./system-admin/email-template/email-template.route"),
              },
              {
                path: "business-setting",
                element: (
                  <Navigate to="/system-admin/company-profile" replace />
                ),
              },
            ],
          },
          {
            path: "report",
            ErrorBoundary: RouteErrorBoundaryAdapter,
            children: [
              { index: true, lazy: () => import("./report/report.route") },
              {
                path: "list",
                lazy: () => import("./report/list/report-list.route"),
              },
              {
                path: "schedules",
                lazy: () => import("./report/schedules/report-schedules.route"),
              },
              {
                path: "history",
                lazy: () => import("./report/history/report-history.route"),
              },
            ],
          },
          {
            path: "general-ledger",
            ErrorBoundary: RouteErrorBoundaryAdapter,
            children: [
              {
                path: "close-period",
                lazy: () =>
                  import("./accounting/close-period/close-period.route"),
              },
              {
                index: true,
                lazy: () =>
                  import("./accounting/dashboard/accounting-dashboard.route"),
              },
              {
                path: "journal-voucher",
                lazy: () =>
                  import("./accounting/journal-voucher/journal-voucher-list.route"),
              },
              {
                path: "journal-voucher/:id",
                lazy: () =>
                  import("./accounting/journal-voucher/journal-voucher-form.route"),
              },
              {
                path: "template-voucher",
                lazy: () =>
                  import("./accounting/jv-template/template-voucher-list.route"),
              },
              {
                path: "template-voucher/:id",
                lazy: () =>
                  import("./accounting/jv-template/template-voucher-detail.route"),
              },
              {
                path: "budget",
                lazy: () => import("./accounting/budget/budget-list.route"),
              },
              {
                path: "budget/new",
                lazy: () => import("./accounting/budget/budget-new.route"),
              },
              {
                path: "budget/:budgetId/line",
                lazy: () => import("./accounting/budget/budget-line.route"),
              },
              {
                path: "recurring-voucher",
                lazy: () =>
                  import("./accounting/jv-template/recurring-voucher-list.route"),
              },
              {
                path: "recurring-voucher/:id",
                lazy: () =>
                  import("./accounting/jv-template/recurring-voucher-detail.route"),
              },
              {
                path: "allocation-voucher",
                lazy: () =>
                  import("./accounting/jv-template/allocation-voucher-list.route"),
              },
              {
                path: "allocation-voucher/:id",
                lazy: () =>
                  import("./accounting/jv-template/allocation-voucher-detail.route"),
              },
              {
                path: "settings",
                lazy: () =>
                  import("./accounting/settings/accounting-settings.route"),
              },
              {
                path: "financial-reports",
                lazy: () =>
                  import("./accounting/documents/accounting-document-list.route"),
              },
              {
                path: "financial-reports/:id",
                lazy: () =>
                  import("./accounting/documents/accounting-document-detail.route"),
              },
            ],
          },
          {
            path: "accounts-payable",
            ErrorBoundary: RouteErrorBoundaryAdapter,
            children: [
              {
                path: "close-period",
                lazy: () =>
                  import("./accounting/close-period/close-period.route"),
              },
              {
                index: true,
                lazy: () =>
                  import("./accounting/accounts-payable/ap-dashboard.route"),
              },
              {
                path: "deposit",
                lazy: () =>
                  import("./accounting/accounts-payable/invoice/ap-invoice-list.route"),
              },
              {
                path: "deposit/:id",
                lazy: () =>
                  import("./accounting/accounts-payable/invoice/ap-invoice-detail.route"),
              },
              {
                path: "debit-note",
                lazy: () =>
                  import("./accounting/accounts-payable/invoice/ap-invoice-list.route"),
              },
              {
                path: "debit-note/:id",
                lazy: () =>
                  import("./accounting/accounts-payable/invoice/ap-invoice-detail.route"),
              },
              {
                path: "credit-note",
                lazy: () =>
                  import("./accounting/accounts-payable/invoice/ap-invoice-list.route"),
              },
              {
                path: "credit-note/:id",
                lazy: () =>
                  import("./accounting/accounts-payable/invoice/ap-invoice-detail.route"),
              },
              {
                path: "invoice",
                lazy: () =>
                  import("./accounting/accounts-payable/invoice/ap-invoice-list.route"),
              },
              {
                path: "invoice/:id",
                lazy: () =>
                  import("./accounting/accounts-payable/invoice/ap-invoice-detail.route"),
              },
              {
                path: "payment",
                lazy: () =>
                  import("./accounting/accounts-payable/payment/ap-payment-list.route"),
              },
              {
                path: "payment/:id",
                lazy: () =>
                  import("./accounting/accounts-payable/payment/ap-payment-detail.route"),
              },
              {
                path: "payment-approvals",
                lazy: () =>
                  import("./accounting/accounts-payable/payment/ap-payment-approvals.route"),
              },
            ],
          },
          {
            path: "accounts-receivable",
            ErrorBoundary: RouteErrorBoundaryAdapter,
            children: [
              {
                path: "close-period",
                lazy: () =>
                  import("./accounting/close-period/close-period.route"),
              },
              {
                index: true,
                lazy: () =>
                  import("./accounting/accounts-receivable/ar-dashboard.route"),
              },
              {
                path: "cheque-reconciliation",
                lazy: () =>
                  import("./accounting/operations/cheque-reconciliation.route"),
              },
              {
                path: "output-tax",
                lazy: () => import("./accounting/operations/output-tax.route"),
              },
              {
                path: "advance-deposit",
                lazy: () =>
                  import("./accounting/accounts-receivable/ar-advance-deposit.route"),
              },
              {
                path: "profile",
                lazy: () =>
                  import("./accounting/accounts-receivable/ar-profile.route"),
              },
              {
                path: "profile/:id",
                lazy: () =>
                  import("./accounting/accounts-receivable/ar-profile-detail.route"),
              },
              {
                path: "invoice",
                lazy: () =>
                  import("./accounting/accounts-receivable/ar-invoice-list.route"),
              },
              {
                path: "invoice/:id",
                lazy: () =>
                  import("./accounting/accounts-receivable/ar-invoice-detail.route"),
              },
              {
                path: "preview",
                element: <Navigate to="/accounts-receivable" replace />,
              },
              {
                path: "preview/invoice",
                element: <Navigate to="/accounts-receivable/invoice" replace />,
              },
              {
                path: "preview/invoice/:id",
                element: <Navigate to="/accounts-receivable/invoice" replace />,
              },
              {
                path: "preview/folio",
                element: <Navigate to="/accounts-receivable/folio" replace />,
              },
              {
                path: "preview/contracts",
                element: (
                  <Navigate to="/accounts-receivable/contract" replace />
                ),
              },
              {
                path: "preview/profiles",
                element: <Navigate to="/accounts-receivable/profile" replace />,
              },
              {
                path: "folio",
                lazy: () =>
                  import("./accounting/accounts-receivable/ar-folio.route"),
              },
              {
                path: "contract",
                element: <Navigate to="/accounts-receivable/profile" replace />,
              },
              {
                path: "receipt",
                lazy: () =>
                  import("./accounting/accounts-receivable/ar-receipt-list.route"),
              },
              {
                path: "receipt/:id",
                lazy: () =>
                  import("./accounting/accounts-receivable/ar-receipt-detail.route"),
              },
            ],
          },
          {
            path: "asset",
            ErrorBoundary: RouteErrorBoundaryAdapter,
            children: [
              {
                path: "close-period",
                lazy: () =>
                  import("./accounting/close-period/close-period.route"),
              },
              {
                index: true,
                lazy: () =>
                  import("./accounting/dashboard/accounting-dashboard.route"),
              },
              {
                path: "pre-register",
                lazy: () =>
                  import("./accounting/asset/asset-pre-register-list.route"),
              },
              {
                path: "register",
                lazy: () =>
                  import("./accounting/asset/asset-register-list.route"),
              },
              {
                path: "register/:id",
                lazy: () =>
                  import("./accounting/asset/asset-register-detail.route"),
              },
              {
                path: "depreciation",
                lazy: () =>
                  import("./accounting/asset/asset-depreciation-list.route"),
              },
              {
                path: "depreciation/:id",
                lazy: () =>
                  import("./accounting/asset/asset-depreciation-run.route"),
              },
              {
                path: "disposal",
                lazy: () =>
                  import("./accounting/asset/asset-disposal-list.route"),
              },
              {
                path: "disposal/:id",
                lazy: () =>
                  import("./accounting/asset/asset-disposal-detail.route"),
              },
              {
                path: "group",
                lazy: () => import("./accounting/asset/asset-group-list.route"),
              },
              {
                path: "group/:id",
                lazy: () =>
                  import("./accounting/asset/asset-group-detail.route"),
              },
              {
                path: "counting",
                lazy: () => import("./accounting/asset/asset-count-list.route"),
              },
              {
                path: "counting/:id",
                lazy: () =>
                  import("./accounting/asset/asset-count-detail.route"),
              },
            ],
          },
          // URL เดิมก่อนแยกบัญชีเป็นสี่โมดูล — คงไว้ให้ลิงก์/บุ๊กมาร์กเก่าไม่ 404
          {
            path: "accounting/*",
            loader: ({ request }) => {
              const url = new URL(request.url);
              return redirect(legacyAccountingPath(url.pathname, url.search));
            },
          },
          // catch-all อยู่ใน shell: คนที่ล็อกอินอยู่แล้วเปิด URL ผิดยังเห็นเมนูของโมดูลนั้น ส่วนคนที่ยัง
          // ไม่ล็อกอิน RequireAuth พาไป /login?next=… ก่อน (เดิมเป็นหน้าเต็มจอนอก shell)
          { path: "*", lazy: () => import("./not-found/not-found.route") },
        ],
      },
    ],
  },
]);
