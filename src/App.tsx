import { useCallback, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Motor, TraLoi } from './data/types';
import { useKho } from './data/useKho';
import { choTrong, pallet, sapHet, viTriCua } from './lib/kho';
import { soDo } from './lib/soDo';
import { useLuuMay } from './lib/useLuuMay';
import { Admin } from './components/Admin';
import { ChiTiet } from './components/ChiTiet';
import { Icon } from './components/Icon';
import { LichSu } from './components/LichSu';
import { NhapHang } from './components/NhapHang';
import { TimHang } from './components/TimHang';
import { Toast, type Tin } from './components/Toast';
import { TonKho } from './components/TonKho';
import { KhoCanh, type GocNhin } from './scene/KhoCanh';

type Tab = 'tra' | 'nhap' | 'ton' | 'log';
const stat = document.getElementById('stat')!, nguoi = document.getElementById('nguoi')!;

export function App() {
  const { kho, docMoi, gui, sanSang, tin } = useKho();
  const [tab, setTab] = useState<Tab>('tra');
  const [sku, setSku] = useState<string | null>(null);
  const [chon, setChon] = useState<string | null>(null);
  const [goc, setGoc] = useState<GocNhin>({ kieu: 'tong', lan: 0 });
  const [toast, setToast] = useState<Tin | null>(null);
  const [tim, setTim] = useState('');
  const [ten, setTen] = useLuuMay('kho_who');
  const [ban, setBan] = useState(false);
  const [quanTri, setQuanTri] = useState(false);
  const lan = useRef(0);

  const nhin = (kieu: GocNhin['kieu']) => setGoc({ kieu, lan: ++lan.current });
  const bao = useCallback((chu: string, hoanTac?: () => void) => setToast({ chu, hoanTac }), []);

  const trong = tab === 'nhap' || (tab === 'tra' && sku) ? choTrong(kho, tab === 'tra' ? sku! : undefined) : [];
  // Chỗ đang tô cam: chỗ trống sẽ cất hàng, hoặc chỗ người dùng chọn.
  const viTri = tab === 'nhap' ? (chon && !pallet(kho, chon) ? chon : (trong[0]?.id ?? null)) : chon;

  const denCho = (id: string | null) => { setChon(id); nhin(id ? 'cho' : 'tong'); };
  const chonMa = (s: string) => { setTab('tra'); setSku(s); denCho(viTriCua(docMoi(), s)[0]?.id ?? null); };
  const chonCho = (id: string) => { setSku(pallet(docMoi(), id)?.sku ?? null); denCho(id); };
  const boChon = () => { setSku(null); denCho(null); };
  const doiTab = (t: Tab) => { setTab(t); boChon(); if (t === 'nhap') nhin('cho'); };
  /** Gửi lệnh tới máy chủ. Lỗi thì báo và trả về null. */
  async function lam(lenh: string, than: object): Promise<TraLoi | null> {
    setBan(true);
    try { return await gui(lenh, { by: ten.trim(), ...than }); } catch (e) { bao((e as Error).message); return null; } finally { setBan(false); }
  }
  const hoanTac = (id: number, sau?: () => void) => async () => { if (await lam('hoan-tac', { id })) { bao('Đã hoàn tác.'); sau?.(); } };
  /** Sau khi một chỗ hết hàng: chuyển sang chỗ khác cùng mã, nếu còn. */
  const sangChoKhac = (ma: string) => denCho(viTriCua(docMoi(), ma)[0]?.id ?? null);

  async function lay(id: string, n: number) {
    const ma = pallet(docMoi(), id)?.sku;
    const r = await lam('lay', { loc: id, n });
    if (!r || !ma) return;
    const con = r.kho.pallets[id]?.qty ?? 0;
    if (!con) sangChoKhac(ma);
    bao(`Đã lấy ${n} cái ở ${id}, còn ${con}.`, hoanTac(r.logId!, () => { setTab('tra'); setSku(ma); denCho(id); }));
  }
  async function chuyen(id: string, den: string) {
    if (await lam('chuyen', { loc: id, to: den })) { denCho(den); bao(`Đã chuyển ${id} sang ${den}.`); }
  }
  async function kiemKe(id: string, n: number) {
    const ma = pallet(docMoi(), id)?.sku, r = await lam('kiem-ke', { loc: id, n });
    if (!r || !ma) return;
    if (!r.kho.pallets[id]) sangChoKhac(ma);
    bao(`Đã ghi ${id} có ${n} cái trên kệ.`);
  }
  async function nhap(id: string, ma: string, n: number) {
    const r = await lam('nhap', { loc: id, sku: ma, n });
    if (r) { setChon(null); nhin('cho'); bao(`Đã cất ${n} cái ${ma} vào ${id}.`, hoanTac(r.logId!)); }
  }
  async function luuMa(m: Motor & { moi?: boolean }, xong: string) {
    const r = await lam('ma', m);
    if (r) bao(xong);
    return !!r;
  }

  /** Bấm trong mô hình 3D: chọn chỗ nhưng giữ nguyên góc nhìn. */
  function bamCanh(ids: string[]) {
    const coHang = (id: string) => !!pallet(kho, id);
    const id = tab === 'nhap' ? ids.find((i) => !coHang(i)) : (ids.find(coHang) ?? ids[0]);
    if (!id) return;
    if (tab !== 'nhap') { setTab('tra'); setSku(pallet(kho, id)?.sku ?? null); }
    setChon(id);
    nhin('giu');
  }

  const thieu = sapHet(kho);
  const TABS: Record<Tab, [string, number?]> = { tra: ['Tra hàng'], nhap: ['Nhập'], ton: ['Tồn', thieu.length], log: ['Lịch sử'] };
  const day = Object.keys(kho.pallets).length;
  return (
    <>
      {createPortal(sanSang && `${day}/${soDo(kho.layout).slots.length} chỗ có hàng${kho.mau ? ', dữ liệu mẫu' : ''}`, stat)}
      {createPortal(
        <label className="who" title="Tên này được ghi vào lịch sử"><Icon ten="nguoi" co={18} />
          <input id="who" aria-label="Người làm" maxLength={40} autoComplete="off" placeholder="Tên bạn" value={ten} onChange={(e) => setTen(e.target.value)} />
        </label>, nguoi)}
      {createPortal(<button id="qt" aria-label="Trang quản trị" aria-pressed={quanTri} onClick={() => { boChon(); setQuanTri(!quanTri); }}><Icon ten="quantri" /></button>, nguoi)}
      {quanTri ? <Admin kho={kho} sanSang={sanSang} ban={ban} lam={lam} bao={bao} onThoat={() => setQuanTri(false)} /> : <>
      <section id="panel">
        <nav role="tablist">
          {(Object.keys(TABS) as Tab[]).map((t) => <button key={t} id={'t-' + t} role="tab" aria-selected={t === tab} onClick={() => doiTab(t)}><span className="hinh"><Icon ten={t} />{!!TABS[t][1] && <em>{TABS[t][1]}</em>}</span>{TABS[t][0]}</button>)}
        </nav>
        <div className="view" key={tab + (tab === 'tra' && (sku || chon) ? 'ct' : '')}>
          {tab === 'tra' && (sku || chon
            ? <ChiTiet kho={kho} sku={sku} chon={chon} trong={trong} onQuayLai={boChon} onXemCho={denCho} onLay={lay}
                onNhapVao={() => setTab('nhap')} onChuyen={chuyen} onKiemKe={kiemKe} onLuuMa={luuMa} bao={bao} />
            : <TimHang kho={kho} sanSang={sanSang} tim={tim} setTim={setTim} onMa={chonMa} onCho={chonCho} />)}
          {tab === 'nhap' && <NhapHang kho={kho} trong={trong} chon={viTri} onChon={denCho} onNhap={nhap} onLuuMa={luuMa} bao={bao} />}
          {tab === 'ton' && <TonKho kho={kho} sapHet={thieu} onMa={chonMa} />}
          {tab === 'log' && <LichSu log={kho.log} />}
        </div>
      </section>
      <KhoCanh kho={kho} chon={viTri} hienTrong={tab === 'nhap'} goc={goc} tin={tin} onBam={bamCanh} onGoc={nhin} />
      </>}
      <Toast tin={toast} dong={() => setToast(null)} />
    </>
  );
}
