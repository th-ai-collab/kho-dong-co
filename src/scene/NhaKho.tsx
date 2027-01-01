import { useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import { KT } from '../config';
import type { Ke, Layout } from '../data/types';
import { keDai, oSo } from '../lib/soDo';
import { chuTexture, gop, hop } from './hinh';
import type { Mau } from './mau';

const XANH = '#12408f';
const dem = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const rad = (goc: number) => (goc * Math.PI) / 180;

/** Sàn, tường, vạch lối đi, số ô, bàn kho. */
export function NhaKho({ layout, mau }: { layout: Layout; mau: Mau }) {
  const nhieuNhat = Math.max(...layout.ke.map((k) => k.o)), { dai, rong, ban } = layout, X = dai / 2, Z = rong / 2;
  const soO = useMemo(() => dem(nhieuNhat).map((o) => chuTexture(oSo(o), 128, 96, 84, mau.mark)), [mau, nhieuNhat]);
  const tuong: [number, number, number, number, number, number][] = [
    [dai + 0.3, 1.1, 0.3, 0, 0.55, -Z], [0.3, 1.1, rong, -X, 0.55, 0], [0.3, 1.1, rong, X, 0.55, 0],
    [dai - 7, 0.5, 0.3, 3.5, 0.25, Z], // chừa cửa ở góc trước bên trái
  ];
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[dai, rong]} /><meshLambertMaterial color={mau.floor} /></mesh>
      {tuong.map(([a, b, c, x, y, z], i) => <mesh key={i} position={[x, y, z]}><boxGeometry args={[a, b, c]} /><meshLambertMaterial color={mau.tuong} /></mesh>)}
      {layout.ke.map((k) => (
        <group key={k.ma} position={[k.x, 0, k.z]} rotation-y={rad(k.goc)}>
          {[1.05, 3.75].map((d) => <mesh key={d} position={[0, 0.01, d]}><boxGeometry args={[keDai(k), 0.01, 0.08]} /><meshBasicMaterial color={mau.mark} /></mesh>)}
          {dem(k.o).map((o, i) => (
            <mesh key={o} position={[(o - 0.5 - k.o / 2) * KT.oRong, 0.03, 1.65]} rotation-x={-Math.PI / 2}>
              <planeGeometry args={[1.3, 0.98]} /><meshBasicMaterial map={soO[i]} transparent depthWrite={false} />
            </mesh>
          ))}
          <Bien chu={k.ma} px={100} co={[128, 128]} cao={26} tai={[-keDai(k) / 2 - 0.9, k.tang * KT.tangCao + 0.4, 0]} mau={mau} />
        </group>
      ))}
      <group position={[ban[0], 0, ban[1] + 0.9]}>
        <mesh position-y={0.38} castShadow><boxGeometry args={[1.8, 0.75, 0.8]} /><meshLambertMaterial color={mau.post} /></mesh>
        <Bien chu="Bàn kho" px={60} co={[320, 96]} cao={22} tai={[0, 1.9, 0]} mau={mau} />
      </group>
    </>
  );
}

function Bien({ chu, px, co, cao, tai, mau }: { chu: string; px: number; co: [number, number]; cao: number; tai: [number, number, number]; mau: Mau }) {
  // `mau` đổi khi phông chữ tải xong, nên vẽ lại biển theo nó.
  const map = useMemo(() => chuTexture(chu, co[0], co[1], px, '#fff', XANH), [mau]);
  // Cỡ biển cố định theo điểm ảnh, nên lại gần không che kệ, ra xa vẫn đọc được. 1.45 = 1 / (2 tan(góc nhìn 38° / 2)).
  const s = cao / (useThree((t) => t.size.height) * 1.45);
  return <sprite position={tai} scale={[(s * co[0]) / co[1], s, 1]}><spriteMaterial map={map} sizeAttenuation={false} /></sprite>;
}

export const KhungKe = ({ layout, mau }: { layout: Layout; mau: Mau }) => layout.ke.map((k) => <KhungMot key={k.ma} ke={k} mau={mau} />);

function KhungMot({ ke, mau }: { ke: Ke; mau: Mau }) {
  const hinh = useMemo(() => {
    const dai = ke.o * KT.oRong, cao = ke.tang * KT.tangCao - 0.35;
    type V = [number, number, number];
    const cot = [0, ...dem(ke.o)].flatMap((o) => [-0.55, 0.55].map((d) => ({ g: hop(0.1, cao, 0.1), mau: mau.post, tai: [o * KT.oRong - dai / 2, cao / 2, d] as V })));
    const san = dem(ke.tang - 1).map((t) => t * KT.tangCao + 0.03).flatMap((y) => [
      ...[-0.55, 0.55].map((d) => ({ g: hop(dai, 0.13, 0.07), mau: mau.beam, tai: [0, y, d] as V })),
      // Thanh đỡ ngang dưới pallet, mỗi ô bốn thanh.
      ...dem(ke.o * 4).map((i) => ({ g: hop(0.06, 0.05, 1.05), mau: mau.beam, tai: [((i - 0.5) / 4) * KT.oRong - dai / 2, y + 0.04, 0] as V })),
    ]);
    return gop([...cot, ...san]);
  }, [ke.o, ke.tang, mau]);
  return <mesh geometry={hinh} position={[ke.x, 0, ke.z]} rotation-y={rad(ke.goc)} castShadow receiveShadow><meshLambertMaterial vertexColors /></mesh>;
}
