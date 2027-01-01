import type { Layout } from './data/types.ts';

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
  // Từ trong ra cửa: A, B. Ô 01 của hai kệ thẳng hàng nhau.
  ke: [
    { ma: 'A', x: 1.5, z: -9, goc: 0, o: 12, tang: 3 },
    { ma: 'B', x: -1.2, z: -1.5, goc: 0, o: 10, tang: 3 },
  ],
};

/** Bố trí ban đầu trước đây. Dữ liệu cũ còn hàng ở chỗ đã bỏ thì giữ bố trí này, tới khi chạy `npm run thu-gon`. */
export const LAYOUT_CU: Layout = {
  ...LAYOUT_DAU,
  ke: ['A', 'B', 'C'].map((ma, i) => ({ ma, x: 1.5, z: -9 + i * 7.5, goc: 0, o: 12, tang: 3 })),
};
