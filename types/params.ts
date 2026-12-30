export interface ParamsDto {
  search?: string;
  page?: number | string;
  perpage?: number | string;
  sort?: string;
  filter?: string;
  /**
   * id สินค้าคั่น `,` — เหลือเฉพาะเอกสารที่มีบรรทัดของสินค้าตัวใดตัวหนึ่ง (หน้า list
   * PR/PO/GRN/CN/SR/Inventory Adjustment/Price List · ดู `productFilterField`)
   */
  product_id?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  paginate: {
    total: number;
    page: number;
    perpage: number;
    pages: number;
  };
}
