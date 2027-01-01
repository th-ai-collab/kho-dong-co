import { useLayoutEffect, useMemo, useRef } from 'react';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import * as T from 'three';
import type { Kho, Pallet } from '../data/types';
import { pallet, tongPallet } from '../lib/kho';
import { docMa } from '../lib/ma';
import { soDo, xoay, type Slot } from '../lib/soDo';
import { hinhPallet, hinhThung, hop } from './hinh';
import type { Mau } from './mau';

const M = new T.Matrix4(), R = new T.Matrix4(), C = new T.Color();
/** Đặt vật vào chỗ s, xoay theo hướng kệ; (u, y, v) là lệch so với tâm pallet. */
function dat(s: Slot, co: [number, number, number], u: number, y: number, v: number) {
  const [x, z] = xoay(s.goc, u, v);
  return M.makeScale(...co).premultiply(R.makeRotationY((s.goc * Math.PI) / 180)).setPosition(s.x + x, s.y + y, s.z + z);
}
const DEU: [number, number, number] = [1, 1, 1], TOI_DA = 24;
/** Cách xếp thùng: cỡ trục 50 là thùng to. Trả về cỡ thùng, số cột, số hàng sâu, số lớp. */
const xep = (p: Pallet): { co: [number, number, number]; cot: number; sau: number; lop: number } =>
  p.hang.some((h) => docMa(h.sku).truc >= 50) ? { co: [0.54, 0.52, 0.53], cot: 2, sau: 2, lop: 2 } : { co: [0.36, 0.34, 0.53], cot: 3, sau: 2, lop: 4 };

type Lop = { hinh: T.BufferGeometry; toiDa: number; dat: (o: T.InstancedMesh) => number; phuThuoc: unknown[]; children: React.ReactNode; bong?: boolean };

/** Một lớp vật giống nhau, vẽ bằng một lệnh. `dat` đặt từng vật và trả về số lượng. */
function LopVat({ hinh, toiDa, dat, phuThuoc, children, bong }: Lop) {
  const ref = useRef<T.InstancedMesh>(null!);
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    const o = ref.current;
    o.count = dat(o);
    o.visible = o.count > 0;
    o.instanceMatrix.needsUpdate = true;
    if (o.instanceColor) o.instanceColor.needsUpdate = true;
    invalidate();
  }, [hinh, invalidate, ...phuThuoc]);
  return <instancedMesh ref={ref} args={[hinh, undefined, toiDa]} castShadow={bong} receiveShadow={bong} frustumCulled={false}>{children}</instancedMesh>;
}

type Props = { kho: Kho; chon: string | null; hienTrong: boolean; mau: Mau; onBam: (ids: string[]) => void };

export function HangHoa({ kho, chon, hienTrong, mau, onBam }: Props) {
  const gPal = useMemo(hinhPallet, []);
  const gTrong = useMemo(() => hop(1.1, 0.9, 1), []);
  const gThung = useMemo(() => hinhThung(mau.thung), [mau.thung]);
  const { pallets, layout } = kho, { slots } = soDo(layout);

  const datHop = (coHang: boolean, cao: number) => (o: T.InstancedMesh) => {
    let n = 0;
    for (const s of slots) if (!!pallet(kho, s.id) === coHang) o.setMatrixAt(n++, dat(s, DEU, 0, cao, 0));
    return n;
  };
  /** Mỗi động cơ một thùng, xếp từ dưới lên, hàng trước ra trước. */
  const datThung = (o: T.InstancedMesh) => {
    let n = 0;
    for (const s of slots) {
      const p = pallet(kho, s.id);
      if (!p) continue;
      const { co, cot, sau, lop } = xep(p), so = Math.min(tongPallet(p), cot * sau * lop);
      for (let i = 0; i < so; i++) {
        const c = i % cot, d = Math.floor(i / cot) % sau, l = Math.floor(i / (cot * sau));
        o.setMatrixAt(n, dat(s, co, (c - (cot - 1) / 2) * (co[0] + 0.01), 0.155 + l * co[1], ((sau - 1) / 2 - d) * (co[2] + 0.01)));
        o.setColorAt(n, C.setScalar(0.88 + ((n * 7) % 5) * 0.05)); // gỗ đậm nhạt khác nhau một chút
        n++;
      }
    }
    return n;
  };
  return (
    <>
      <LopVat hinh={gPal} toiDa={slots.length} dat={datHop(true, 0)} phuThuoc={[pallets, layout]} bong><meshLambertMaterial vertexColors /></LopVat>
      <LopVat hinh={gThung} toiDa={slots.length * TOI_DA} dat={datThung} phuThuoc={[pallets, layout]} bong><meshLambertMaterial vertexColors /></LopVat>
      {hienTrong && <LopVat hinh={gTrong} toiDa={slots.length} dat={datHop(false, 0.5)} phuThuoc={[pallets, layout]}><meshBasicMaterial color={mau.post} transparent opacity={0.4} depthWrite={false} /></LopVat>}
      <VungBam key={slots.length} slots={slots} onBam={onBam} />
    </>
  );
}

/** Các khối vô hình phủ mọi chỗ để bắt thao tác bấm. */
function VungBam({ slots, onBam }: { slots: Slot[]; onBam: (ids: string[]) => void }) {
  const ref = useRef<T.InstancedMesh>(null!);
  const hinh = useMemo(() => hop(1.25, 1.45, 1.2), []);
  useLayoutEffect(() => {
    slots.forEach((s, i) => ref.current.setMatrixAt(i, dat(s, DEU, 0, 0.72, 0)));
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [slots]);
  const bam = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 6) return; // đang xoay kho, không phải bấm chọn
    onBam(e.intersections.filter((i) => i.object === ref.current).map((i) => slots[i.instanceId!].id));
  };
  return <instancedMesh ref={ref} args={[hinh, undefined, slots.length]} frustumCulled={false} onClick={bam}><meshBasicMaterial transparent opacity={0} depthWrite={false} /></instancedMesh>;
}
