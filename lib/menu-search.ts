/** หนึ่งรายการเมนูที่ค้นหาได้ — `label`/`trail` แปลตามภาษาปัจจุบันมาแล้ว */
export interface MenuSearchEntry {
  readonly label: string;
  /** ชื่อหัวข้อที่ครอบอยู่ เช่น "System Administration › Workflow" */
  readonly trail: string;
  readonly path: string;
}

const tokensOf = (text: string) =>
  text
    .toLowerCase()
    .split(/[\s/-]+/)
    .filter(Boolean);

/**
 * คะแนนความตรงของเมนูกับคำค้น (น้อย = ตรงกว่า) — `null` = ไม่ตรง
 *
 * path เป็นภาษาอังกฤษเสมอ การค้นจาก path ด้วยจึงทำให้พิมพ์ "purchase" ได้แม้หน้าจอ
 * เป็นภาษาไทย และตัวย่อจากส่วนท้ายของ path ทำให้พิมพ์ "grn" เจอ goods-receive-note
 */
function matchRank(entry: MenuSearchEntry, query: string): number | null {
  const label = entry.label.toLowerCase();
  // ตรงทั้งชื่อมาก่อน — "vendor" ต้องได้หน้า Vendor ไม่ใช่ Vendor Management
  if (label === query) return -1;
  if (label.startsWith(query)) return 0;

  const lastSegment = entry.path.split("/").at(-1) ?? "";
  const initials = tokensOf(lastSegment)
    .map((word) => word[0])
    .join("");
  if (initials.length > 1 && initials === query) return 0;

  if (label.includes(query)) return 1;

  const haystack = `${label} ${entry.trail} ${entry.path}`.toLowerCase();
  const words = tokensOf(query);
  return words.length > 0 && words.every((word) => haystack.includes(word))
    ? 2
    : null;
}

/** กรองและเรียงเมนูตามคำค้น — คะแนนเท่ากันคงลำดับเดิมของเมนู */
export function searchMenu<T extends MenuSearchEntry>(
  entries: readonly T[],
  rawQuery: string,
): T[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return [];
  return entries
    .map((entry) => ({ entry, rank: matchRank(entry, query) }))
    .filter((r): r is { entry: T; rank: number } => r.rank !== null)
    .sort((a, b) => a.rank - b.rank)
    .map((r) => r.entry);
}
