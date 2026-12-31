import { KT } from '../config.ts';
import type { Ke, Layout } from '../data/types.ts';

export type Slot = {
  id: string; ke: string; o: number; tang: number; ben: 'T' | 'P'; goc: number; soTang: number;
  x: number; y: number; z: number;
  /** Chỗ đứng ở lối đi, và chỗ sát kệ. */
  loi: [number, number]; sat: [number, number];
  /** Quãng đường đi bộ từ bàn kho (mét). */
  met: number;
};
export type SoDo = { slots: Slot[]; slot: Record<string, Slot | undefined>; duongToi: (s: Slot) => [number, number][] };

export const oSo = (o: number) => String(o).padStart(2, '0');
export const moTa = (s: Slot) => `Kệ ${s.ke}, ô ${oSo(s.o)}, tầng ${s.tang}, bên ${s.ben === 'T' ? 'trái' : 'phải'}`;
export const keDai = (k: Ke) => k.o * KT.oRong;

/** Đổi toạ độ theo kệ (u dọc kệ, v ra trước mặt kệ) sang toạ độ kho. */
export function xoay(goc: number, u: number, v: number): [number, number] {
  const a = (goc * Math.PI) / 180, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
  return [u * c + v * s, v * c - u * s];
}
/** Nửa bề ngang và nửa bề sâu của kệ trên mặt bằng, sau khi xoay. */
export const nuaCo = (k: Ke): [number, number] => (k.goc % 180 ? [KT.keSau / 2, keDai(k) / 2] : [keDai(k) / 2, KT.keSau / 2]);

const O = 0.5, HUONG = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** Loang từ bàn kho ra khắp lối đi, vòng qua kệ, để biết đường ngắn nhất tới mọi chỗ. */
function loang(l: Layout) {
  const nx = Math.round(l.dai / O), nz = Math.round(l.rong / O);
  const oi = (x: number, z: number) => [Math.floor((x + l.dai / 2) / O), Math.floor((z + l.rong / 2) / O)] as const;
  const xa = new Int32Array(nx * nz).fill(-1), chan = new Uint8Array(nx * nz);
  for (const k of l.ke) {
    const [a, b] = nuaCo(k), le = 0.3;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x = (i + 0.5) * O - l.dai / 2, z = (j + 0.5) * O - l.rong / 2;
      if (Math.abs(x - k.x) < a + le && Math.abs(z - k.z) < b + le) chan[j * nx + i] = 1;
    }
  }
  const trong = (i: number, j: number) => i >= 0 && j >= 0 && i < nx && j < nz && !chan[j * nx + i];
  const [i0, j0] = oi(...l.ban);
  const hang: number[] = [];
  if (trong(i0, j0)) { xa[j0 * nx + i0] = 0; hang.push(j0 * nx + i0); }
  for (let q = 0; q < hang.length; q++) {
    const c = hang[q], i = c % nx, j = (c - i) / nx;
    for (const [di, dj] of HUONG) if (trong(i + di, j + dj)) {
      const m = (j + dj) * nx + i + di;
      if (xa[m] < 0) { xa[m] = xa[c] + 1; hang.push(m); }
    }
  }
  const met = (x: number, z: number) => { const [i, j] = oi(x, z); const d = trong(i, j) ? xa[j * nx + i] : -1; return d < 0 ? Infinity : d * O; };
  /** Đường từ bàn kho tới (x, z), chỉ gồm các đoạn ngang và dọc. `h` là hướng ưu tiên khi rời đích. */
  function duong(x: number, z: number, h: number): [number, number][] {
    let [i, j] = oi(x, z);
    // Mỗi đoạn là một đường ngang (giữ z) hoặc dọc (giữ x); khúc cua là giao của hai đoạn liền nhau.
    const doan: { ngang: boolean; giu: number }[] = [];
    while (trong(i, j) && xa[j * nx + i] > 0) {
      const d = xa[j * nx + i];
      const di = (k: number) => { const [a, b] = HUONG[k]; return trong(i + a, j + b) && xa[(j + b) * nx + i + a] === d - 1; };
      const thang = di(h);
      // Đi thẳng tới khi nào còn gần hơn, để đường ít khúc cua.
      if (!thang) h = [0, 1, 2, 3].find(di)!;
      if (!thang || !doan.length) { const ngang = h < 2; doan.push({ ngang, giu: ngang ? (j + 0.5) * O - l.rong / 2 : (i + 0.5) * O - l.dai / 2 }); }
      i += HUONG[h][0]; j += HUONG[h][1];
    }
    if (!doan.length) doan.push({ ngang: true, giu: z });
    // Đoạn đầu và cuối đi qua đúng đích và bàn kho, bỏ sai số do chia ô.
    doan[0].giu = doan[0].ngang ? z : x;
    if (doan.length === 1) doan.push({ ngang: !doan[0].ngang, giu: 0 });
    const cuoi = doan[doan.length - 1];
    cuoi.giu = cuoi.ngang ? l.ban[1] : l.ban[0];
    const cua = doan.slice(1).map((d, n): [number, number] => (d.ngang ? [doan[n].giu, d.giu] : [d.giu, doan[n].giu]));
    return [l.ban, ...cua.reverse(), [x, z]];
  }
  return { met, duong };
}

const nho = new WeakMap<Layout, SoDo>();
export function soDo(l: Layout): SoDo {
  const co = nho.get(l);
  if (co) return co;
  const f = loang(l);
  const slots = l.ke.flatMap((k) => {
    const ds: Slot[] = [];
    for (let o = 1; o <= k.o; o++) for (let tang = 1; tang <= k.tang; tang++) for (const ben of ['T', 'P'] as const) {
      const u = (o - 0.5 - k.o / 2) * KT.oRong + (ben === 'T' ? -0.65 : 0.65);
      const o3 = (v: number): [number, number] => { const [x, z] = xoay(k.goc, u, v); return [k.x + x, k.z + z]; };
      const [x, z] = o3(0), loi = o3(KT.loi);
      ds.push({ id: `${k.ma}-${oSo(o)}-${tang}${ben}`, ke: k.ma, o, tang, ben, goc: k.goc, soTang: k.tang, x, z, y: 0.12 + (tang - 1) * KT.tangCao, loi, sat: o3(0.75), met: Math.round(f.met(...loi) + KT.loi - KT.keSau / 2) });
    }
    return ds;
  });
  const kq: SoDo = {
    slots, slot: Object.fromEntries(slots.map((s) => [s.id, s])),
    duongToi: (s) => [...f.duong(...s.loi, s.goc % 180 ? (s.goc === 90 ? 2 : 3) : s.goc === 0 ? 1 : 0), s.sat],
  };
  nho.set(l, kq);
  return kq;
}

/** Các lý do bố trí này chưa dùng được. Rỗng là hợp lệ. */
export function kiemLayout(l: Layout): string[] {
  const loi: string[] = [], le = 0.01;
  const trung = l.ke.map((k) => k.ma).filter((m, i, a) => a.indexOf(m) !== i);
  if (trung.length) loi.push(`Trùng tên kệ ${trung.join(', ')}.`);
  for (const k of l.ke) {
    const [a, b] = nuaCo(k);
    if (Math.abs(k.x) + a > l.dai / 2 + le || Math.abs(k.z) + b > l.rong / 2 + le) loi.push(`Kệ ${k.ma} vượt ra ngoài kho.`);
    if (Math.abs(k.x - l.ban[0]) < a + 1 && Math.abs(k.z - l.ban[1] - 0.5) < b + 1) loi.push(`Kệ ${k.ma} đè lên bàn kho.`);
  }
  l.ke.forEach((k, i) => l.ke.slice(i + 1).forEach((m) => {
    const [a, b] = nuaCo(k), [c, d] = nuaCo(m);
    if (Math.abs(k.x - m.x) < a + c - le && Math.abs(k.z - m.z) < b + d - le) loi.push(`Kệ ${k.ma} và kệ ${m.ma} chồng lên nhau.`);
  }));
  if (!loi.length) for (const k of l.ke) if (soDo(l).slots.some((s) => s.ke === k.ma && !Number.isFinite(s.met))) loi.push(`Không có lối đi tới mặt trước kệ ${k.ma}.`);
  return loi;
}

/** Các khu của một nhóm hàng, dạng "A1" là kệ A tầng 1. */
export const khuCua = (s: { ke: string; tang: number }) => s.ke + s.tang;
