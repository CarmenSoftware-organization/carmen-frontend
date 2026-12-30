import { z } from "zod";

/** ฟอร์มตัวแก้กลุ่มบรรทัดงบ — amounts ไม่บังคับ ≥ 0 (backend รับค่าติดลบ) */
export const budgetGroupFormSchema = z.object({
  cost_center_id: z.string().nullable(),
  chart_of_accounts_id: z.string().min(1),
  // ส่งต่อรูป DimensionRef ตามที่ LineDimensionStrip สร้าง (ตรวจรูปแบบที่ backend)
  dimensions: z.array(
    z.object({ dimension_id: z.string().min(1) }).passthrough(),
  ),
  amounts: z.array(z.number().finite()).length(12),
});

export type BudgetGroupFormValues = z.infer<typeof budgetGroupFormSchema>;
