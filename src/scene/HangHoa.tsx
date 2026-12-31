import { useLayoutEffect, useMemo, useRef } from 'react';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import * as T from 'three';
import type { Kho } from '../data/types';
import { conLay, pallet } from '../lib/kho';
import { docMa } from '../lib/ma';
import { soDo, xoay, type Slot } from '../lib/soDo';
import { hinhMotor, hinhPallet, hop } from './hinh';
import type { Mau } from './mau';

const M = new T.Matrix4(), R = new T.Matrix4(), TRANG = new T.Color(1, 1, 1);
const BON = [[-0.27, 0.27], [0.27, 0.27], [-0.27, -0.27], [0.27, -0.27]], HAI = [[-0.27, 0], [0.27, 0]], MOT = [[0, 0]];
/** Đặt vật vào chỗ s, xoay theo hướng kệ; (u, y, v) là lệch so với tâm pallet. */
function dat(s: Slot, co: number, u: number, y: number, v: number) {
  const [x, z] = xoay(s.goc, u, v);
  return M.makeScale(co, co, co).premultiply(R.makeRotationY((s.goc * Math.PI) / 180)).setPosition(s.x + x, s.y + y, s.z + z);
}
/** Cách vẽ motor trên pallet theo cỡ trục: [tỉ lệ, các chỗ đặt]. */
const xep = (truc: number): [number, number[][]] =>
  truc < 28 ? [0.125, BON] : truc === 28 ? [0.15, BON] : truc < 40 ? [0.2, HAI] : truc === 40 ? [0.23, HAI] : [0.31, MOT];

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

type Props = { kho: Kho; chon: string | null; sapToi: string[]; hienTrong: boolean; mau: Mau; onBam: (ids: string[]) => void };

export function HangHoa({ kho, chon, sapToi, hienTrong, mau, onBam }: Props) {
  const gPal = useMemo(hinhPallet, []);
  const gTrong = useMemo(() => hop(1.1, 0.9, 1), []);
  const gMot = useMemo(() => ({ GH: hinhMotor(mau.motor, 'GH'), GV: hinhMotor(mau.motor, 'GV') }), [mau.motor]);
  const { pallets, layout } = kho, { slots } = soDo(layout);

  const datHop = (coHang: boolean, cao: number) => (o: T.InstancedMesh) => {
    let n = 0;
    for (const s of slots) if (!!pallet(kho, s.id) === coHang) o.setMatrixAt(n++, dat(s, 1, 0, cao, 0));
    return n;
  };
  const datMotor = (dong: 'GH' | 'GV') => (o: T.InstancedMesh) => {
    const nong = new T.Color(mau.hot).multiplyScalar(2.2), am = new T.Color(mau.hot).multiplyScalar(1.6), toi = new Set(sapToi);
    let n = 0;
    for (const s of slots) {
      const h = pallet(kho, s.id);
      if (!h || (docMa(h.sku).dong || 'GH') !== dong) continue;
      const [r, cho] = xep(docMa(h.sku).truc);
      for (const [x, z] of cho.slice(0, conLay(kho, s.id))) {
        o.setMatrixAt(n, dat(s, r, x, 0.155, z));
        o.setColorAt(n++, s.id === chon ? nong : toi.has(s.id) ? am : TRANG);
      }
    }
    return n;
  };
  return (
    <>
      <LopVat hinh={gPal} toiDa={slots.length} dat={datHop(true, 0)} phuThuoc={[pallets, layout]} bong><meshLambertMaterial vertexColors /></LopVat>
      {(['GH', 'GV'] as const).map((d) => <LopVat key={d} hinh={gMot[d]} toiDa={slots.length * 4} dat={datMotor(d)} phuThuoc={[kho, layout, chon, sapToi.join(), mau]} bong><meshLambertMaterial vertexColors /></LopVat>)}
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
    slots.forEach((s, i) => ref.current.setMatrixAt(i, dat(s, 1, 0, 0.72, 0)));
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
