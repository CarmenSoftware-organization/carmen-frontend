import { Link } from "react-router";
import { useTranslations } from "use-intl";
import { TriangleAlert } from "lucide-react";
import type { GrnApUnmappedProduct } from "@/types/goods-receive-note";

interface UnmappedGroup {
  key: string;
  /** null = สินค้าตัวเดียวที่ยังไม่อยู่ใน item group */
  label: string | null;
  href: string;
  products: GrnApUnmappedProduct[];
}

/**
 * จัดสินค้าเป็นกลุ่มตาม item group — บัญชีผูกที่ระดับ item group ลิงก์เดียวจึงแก้ได้ทั้งกลุ่ม
 * ลิงก์ใช้ `?search=<รหัส item group>` แบบเดียวกับหน้า chart of account mapping ให้ต้นไม้กางถึงโหนดนั้น ·
 * สินค้าที่ไม่มี item group ผูกบัญชีที่หน้าหมวดไม่ได้ ต้องกำหนดกลุ่มให้สินค้าก่อน จึงลิงก์ไปหน้าสินค้าทีละตัว
 */
function groupUnmappedProducts(
  products: readonly GrnApUnmappedProduct[],
): UnmappedGroup[] {
  const groups = new Map<string, UnmappedGroup>();
  for (const p of products) {
    if (!p.item_group_id || !p.item_group_code) {
      groups.set(`product:${p.id}`, {
        key: `product:${p.id}`,
        label: null,
        href: `/product-management/product/${encodeURIComponent(p.id)}`,
        products: [p],
      });
      continue;
    }
    const key = `group:${p.item_group_id}`;
    const group = groups.get(key) ?? {
      key,
      label: [p.item_group_code, p.item_group_name].filter(Boolean).join(" · "),
      href: `/product-management/category?search=${encodeURIComponent(p.item_group_code)}`,
      products: [],
    };
    group.products.push(p);
    groups.set(key, group);
  }
  return [...groups.values()];
}

/**
 * กล่องเตือนในแท็บ Journal Voucher: สินค้าที่ไม่มีบัญชีสินค้าคงเหลือให้ AP ลง Dr (`ap_post_unmapped_products`)
 *
 * backend ใช้กติกาเดียวกับตอน AP วางบิล รายการนี้จึงตรงกับบรรทัดที่ post AP จะล้มพอดี และส่งมาเฉพาะตอนที่ AP
 * ยังต้องวางบิลใบนี้ — ก่อนถึงขั้นวางบิล (ผู้ใช้ผูกบัญชีก่อน ไม่ต้องรอให้ล้ม) และตอนค้าง (`ap_post_pending`
 * ซึ่งแถบด้านบนมีปุ่มลองอีกครั้ง) · ข้อความต่างกันตามสองกรณีนี้
 */
export function GrnApUnmappedNotice({
  products,
  isPending,
}: {
  readonly products: readonly GrnApUnmappedProduct[];
  readonly isPending: boolean;
}) {
  const t = useTranslations("procurement.goodsReceiveNote");
  if (products.length === 0) return null;
  const groups = groupUnmappedProducts(products);

  return (
    <section
      role="status"
      className="bg-muted flex gap-3 rounded-lg border px-3 py-2 text-xs"
    >
      {/* สีเหลืองอยู่ที่ไอคอนจุดเดียว พื้นเป็น neutral เหมือนแถบ retry ด้านบน (docs/DESIGN.md) */}
      <TriangleAlert
        className="text-warning-ink mt-0.5 size-4 shrink-0"
        aria-hidden
      />
      <div className="min-w-0 flex-1 space-y-2">
        <div>
          <p className="text-foreground font-medium">
            {t("apUnmappedTitle", { count: products.length })}
          </p>
          <p className="text-muted-foreground">
            {t(isPending ? "apUnmappedPending" : "apUnmappedBeforeBilling")}
          </p>
        </div>
        <ul className="space-y-1.5">
          {groups.map((g) => (
            <li key={g.key}>
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-foreground font-medium">
                  {g.label ?? t("apUnmappedNoGroup")}
                </span>
                <Link to={g.href} className="text-primary hover:underline">
                  {t(g.label ? "apUnmappedMapGroup" : "apUnmappedSetGroup")}
                </Link>
              </div>
              <p className="text-muted-foreground break-words">
                {g.products.map((p) => `${p.code} ${p.name}`).join(", ")}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
