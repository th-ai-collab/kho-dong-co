import { useCallback, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Motor, NhanV, TraLoi } from './data/types';
import { useKho } from './data/useKho';
import { choCungLoai, choTrong, hangO, pallet, sapHet, viTriCua } from './lib/kho';
import { soDo } from './lib/soDo';
import { useLuuMay } from './lib/useLuuMay';
import { Admin } from './components/Admin';
import { ChiTiet } from './components/ChiTiet';
import { Icon } from './components/Icon';
import { LichSu } from './components/LichSu';
import { maCua } from './components/GhiTiSo';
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
  const [dong, setDong] = useState('');
  const [ten, setTen] = useLuuMay('kho_who');
  const [ban, setBan] = useState(false);
  const [quanTri, setQuanTri] = useState(false);
  // Loại hàng đang nhập, để mô hình 3D biết chỗ nào cất được.
  const [nhanNhap, setNhanNhap] = useState('');
  const [vNhap, setVNhap] = useState<NhanV | null>(null);
  const [chonKe, setChonKe] = useState(false);
  const lan = useRef(0);

  const nhin = (kieu: GocNhin['kieu']) => setGoc({ kieu, lan: ++lan.current });
  const bao = useCallback((chu: string, hoanTac?: () => void) => setToast({ chu, hoanTac }), []);

  const trong = tab === 'nhap' || (tab === 'tra' && sku) ? choTrong(kho, tab === 'tra' ? sku! : maCua(kho, nhanNhap)[0]) : [];
  const cung = tab === 'nhap' && nhanNhap ? choCungLoai(kho, nhanNhap, vNhap) : [];
  /** Các chỗ cất được, tô xanh trong mô hình 3D. */
  const catDuoc = tab === 'nhap' ? new Set([...trong, ...cung].map((s) => s.id)) : null;
  // Chỗ đang tô vàng: chỗ người dùng chọn. Khi nhập mà chưa chọn hoặc chỗ đó không cất được thì app gợi ý.
  const viTri = catDuoc && !(chon && (!nhanNhap || catDuoc.has(chon))) ? (trong[0]?.id ?? null) : chon;

  const denCho = (id: string | null) => { setChon(id); nhin(id ? 'cho' : 'tong'); };
  const chonMa = (s: string) => { setTab('tra'); setSku(s); denCho(viTriCua(docMoi(), s)[0]?.id ?? null); };
  /** Pallet chỉ có một mã thì chọn luôn mã đó; nhiều mã thì để người dùng bấm trên nhãn. */
  const maO = (id: string) => { const h = pallet(docMoi(), id)?.hang; return h?.length === 1 ? h[0].sku : null; };
  const chonCho = (id: string) => { setSku(maO(id)); denCho(id); };
  const boChon = () => { setSku(null); denCho(null); };
  const moNhap = () => { setNhanNhap(''); setVNhap(null); setTab('nhap'); };
  const doiTab = (t: Tab) => { setChonKe(false); boChon(); if (t === 'nhap') { moNhap(); nhin('cho'); } else setTab(t); };
  /** Mở mô hình để bấm chọn chỗ cất. */
  const moChonKe = () => { setChonKe(true); nhin('ke'); };
  /** Gửi lệnh tới máy chủ. Lỗi thì báo và trả về null. */
  async function lam(lenh: string, than: object): Promise<TraLoi | null> {
    setBan(true);
    try { return await gui(lenh, { by: ten.trim(), ...than }); } catch (e) { bao((e as Error).message); return null; } finally { setBan(false); }
  }
  const hoanTac = (ids: number[], sau?: () => void) => async () => { if (await lam('hoan-tac', { ids })) { bao('Đã hoàn tác.'); sau?.(); } };
  /** Sau khi một chỗ hết mã này: chuyển sang chỗ khác còn mã, ưu tiên cùng nhãn V. */
  const sangChoKhac = (ma: string, v?: NhanV) => { const k = docMoi(), ds = viTriCua(k, ma); denCho((ds.find((s) => pallet(k, s.id)!.v === v) ?? ds[0])?.id ?? null); };

  async function lay(id: string, ma: string, n: number) {
    const v = pallet(docMoi(), id)?.v, r = await lam('lay', { loc: id, sku: ma, n });
    if (!r) return;
    const con = hangO(r.kho, id, ma)?.qty ?? 0;
    if (!con) sangChoKhac(ma, v);
    bao(`Đã lấy ${n} cái ${ma} ở ${id}, còn ${con}.`, hoanTac(r.logIds!, () => { setTab('tra'); setSku(ma); denCho(id); }));
  }
  async function chuyen(id: string, den: string) {
    if (await lam('chuyen', { loc: id, to: den })) { denCho(den); bao(`Đã chuyển cả pallet ${id} sang ${den}.`); }
  }
  async function kiemKe(id: string, v: NhanV, hang: { sku: string; n: number }[]) {
    const r = await lam('kiem-ke', { loc: id, v, hang });
    if (!r) return;
    if (sku && !hangO(r.kho, id, sku)) sangChoKhac(sku, v);
    bao(`Đã ghi số đếm pallet ${id}.`);
  }
  async function nhap(id: string, v: NhanV, hang: { sku: string; n: number }[], trongKhong: boolean) {
    const r = await lam('nhap', { loc: id, v, hang, trong: trongKhong });
    if (!r) return false;
    setChon(null); nhin('cho');
    bao(`Đã cất ${hang.reduce((t, h) => t + h.n, 0)} cái vào ${id}.`, hoanTac(r.logIds!));
    return true;
  }
  async function luuMa(m: Motor & { moi?: boolean }, xong: string) {
    const r = await lam('ma', m);
    if (r) bao(xong);
    return !!r;
  }

  /** Bấm trong mô hình 3D: chọn chỗ nhưng giữ nguyên góc nhìn. */
  function bamCanh(ids: string[]) {
    const coHang = (id: string) => !!pallet(kho, id);
    if (catDuoc) {
      const id = ids[0];
      if (!catDuoc.has(id)) return bao(`${id} đang có hàng khác. Bấm chỗ màu xanh.`);
      setChon(id);
      setToast((t) => (t?.hoanTac ? t : null)); // bỏ lời nhắc bấm nhầm trước đó
      nhin(chonKe ? 'cho' : 'giu');
      return setChonKe(false);
    }
    const id = ids.find(coHang) ?? ids[0];
    setTab('tra');
    setSku(sku && hangO(kho, id, sku) ? sku : maO(id));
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
            ? <ChiTiet kho={kho} sku={sku} chon={chon} trong={trong} onQuayLai={boChon} onXemCho={denCho} onChonMa={setSku} onLay={lay}
                onNhapVao={moNhap} onChuyen={chuyen} onKiemKe={kiemKe} onLuuMa={luuMa} bao={bao} />
            : <TimHang kho={kho} sanSang={sanSang} tim={tim} setTim={setTim} dong={dong} setDong={setDong} onMa={chonMa} onCho={chonCho} />)}
          {tab === 'nhap' && <NhapHang kho={kho} loc={viTri} trong={trong} cung={cung} nhan={nhanNhap} onNhan={setNhanNhap} v={vNhap} onV={setVNhap} onChon={denCho} onChonKe={moChonKe} onNhap={nhap} onLuuMa={luuMa} bao={bao} />}
          {tab === 'ton' && <TonKho kho={kho} sapHet={thieu} onMa={chonMa} />}
          {tab === 'log' && <LichSu log={kho.log} />}
        </div>
      </section>
      <KhoCanh kho={kho} chon={viTri} catDuoc={catDuoc} dangChon={chonKe} onHuy={() => setChonKe(false)} goc={goc} tin={tin} onBam={bamCanh} onGoc={nhin} />
      </>}
      <Toast tin={toast} dong={() => setToast(null)} />
    </>
  );
}
