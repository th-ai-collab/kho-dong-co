import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Layout } from '../data/types';
import { nuaCo, xoay, type Slot } from '../lib/soDo';
import type { GocNhin } from './KhoCanh';

const GIUA = new T.Vector3(0, 0, 1), HUONG = new T.Vector3(-0.14, 0.8, 0.85).normalize(), v = new T.Vector3();
type Bay = { tu: T.Vector3; den: T.Vector3; nhinTu: T.Vector3; nhinDen: T.Vector3; ms: number; t0?: number };

/** Điều khiển góc nhìn, bay tới chỗ được chọn, và đặt nhãn mã vị trí lên màn hình. */
export function MayQuay({ layout, slot, keo, goc, nhan }: { layout: Layout; slot?: Slot; keo: boolean; goc: GocNhin; nhan: RefObject<HTMLDivElement | null> }) {
  const { camera, gl, size, invalidate } = useThree();
  const bay = useRef<Bay | null>(null);
  const lanDau = useRef(true);
  const oc = useMemo(() => {
    const o = new OrbitControls(camera, gl.domElement);
    o.enableDamping = false; o.maxPolarAngle = 1.5; o.minDistance = 4; o.maxDistance = 130;
    o.target.copy(GIUA);
    return o;
  }, [camera, gl]);

  useEffect(() => {
    const ve = () => invalidate(), dung = () => { bay.current = null; };
    oc.connect(gl.domElement);
    oc.addEventListener('change', ve);
    oc.addEventListener('start', dung);
    return () => { oc.removeEventListener('change', ve); oc.removeEventListener('start', dung); oc.dispose(); };
  }, [oc, gl, invalidate]);

  // Đang chọn chỗ cất thì một ngón là trượt dọc kệ, không phải xoay.
  useEffect(() => { oc.touches.ONE = keo ? T.TOUCH.PAN : T.TOUCH.ROTATE; oc.screenSpacePanning = !keo; }, [oc, keo]);

  const dich = goc.kieu === 'cho' ? slot?.id : undefined;
  useEffect(() => {
    if (goc.kieu === 'giu') return;
    const ti = size.width / size.height, hep = goc.kieu === 'ke' && size.width <= 640;
    // Màn hẹp: thu cả dãy kệ vào thì các chỗ quá nhỏ để bấm, nên chỉ lùi ra vài ô quanh chỗ đang tô.
    const gan = slot && (goc.kieu === 'cho' || hep), k = hep ? 1.9 : ti < 1 ? 1.15 : 1;
    // Điểm lệch so với chỗ được chọn, tính theo hướng mặt trước kệ, để luôn nhìn vào mặt kệ.
    const quanh = (u: number, y: number, w: number) => { const [x, z] = xoay(slot!.goc, u, w); return new T.Vector3(slot!.x + x, slot!.y + y, slot!.z + z); };
    const den = gan ? quanh(-4.5 * k, 8.5 * k, 12 * k) : HUONG.clone().multiplyScalar(Math.max(50, 66 / Math.min(ti, 1.6))).add(GIUA);
    const nhinDen = gan ? quanh(-1, 0.5, 1) : GIUA.clone();
    if (goc.kieu === 'ke' && !gan) {
      const canh = layout.ke.map((r) => { const [a, b] = nuaCo(r); return [r.x - a, r.x + a, r.z - b, r.z + b]; }), [x0, x1, z0, z1] = [Math.min, Math.max, Math.min, Math.max].map((f, i) => f(...canh.map((c) => c[i])));
      nhinDen.set((x0 + x1) / 2, 2, (z0 + z1) / 2);
      const nua = Math.tan((19 * Math.PI) / 180); // nửa góc nhìn 38°
      den.set(0, 0.7, 0.85).normalize().multiplyScalar(Math.max((x1 - x0) / 2 / Math.min(ti, 1.9), (z1 - z0) / 2) * 1.16 / nua + (z1 - z0) / 2).add(nhinDen);
    }
    const ngay = lanDau.current || matchMedia('(prefers-reduced-motion:reduce)').matches;
    lanDau.current = false;
    bay.current = { tu: camera.position.clone(), den, nhinTu: oc.target.clone(), nhinDen, ms: ngay ? 1 : 900 };
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goc, dich]);

  useFrame(() => {
    const b = bay.current;
    if (b) {
      const t = performance.now();
      b.t0 ??= t - (b.ms === 1 ? 1 : 0);
      const k = Math.min(1, (t - b.t0) / b.ms), e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
      camera.position.lerpVectors(b.tu, b.den, e);
      oc.target.lerpVectors(b.nhinTu, b.nhinDen, e);
      if (k === 1) bay.current = null; else invalidate();
    }
    oc.update();
    camera.updateMatrixWorld();
    const n = nhan.current;
    if (!n || !slot) return;
    v.set(slot.x, slot.y + 1.55, slot.z).project(camera);
    n.style.transform = `translate(${((v.x + 1) / 2) * size.width}px,${((1 - v.y) / 2) * size.height}px) translate(-50%,calc(-100% - 10px))`;
    n.style.visibility = v.z < 1 ? '' : 'hidden';
  });
  return null;
}
