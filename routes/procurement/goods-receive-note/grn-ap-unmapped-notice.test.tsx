import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { IntlProvider } from "use-intl";
import { describe, expect, it } from "vitest";
import en from "@/messages/en.json";
import type { GrnApUnmappedProduct } from "@/types/goods-receive-note";
import { GrnApUnmappedNotice } from "./grn-ap-unmapped-notice";

const m = en.procurement.goodsReceiveNote;

const product = (
  over: Partial<GrnApUnmappedProduct>,
): GrnApUnmappedProduct => ({
  id: "p1",
  code: "11110003",
  name: "Australian Sirloin",
  item_group_id: "g1",
  item_group_code: "1111",
  item_group_name: "MEAT & POULTRY",
  ...over,
});

const renderNotice = (products: GrnApUnmappedProduct[], isPending = false) =>
  render(
    <MemoryRouter>
      <IntlProvider locale="en" messages={en}>
        <GrnApUnmappedNotice products={products} isPending={isPending} />
      </IntlProvider>
    </MemoryRouter>,
  );

describe("GrnApUnmappedNotice — สินค้าที่ยังไม่ผูกบัญชี Inventory ในแท็บ JV", () => {
  it("ไม่แสดงอะไรเมื่อสินค้าผูกบัญชีครบ", () => {
    const { container } = renderNotice([]);
    expect(container).toBeEmptyDOMElement();
  });

  it("รวมสินค้าตาม item group · ลิงก์เดียวต่อกลุ่มไปหน้าหมวดหมู่พร้อมรหัสกลุ่ม", () => {
    renderNotice([
      product({}),
      product({ id: "p2", code: "11110004", name: "Wagyu Striploin" }),
    ]);

    const notice = screen.getByRole("status");
    expect(notice).toHaveTextContent("2 products have no Inventory Account");
    expect(notice).toHaveTextContent("1111 · MEAT & POULTRY");
    expect(notice).toHaveTextContent(
      "11110003 Australian Sirloin, 11110004 Wagyu Striploin",
    );
    const links = within(notice).getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveTextContent(m.apUnmappedMapGroup);
    expect(links[0]).toHaveAttribute(
      "href",
      "/product-management/category?search=1111",
    );
  });

  it("สินค้าที่ไม่มี item group ลิงก์ไปหน้าสินค้าให้กำหนดกลุ่มก่อน", () => {
    renderNotice([
      product({
        id: "p9",
        item_group_id: null,
        item_group_code: null,
        item_group_name: null,
      }),
    ]);

    expect(screen.getByRole("status")).toHaveTextContent(m.apUnmappedNoGroup);
    expect(
      screen.getByRole("link", { name: m.apUnmappedSetGroup }),
    ).toHaveAttribute("href", "/product-management/product/p9");
  });

  it("ข้อความตามสถานะ: ค้างอยู่ = ผูกแล้วกดลองอีกครั้ง · ยังไม่ถึงขั้นวางบิล = ผูกก่อน", () => {
    const { rerender } = renderNotice([product({})], true);
    expect(screen.getByRole("status")).toHaveTextContent(m.apUnmappedPending);

    rerender(
      <MemoryRouter>
        <IntlProvider locale="en" messages={en}>
          <GrnApUnmappedNotice products={[product({})]} isPending={false} />
        </IntlProvider>
      </MemoryRouter>,
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      m.apUnmappedBeforeBilling,
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "1 product has no Inventory Account",
    );
  });
});
