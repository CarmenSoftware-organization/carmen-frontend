/**
 * ไฮไลต์ส่วนของข้อความที่ตรงกับคำค้น
 *
 * ใช้กับตารางที่กรองในหน่วยความจำแล้วยังเหลือหลายสิบแถว — คนกวาดตาหาว่าแถวนี้
 * ติดมาเพราะคำไหน ถ้าไม่ไฮไลต์ก็ต้องอ่านทั้งแถวเทียบเอง
 *
 * `query` ถูก escape ก่อนเข้า RegExp — คนพิมพ์ `(` หรือ `[` ลงช่องค้นได้ ถ้าไม่
 * escape จะพังเป็น SyntaxError กลางการ render ไม่ใช่แค่หาไม่เจอ
 *
 * @param text - ข้อความเต็มของเซลล์
 * @param query - คำค้นดิบจากช่องค้น
 * @param matchWords - ไฮไลต์ทีละคำด้วย สำหรับช่องค้นที่จับคู่แยกคำ ("purchase workflow")
 * @example
 * <HighlightText text={row.original.name} query={search} />
 */
export const HighlightText = ({
  text,
  query,
  matchWords = false,
}: {
  readonly text: string;
  readonly query: string;
  readonly matchWords?: boolean;
}) => {
  "use no memo";
  if (!text) return null;
  if (!query.trim()) return <>{text}</>;

  // ทั้งวลีมาก่อนรายคำ — alternation เลือกตัวซ้ายก่อน วลีที่ติดกันจึงได้แถบเดียวไม่ขาด
  const terms = matchWords
    ? [
        query.trim(),
        ...query
          .trim()
          .split(/[\s/-]+/)
          .filter(Boolean),
      ]
    : [query];
  const escaped = terms
    .map((term) => term.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`))
    .join("|");
  // split ด้วย capturing group → index คี่คือส่วนที่ตรงคำค้นเสมอ
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));

  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <mark
            key={`${i}-${part}`}
            // เหลืองปากกาเน้นข้อความมาตรฐาน ไม่ใช่ token ของธีม — และ **ตรึงสี
            // ตัวอักษรเป็นดำ** ไม่ใช่ `text-foreground` เพราะใน dark mode ตัวนั้น
            // เกือบขาว วางบนพื้นเหลืองแล้วอ่านไม่ออก (กับดักเดียวกับ badge นับ
            // notification) พื้นเหลืองเป็นสีเดียวกันทั้งสองธีมอยู่แล้ว
            className="rounded-sm bg-yellow-200 font-bold text-neutral-900"
          >
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  );
};
