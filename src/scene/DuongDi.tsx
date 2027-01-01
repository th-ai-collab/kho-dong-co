import { useMemo } from 'react';
import * as T from 'three';
import type { Layout } from '../data/types';
import { soDo, type Slot } from '../lib/soDo';
import { hop } from './hinh';

/** Khối vàng ở chỗ được chọn và đường đi từ cửa kho. */
export function DuongDi({ layout, slot, mau }: { layout: Layout; slot: Slot; mau: string }) {
  const khoi = useMemo(() => hop(1.28, 1.45, 1.25), []);
  const canh = useMemo(() => new T.EdgesGeometry(khoi), [khoi]);
  const diem = useMemo(() => [[layout.ban[0], layout.rong / 2] as [number, number], ...soDo(layout).duongToi(slot)], [layout, slot]), xoayY = (slot.goc * Math.PI) / 180;
  return (
    <>
      <group position={[slot.x, slot.y + 0.72, slot.z]} rotation-y={xoayY}>
        <mesh geometry={khoi} renderOrder={5}><meshBasicMaterial color={mau} transparent opacity={0.42} depthTest={false} depthWrite={false} /></mesh>
        <lineSegments geometry={canh} renderOrder={6}><lineBasicMaterial color={mau} depthTest={false} transparent /></lineSegments>
      </group>
      {diem.slice(1).map(([c, d], i) => {
        const [a, b] = diem[i];
        return <mesh key={i} position={[(a + c) / 2, 0.05, (b + d) / 2]} scale={[Math.abs(c - a) + 0.26, 0.05, Math.abs(d - b) + 0.26]}><boxGeometry /><meshBasicMaterial color={mau} /></mesh>;
      })}
      <group position={[slot.x, 0, slot.z]} rotation-y={xoayY}><mesh position={[0, 0.1, 1.05]} rotation-x={-Math.PI / 2} scale={[1, 1, 0.2]}><coneGeometry args={[0.42, 0.8, 3]} /><meshBasicMaterial color={mau} /></mesh></group>
    </>
  );
}
