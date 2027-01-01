import { useLayoutEffect, useMemo, useRef, useState } from 'react';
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

const soThung = (p: Pallet) => { const { cot, sau, lop } = xep(p); return Math.min(tongPallet(p), cot * sau * lop); };
/** Chiều cao cả pallet lẫn thùng. */
const caoHang = (p: Pallet) => { const { co, cot, sau } = xep(p); return 0.155 + Math.ceil(soThung(p) / (cot * sau)) * co[1]; };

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

type Props = { kho: Kho; chon: string | null; catDuoc: Set<string> | null; mau: Mau; onBam: (ids: string[]) => void };

export function HangHoa({ kho, chon, catDuoc, mau, onBam }: Props) {
  const gPal = useMemo(hinhPallet, []);
  const gTrong = useMemo(() => hop(1, 1, 1), []);
  const gThung = useMemo(() => hinhThung(mau.thung), [mau.thung]);
  const { pallets, layout } = kho, { slots } = soDo(layout);

  const datPallet = (o: T.InstancedMesh) => {
    let n = 0;
    for (const s of slots) if (pallet(kho, s.id)) o.setMatrixAt(n++, dat(s, DEU, 0, 0, 0));
    return n;
  };
  /** Chỗ cất được: khối xanh ở chỗ trống, hoặc bọc quanh pallet xếp thêm được. */
  const datXanh = (o: T.InstancedMesh) => {
    let n = 0;
    for (const s of slots) if (catDuoc?.has(s.id)) { const p = pallet(kho, s.id), c = p ? caoHang(p) + 0.1 : 0.9; o.setMatrixAt(n++, dat(s, [1.14, c, 1.12], 0, c / 2 + 0.05, 0)); }
    return n;
  };
  /** Mỗi động cơ một thùng, xếp từ dưới lên, hàng trước ra trước. */
  const datThung = (o: T.InstancedMesh) => {
    let n = 0;
    for (const s of slots) {
      const p = pallet(kho, s.id);
      if (!p) continue;
      const { co, cot, sau } = xep(p), so = soThung(p);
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
      <LopVat hinh={gPal} toiDa={slots.length} dat={datPallet} phuThuoc={[pallets, layout]} bong><meshLambertMaterial vertexColors /></LopVat>
      <LopVat hinh={gThung} toiDa={slots.length * TOI_DA} dat={datThung} phuThuoc={[pallets, layout]} bong><meshLambertMaterial vertexColors /></LopVat>
      {catDuoc && <LopVat hinh={gTrong} toiDa={slots.length} dat={datXanh} phuThuoc={[pallets, layout, [...catDuoc].join()]}><meshBasicMaterial color={mau.post} transparent opacity={0.45} depthWrite={false} /></LopVat>}
      <VungBam key={slots.length} kho={kho} slots={slots} catDuoc={catDuoc} mau={mau.chon} onBam={onBam} />
    </>
  );
}

/**
 * Các khối vô hình phủ mọi chỗ để bắt thao tác bấm. Khi chọn chỗ cất, khối ở chỗ có hàng chỉ cao bằng hàng,
 * để bấm vào chỗ trống nhìn thấy phía sau thì trúng đúng chỗ đó.
 */
function VungBam({ kho, slots, catDuoc, mau, onBam }: { kho: Kho; slots: Slot[]; catDuoc: Set<string> | null; mau: string; onBam: (ids: string[]) => void }) {
  const ref = useRef<T.InstancedMesh>(null!);
  const [tro, setTro] = useState<string | null>(null);
  const { gl, invalidate } = useThree();
  const hinh = useMemo(() => hop(1.25, 1, 1.2), []);
  const vien = useMemo(() => new T.EdgesGeometry(hop(1.28, 1.45, 1.25)), []);
  const chonCho = !!catDuoc, sTro = catDuoc && tro && catDuoc.has(tro) ? soDo(kho.layout).slot[tro] : undefined;
  useLayoutEffect(() => {
    slots.forEach((s, i) => { const p = chonCho ? pallet(kho, s.id) : null, c = p ? caoHang(p) : 1.45; ref.current.setMatrixAt(i, dat(s, [1, c, 1], 0, c / 2, 0)); });
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [slots, chonCho, kho]);
  useLayoutEffect(() => { gl.domElement.style.cursor = sTro ? 'pointer' : ''; invalidate(); }, [sTro, gl, invalidate]);
  const trung = (e: ThreeEvent<MouseEvent>) => e.intersections.filter((i) => i.object === ref.current).map((i) => slots[i.instanceId!].id);
  const bam = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 6) return; // đang xoay kho, không phải bấm chọn
    onBam(trung(e));
  };
  return (
    <>
      <instancedMesh ref={ref} args={[hinh, undefined, slots.length]} frustumCulled={false} onClick={bam}
        onPointerMove={(e) => { if (chonCho && e.pointerType === 'mouse') setTro(trung(e)[0] ?? null); }} onPointerOut={() => setTro(null)}>
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </instancedMesh>
      {sTro && <lineSegments geometry={vien} position={[sTro.x, sTro.y + 0.72, sTro.z]} rotation-y={(sTro.goc * Math.PI) / 180} renderOrder={6}><lineBasicMaterial color={mau} depthTest={false} transparent /></lineSegments>}
    </>
  );
}
