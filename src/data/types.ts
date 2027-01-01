/** Kiểu dữ liệu dùng chung cho giao diện và máy chủ. */
/** Một tỉ số (mã) trên pallet, `in` là ngày nhập. */
export type Hang = { sku: string; qty: number; in: string };
/** Một pallet chứa nhiều mã, như nhãn viết tay trên thanh kệ. */
export type Pallet = { v: NhanV; hang: Hang[] };
/** Ký hiệu V1, V2 ghi trên thanh kệ. Rỗng là không ghi. */
export const NHAN_V = ['V1', 'V2', ''] as const;
export type NhanV = (typeof NHAN_V)[number];
export type Motor = { sku: string; desc?: string; min?: number };
/** Một dòng lịch sử: k là loại (Lấy, Nhập, Chuyển...), n là số thay đổi, left là số còn lại của mã đó trên pallet, don chỉ có ở dòng cũ từ thời còn đơn hàng. */
export type SuKien = { id: number; t: string; by: string; k: string; sku: string; n: number; loc: string; to?: string; left: number; don?: string; v?: NhanV };
/** Một kệ: tâm (x, z) tính từ giữa kho, goc là hướng mặt trước (0, 90, 180, 270 độ). */
export type Ke = { ma: string; x: number; z: number; goc: number; o: number; tang: number };
/** ban là điểm vào kho, nơi đường đi bắt đầu (tên cũ từ thời có bàn kho). */
export type Layout = { dai: number; rong: number; ban: [number, number]; ke: Ke[] };
/** Nhóm hàng (GH28, GV50...) -> các khu được xếp, "A1" là kệ A tầng 1. Không có khoá là xếp đâu cũng được. */
export type Khu = Record<string, string[]>;
export type Kho = {
  /** Tăng sau mỗi thay đổi, để bỏ qua dữ liệu đến trễ. */
  phienBan: number;
  /** Mã vị trí -> pallet; chỗ trống thì không có khoá. */
  pallets: Record<string, Pallet>;
  motors: Record<string, Motor>;
  /** 500 dòng mới nhất, mới ở đầu. */
  log: SuKien[];
  /** Số lượng, vị trí, mức tối thiểu đang là số mẫu. */
  mau: boolean;
  layout: Layout;
  khu: Khu;
  /** Đã đặt mật khẩu trang quản trị chưa. */
  coMatKhau: boolean;
};
/** logIds: các dòng lịch sử vừa ghi, để hoàn tác cả lần. */
export type TraLoi = { kho: Kho; logIds?: number[] };
