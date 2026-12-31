/** Kiểu dữ liệu dùng chung cho giao diện và máy chủ. */
export type Pallet = { sku: string; qty: number; in: string };
export type Motor = { sku: string; desc?: string; min?: number };
/** Một dòng lịch sử: k là loại (Lấy, Nhập, Xuất đơn...), n là số thay đổi, left là số còn lại trên pallet. */
export type SuKien = { id: number; t: string; by: string; k: string; sku: string; n: number; loc: string; to?: string; left: number; don?: string };
export type DongPhieu = { sku: string; n: number };
export type DonHang = {
  ma: string; khach: string; ghiChu: string; tao: string;
  trangThai: 'moi' | 'xong' | 'huy';
  /** Lúc Done hoặc huỷ, và ai bấm. */
  ket?: string; ketBoi?: string;
  hang: DongPhieu[];
  /** Hàng đã lấy, đang giữ cho đơn. Chưa trừ tồn cho tới khi Done. */
  giu: { loc: string; sku: string; n: number }[];
};
/** Một kệ: tâm (x, z) tính từ giữa kho, goc là hướng mặt trước (0, 90, 180, 270 độ). */
export type Ke = { ma: string; x: number; z: number; goc: number; o: number; tang: number };
export type Layout = { dai: number; rong: number; ban: [number, number]; ke: Ke[] };
/** Nhóm hàng (GH28, GV50...) -> các khu được xếp, "A1" là kệ A tầng 1. Không có khoá là xếp đâu cũng được. */
export type Khu = Record<string, string[]>;
export type Kho = {
  /** Tăng sau mỗi thay đổi, để bỏ qua dữ liệu đến trễ. */
  phienBan: number;
  /** Mã vị trí -> pallet; chỗ trống thì không có khoá. */
  pallets: Record<string, Pallet>;
  motors: Record<string, Motor>;
  /** Đơn đang mở, cũ trước; tiếp theo là các đơn vừa kết thúc. */
  don: DonHang[];
  /** 500 dòng mới nhất, mới ở đầu. */
  log: SuKien[];
  /** Số lượng, vị trí, mức tối thiểu đang là số mẫu. */
  mau: boolean;
  layout: Layout;
  khu: Khu;
  /** Đã đặt mật khẩu trang quản trị chưa. */
  coMatKhau: boolean;
};
export type TraLoi = { kho: Kho; ma?: string; logId?: number };
