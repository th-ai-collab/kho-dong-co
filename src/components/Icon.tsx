/** Bộ icon nét, cùng khung 24 và độ dày, vẽ theo màu chữ xung quanh. */
const NET = {
  don: 'M8 4H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2M8 3h8v4H8zM8 12h8M8 16h5',
  tra: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5',
  nhap: 'M12 3v11M7.5 9.5 12 14l4.5-4.5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  ton: 'M3 21V8l9-5 9 5v13M7 21v-9h10v9M7 16.5h10',
  log: 'M12 7v5l3.5 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  lui: 'M15 5l-7 7 7 7',
  xong: 'M5 12.5l4.5 4.5L19 7.5',
  nguoi: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c.6-4 3.8-6 8-6s7.4 2 8 6',
  ke: 'M3 4h18v5H3zM3 15h18v5H3zM9 4v5M15 4v5M9 15v5M15 15v5',
  khu: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  xep: 'M4 8h13M13 4l4 4-4 4M20 16H7M11 12l-4 4 4 4',
  thoat: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',
  quantri: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.500a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM8 14.500a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  xoay: 'M20 11a8 8 0 1 0-2.3 6.700M20 5v6h-6',
  dong: 'M6 6l12 12M18 6L6 18',
};
export type TenIcon = keyof typeof NET;
export const Icon = ({ ten, co = 22 }: { ten: TenIcon; co?: number }) => (
  <svg className="icon" width={co} height={co} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={NET[ten]} /></svg>
);
