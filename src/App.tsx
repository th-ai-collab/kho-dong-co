import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { DongPhieu, Motor, TraLoi } from './data/types';
import { useKho } from './data/useKho';
import { choTrong, conThieu, lapDuong, pallet, sapHet, tongTon, viTriCua } from './lib/kho';
import { soDo } from './lib/soDo';
import { useLuuMay } from './lib/useLuuMay';
import { Admin } from './components/Admin';
import { ChiTiet } from './components/ChiTiet';
import { Icon } from './components/Icon';
import { DanhSachDon, LayDon } from './components/DonHang';
import { LichSu } from './components/LichSu';
import { NhapHang } from './components/NhapHang';
import { TimHang } from './components/TimHang';
import { Toast, type Tin } from './components/Toast';
import { TonKho } from './components/TonKho';
import { KhoCanh, type GocNhin } from './scene/KhoCanh';

type Tab = 'don' | 'tra' | 'nhap' | 'ton' | 'log';
const stat = document.getElementById('stat')!, nguoi = document.getElementById('nguoi')!;
const chuoi = (s: string) => s;
const KHONG: ReadonlySet<string> = new Set();

export function App() {
  const { kho, docMoi, gui, sanSang, tin } = useKho();
  const [tab, setTab] = useState<Tab>('don');
  const [maDon, setMaDon] = useState<string | null>(null);
  const [sku, setSku] = useState<string | null>(null);
  const [chon, setChon] = useState<string | null>(null);
  const [goc, setGoc] = useState<GocNhin>({ kieu: 'tong', lan: 0 });
  const [toast, setToast] = useState<Tin | null>(null);
  const [tim, setTim] = useState('');
  const [ten, setTen] = useLuuMay('kho_who', '', chuoi, chuoi);
  const [phieu, setPhieu] = useLuuMay<DongPhieu[]>('kho_cart', [], JSON.parse, JSON.stringify);
  const [boQua, setBoQua] = useState(KHONG);
  const [ban, setBan] = useState(false);
  const [quanTri, setQuanTri] = useState(false);
  const lan = useRef(0);

  const nhin = (kieu: GocNhin['kieu']) => setGoc({ kieu, lan: ++lan.current });
  const bao = useCallback((chu: string, hoanTac?: () => void) => setToast({ chu, hoanTac }), []);

  /* Báo khi có đơn mới tới trong lúc app đang mở. */
  const daThay = useRef<Set<string> | null>(null);
  const tuTao = useRef('');
  useEffect(() => {
    if (!sanSang) return;
    const mo = kho.don.filter((d) => d.trangThai === 'moi').map((d) => d.ma);
    const moi = daThay.current ? mo.filter((m) => !daThay.current!.has(m) && m !== tuTao.current) : [];
    daThay.current = new Set([...(daThay.current ?? []), ...mo]);
    if (moi.length) bao(moi.length > 1 ? `Có ${moi.length} đơn mới.` : `Có đơn mới ${moi[0]}.`);
  }, [kho, sanSang, bao]);

  const don = tab === 'don' ? (kho.don.find((d) => d.ma === maDon && d.trangThai === 'moi') ?? null) : null;
  const duong = don ? lapDuong(kho, conThieu(don), boQua) : null;
  const trong = tab === 'nhap' || (tab === 'tra' && sku) ? choTrong(kho, tab === 'tra' ? sku! : undefined) : [];
  // Chỗ đang tô cam: điểm lấy kế tiếp, chỗ trống sẽ cất hàng, hoặc chỗ người dùng chọn.
  const viTri = duong ? (duong.diem[0]?.slot.id ?? null) : tab === 'nhap' ? (chon && !pallet(kho, chon) ? chon : (trong[0]?.id ?? null)) : chon;

  const denCho = (id: string | null) => { setChon(id); nhin(id ? 'cho' : 'tong'); };
  const chonMa = (s: string) => { setTab('tra'); setSku(s); denCho(viTriCua(docMoi(), s)[0]?.id ?? null); };
  const chonCho = (id: string) => { setSku(pallet(docMoi(), id)?.sku ?? null); denCho(id); };
  const boChon = () => { setMaDon(null); setSku(null); denCho(null); };
  const doiTab = (t: Tab) => { setTab(t); boChon(); if (t === 'nhap') nhin('cho'); };
  const moDon = (ma: string) => { setTab('don'); setSku(null); setChon(null); setMaDon(ma); setBoQua(KHONG); nhin('cho'); };

  /** Gửi lệnh tới máy chủ. Lỗi thì báo và trả về null. */
  async function lam(lenh: string, than: object): Promise<TraLoi | null> {
    setBan(true);
    try { return await gui(lenh, { by: ten.trim(), ...than }); } catch (e) { bao((e as Error).message); return null; } finally { setBan(false); }
  }
  const lenhDon = (viec: string, than: object = {}) => lam(`don/${encodeURIComponent(maDon!)}/${viec}`, than);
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

  function themPhieu(ma: string, n: number) {
    const tong = n + (phieu.find((d) => d.sku === ma)?.n ?? 0), co = tongTon(kho, ma);
    if (tong > co) return bao(`Cả kho chỉ còn ${co} cái lấy được.`);
    setPhieu(phieu.some((d) => d.sku === ma) ? phieu.map((d) => (d.sku === ma ? { ...d, n: tong } : d)) : [...phieu, { sku: ma, n }]);
    setTim('');
    boChon();
    bao(`Đã thêm ${n} cái ${ma} vào đơn.`);
  }
  async function taoDon() {
    // Máy chủ đặt mã PL-xxxx; ghi trước để không báo “đơn mới” cho chính đơn mình soạn.
    const truoc = new Set(docMoi().don.map((d) => d.ma));
    const r = await lam('don', { ghiChu: ten.trim() && `${ten.trim()} soạn tại kho`, hang: phieu.map((d) => ({ sku: d.sku, sl: d.n })) });
    if (!r?.ma || truoc.has(r.ma)) return;
    tuTao.current = r.ma;
    setPhieu([]);
    setToast(null);
    moDon(r.ma);
  }
  async function layDiem() {
    const d = duong?.diem[0];
    if (!d || ban) return;
    if (await lenhDon('lay', { loc: d.slot.id, n: d.n })) { nhin('cho'); bao(`Đã lấy ${d.n} cái ở ${d.slot.id}.`); }
  }
  async function done() {
    const ma = maDon;
    if (await lenhDon('done')) { boChon(); bao(`Đơn ${ma} xong, đã trừ tồn kho.`); }
  }
  async function huy() {
    const ma = maDon;
    if (await lenhDon('huy')) { boChon(); bao(`Đã huỷ đơn ${ma}.`); }
  }

  /** Bấm trong mô hình 3D: chọn chỗ nhưng giữ nguyên góc nhìn. */
  function bamCanh(ids: string[]) {
    const coHang = (id: string) => !!pallet(kho, id);
    const id = tab === 'nhap' ? ids.find((i) => !coHang(i)) : (ids.find(coHang) ?? ids[0]);
    if (!id || don) return;
    if (tab !== 'nhap') { setTab('tra'); setSku(pallet(kho, id)?.sku ?? null); }
    setChon(id);
    nhin('giu');
  }

  const thieu = sapHet(kho), soDon = kho.don.filter((d) => d.trangThai === 'moi').length;
  const TABS: Record<Tab, [string, number?]> = { don: ['Đơn', soDon], tra: ['Tra hàng'], nhap: ['Nhập'], ton: ['Tồn', thieu.length], log: ['Lịch sử'] };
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
        <div className="view" key={tab + (don?.ma ?? (tab === 'tra' && (sku || chon) ? 'ct' : ''))}>
          {tab === 'don' && (don && duong
            ? <LayDon kho={kho} don={don} diem={duong.diem} thieu={duong.thieu} daBoQua={boQua.size > 0} ban={ban} bao={bao} onLay={layDiem}
                onBoQua={() => { setBoQua(new Set([...boQua, duong.diem[0].slot.id])); nhin('cho'); }} onXemLai={() => { setBoQua(KHONG); nhin('cho'); }}
                onTraLai={async (loc) => { if (await lenhDon('tra-lai', { loc })) { nhin('cho'); bao(`Đã ghi trả hàng về ${loc}.`); } }} onDone={done} onHuy={huy} onDong={boChon} />
            : <DanhSachDon kho={kho} sanSang={sanSang} onMo={moDon} />)}
          {tab === 'tra' && (sku || chon
            ? <ChiTiet kho={kho} sku={sku} chon={chon} trong={trong} onQuayLai={boChon} onXemCho={denCho} onLay={lay} onPhieu={themPhieu}
                onNhapVao={() => setTab('nhap')} onChuyen={chuyen} onKiemKe={kiemKe} onLuuMa={luuMa} bao={bao} />
            : <TimHang kho={kho} sanSang={sanSang} ban={ban} tim={tim} setTim={setTim} phieu={phieu} onMa={chonMa} onCho={chonCho}
                onBoDong={(ma) => setPhieu(phieu.filter((d) => d.sku !== ma))} onBatDau={taoDon} />)}
          {tab === 'nhap' && <NhapHang kho={kho} trong={trong} chon={viTri} onChon={denCho} onNhap={nhap} onLuuMa={luuMa} bao={bao} />}
          {tab === 'ton' && <TonKho kho={kho} sapHet={thieu} onMa={chonMa} />}
          {tab === 'log' && <LichSu log={kho.log} />}
        </div>
      </section>
      <KhoCanh kho={kho} chon={viTri} sapToi={duong?.diem.slice(1).map((d) => d.slot.id) ?? []} hienTrong={tab === 'nhap'} goc={goc} tin={tin} onBam={bamCanh} onGoc={nhin} />
      </>}
      <Toast tin={toast} dong={() => setToast(null)} />
    </>
  );
}
