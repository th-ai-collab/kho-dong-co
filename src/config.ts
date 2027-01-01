import type { Ke, Layout } from './data/types.ts';

/** Kích thước chung của kệ và lối đi (mét). Sửa ở đây khi có số đo thật. */
export const KT = {
  oRong: 2.7,
  keSau: 1.2,
  tangCao: 1.7,
  /** Từ tâm kệ ra giữa lối đi trước mặt kệ. */
  loi: 2.4,
};

/** Bố trí dùng khi mở app lần đầu. Sau đó admin chỉnh trong trang Quản trị, lưu trong cơ sở dữ liệu. */
export const LAYOUT_DAU: Layout = {
  dai: 40,
  rong: 25,
  ban: [-17.5, 10.5],
  // Từ trong ra cửa: A, B.
  ke: [
    { ma: 'A', x: 1.5, z: -9, goc: 0, o: 12, tang: 3 },
    { ma: 'B', x: 1.5, z: -1.5, goc: 0, o: 12, tang: 3 },
  ],
};

/** Kệ C của bố trí ban đầu cũ. Dữ liệu cũ còn hàng trên kệ này thì vẫn giữ kệ, tới khi chạy `npm run xoa-ke C`. */
export const KE_C_CU: Ke = { ma: 'C', x: 1.5, z: 6, goc: 0, o: 12, tang: 3 };
