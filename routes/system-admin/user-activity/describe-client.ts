export type ClientKind = "desktop" | "mobile" | "app" | "script";

export interface ClientInfo {
  readonly kind: ClientKind;
  /** ชื่อโปรแกรม + เลขรุ่นหลัก เช่น "Chrome 161" — `app` ไม่มีชื่อ ให้ผู้เรียกแปลเอง */
  readonly name: string;
  readonly os: string;
}

// ลำดับสำคัญ: Edge/Opera/Headless ใส่ "Chrome/" มาด้วย และ Chrome ใส่ "Safari/" มาด้วย
const BROWSERS: readonly [RegExp, string][] = [
  [/HeadlessChrome\/(\d+)/, "Headless Chrome"],
  [/Edg(?:e|A|iOS)?\/(\d+)/, "Edge"],
  [/OPR\/(\d+)/, "Opera"],
  [/SamsungBrowser\/(\d+)/, "Samsung Internet"],
  [/(?:Firefox|FxiOS)\/(\d+)/, "Firefox"],
  [/(?:Chrome|CriOS)\/(\d+)/, "Chrome"],
  [/Version\/(\d+)[\d.]* (?:Mobile\/\S+ )?Safari\//, "Safari"],
];

// iPhone/iPad/Android ก่อน — UA ของมันมีคำว่า "Mac OS X" / "Linux" ปนอยู่
const SYSTEMS: readonly [RegExp, string][] = [
  [/iPhone/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/Windows/, "Windows"],
  [/Macintosh|Mac OS X/, "macOS"],
  [/CrOS/, "ChromeOS"],
  [/Linux/, "Linux"],
];

/**
 * แปลง user agent เป็นชื่อที่คนอ่านออก ("Chrome 161" บน "Windows")
 *
 * ค่าดิบยาวเกือบเหมือนกันทุกแถว คนที่กำลังหาการเข้าระบบแปลก ๆ จึงมองไม่ออกว่าแถวไหนต่าง
 * ของที่ไม่ใช่เบราว์เซอร์ (curl, Python-urllib, node) แยกเป็น `script` เพราะนั่นคือแถวที่ควรสะดุดตา
 * ไม่รู้จักจริง ๆ คืนคำแรกของค่าดิบ ไม่เดา
 *
 * @returns `null` เมื่อไม่ได้บันทึก user agent ไว้
 */
export function describeClient(userAgent: string | null): ClientInfo | null {
  const ua = userAgent?.trim();
  if (!ua) return null;

  // แอปมือถือ (Flutter) เรียก API ด้วย http client ของ Dart
  if (/^Dart\//.test(ua)) return { kind: "app", name: "", os: "" };

  const os = SYSTEMS.find(([re]) => re.test(ua))?.[1] ?? "";
  for (const [re, name] of BROWSERS) {
    const version = re.exec(ua)?.[1];
    if (!version) continue;
    const kind =
      name === "Headless Chrome"
        ? "script"
        : /iPhone|iPad|Android/.test(os)
          ? "mobile"
          : "desktop";
    return { kind, name: `${name} ${version}`, os };
  }

  // หน้าตาเป็นเบราว์เซอร์แต่ไม่รู้จักยี่ห้อ — อย่าเรียกว่าสคริปต์
  if (/^Mozilla\//.test(ua)) return { kind: "desktop", name: os ? "" : ua, os };

  const [product, version] = ua.split(/\s+/)[0].split("/");
  const major = version?.split(".")[0];
  return { kind: "script", name: major ? `${product} ${major}` : product, os };
}

/**
 * IP แบบที่คนใช้เทียบกัน — backend ส่ง IPv4 มาในรูป IPv6 (`::ffff:184.82.219.152`)
 * และ `::1` คือเรียกจากเครื่องเซิร์ฟเวอร์เอง
 */
export function formatIp(ip: string | null | undefined): string {
  if (!ip) return "";
  if (ip === "::1" || ip === "127.0.0.1") return "localhost";
  return ip.replace(/^::ffff:/i, "");
}
