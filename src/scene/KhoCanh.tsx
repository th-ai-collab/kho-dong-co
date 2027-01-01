import { Component, useMemo, useRef, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import { soDo } from '../lib/soDo';
import type { Kho } from '../data/types';
import { DuongDi } from './DuongDi';
import { HangHoa } from './HangHoa';
import { MayQuay } from './MayQuay';
import { KhungKe, NhaKho } from './NhaKho';
import { useMau } from './mau';

/** tong: nhìn toàn kho; ke: nhìn các kệ để bấm chọn chỗ; cho: bay tới chỗ đang chọn; giu: giữ nguyên góc. */
export type GocNhin = { kieu: 'tong' | 'ke' | 'cho' | 'giu'; lan: number };
type Props = { kho: Kho; chon: string | null; catDuoc?: Set<string> | null; dangChon?: boolean; onHuy?: () => void; goc: GocNhin; tin: string; onBam: (ids: string[]) => void; onGoc: (k: GocNhin['kieu']) => void };

const coWebGL = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };

export function KhoCanh({ kho, chon, catDuoc = null, dangChon = false, onHuy, goc, tin, onBam, onGoc }: Props) {
  const mau = useMau();
  const nhan = useRef<HTMLDivElement>(null);
  const duoc3D = useMemo(coWebGL, []);
  const slot = chon ? soDo(kho.layout).slot[chon] : undefined;
  const loi = <p id="msg">{tin || 'Máy này không hiển thị được 3D, phần tra cứu bên cạnh vẫn dùng bình thường.'}</p>;
  return (
    <main id="stage" className={dangChon ? 'dangchon' : undefined} aria-label="Mô hình 3D của kho">
      {!duoc3D ? loi : (
        <BatLoi khiLoi={loi}>
          <Canvas shadows flat frameloop="demand" dpr={[1, 2]} camera={{ fov: 38, near: 0.5, far: 300, position: [-20, 40, 50] }}>
            <color attach="background" args={[mau.sky]} />
            <hemisphereLight args={[0xffffff, 0x8899bb, 0.75 * Math.PI]} />
            <directionalLight position={[-14, 30, 18]} intensity={0.75 * Math.PI} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0008}>
              <orthographicCamera attach="shadow-camera" args={[-26, 26, 22, -22, 5, 75]} />
            </directionalLight>
            <NhaKho layout={kho.layout} mau={mau} />
            <KhungKe layout={kho.layout} mau={mau} />
            <HangHoa kho={kho} chon={chon} catDuoc={catDuoc} mau={mau} onBam={onBam} />
            {slot && <DuongDi layout={kho.layout} slot={slot} mau={mau.chon} />}
            <MayQuay layout={kho.layout} keo={dangChon} slot={slot} goc={goc} nhan={nhan} />
          </Canvas>
          <div id="pin" ref={nhan} hidden={!slot}>{slot?.id}</div>
          {catDuoc && <div id="nhac"><i /> Bấm chỗ màu xanh để chọn nơi cất{dangChon && <button onClick={onHuy}>Quay lại</button>}</div>}
          <div id="cams">
            <button id="camAll" onClick={() => onGoc('tong')}>Toàn kho</button>
            <button id="camSel" disabled={!slot} onClick={() => onGoc('cho')}>Đến vị trí</button>
          </div>
          {tin && <p id="msg">{tin}</p>}
        </BatLoi>
      )}
    </main>
  );
}

class BatLoi extends Component<{ khiLoi: ReactNode; children: ReactNode }> {
  state = { loi: false };
  static getDerivedStateFromError() { return { loi: true }; }
  render() { return this.state.loi ? this.props.khiLoi : this.props.children; }
}
