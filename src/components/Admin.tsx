import { useEffect, useState, type FormEvent } from 'react';
import { boVe, coVe, vaoAdmin } from '../data/api';
import type { Ke, Kho, Layout, Pallet, TraLoi } from '../data/types';
import { pallet, palletDungKhu } from '../lib/kho';
import { nhomCua, soMa } from '../lib/ma';
import { keDai, kiemLayout, nuaCo, soDo } from '../lib/soDo';
import { KhoCanh } from '../scene/KhoCanh';
import { Icon, type TenIcon } from './Icon';
import { MatBang } from './MatBang';
import { MatKe } from './MatKe';
import { GhiHang } from './GhiHang';

type Muc = 'ke' | 'khu' | 'xep';
const MUC: Record<Muc, string> = { ke: 'Bố trí kệ', khu: 'Khu hàng', xep: 'Xếp hàng' };
type Props = { kho: Kho; sanSang: boolean; ban: boolean; lam: (lenh: string, than: object) => Promise<TraLoi | null>; bao: (t: string, hoan?: () => void) => void; onThoat: () => void };
const TONG = { kieu: 'tong', lan: 0 } as const, khong = () => {};
const nhomPallet = (p: Pallet) => [...new Set(p.hang.map((h) => nhomCua(h.sku)))];
const tenKhu = (ds?: string[]) => (ds ? ds.map((x) => `${x[0]} tầng ${x.slice(1)}`).join(', ') : 'Chưa chia khu');

export function Admin(p: Props) {
  const { kho, ban, bao, lam } = p;
  const [vao, setVao] = useState(!!coVe());
  const [muc, setMuc] = useState<Muc>('ke');
  const [ke, setKe] = useState<Ke[]>(kho.layout.ke);
  const [chonKe, setChonKe] = useState<string | null>(null);
  const [xem3D, setXem3D] = useState(false);
  const [nhom, setNhom] = useState<string | null>(null);
  const [chon, setChon] = useState<string | null>(null);
  const [doiCho, setDoiCho] = useState(false);
  const [hoi, setHoi] = useState('');

  useEffect(() => { document.body.dataset.quantri = '1'; return () => { delete document.body.dataset.quantri; }; }, []);
  useEffect(() => setDoiCho(false), [chon]);
  useEffect(() => setKe(kho.layout.ke), [kho.layout]);
  /** Lệnh quản trị; hết phiên thì quay lại màn nhập mật khẩu. */
  const lenh = async (viec: string, than: object) => { const r = await lam(viec, than); if (!coVe()) setVao(false); return r; };

  if (!vao) return <DangNhap {...p} onVao={() => setVao(true)} />;

  const nhap: Layout = { ...kho.layout, ke }, doi = JSON.stringify(ke) !== JSON.stringify(kho.layout.ke), sai = doi ? kiemLayout(nhap) : [];
  const slots = soDo(kho.layout).slots, soHang = (ma: string) => slots.filter((s) => s.ke === ma && pallet(kho, s.id)).length;
  const nhomDs = [...new Set([...Object.keys(kho.motors), ...Object.values(kho.pallets).flatMap((x) => x.hang.map((h) => h.sku))].sort(soMa).map(nhomCua))].sort((a, b) => a.localeCompare(b));
  const lac = slots.filter((s) => { const h = pallet(kho, s.id); return h && !palletDungKhu(kho, h, s); });
  const hang = pallet(kho, chon);

  const thoat = () => { if (doi && hoi !== 'thoat') { setHoi('thoat'); return bao('Bố trí kệ chưa lưu. Bấm Thoát lần nữa để bỏ thay đổi.'); } boVe(); p.onThoat(); };
  const suaKe = (ma: string, f: (k: Ke) => Ke) => setKe(ke.map((k) => (k.ma === ma ? f(k) : k)));
  async function luuKe() { if (await lenh('admin/layout', { ke })) bao('Đã lưu bố trí kệ. Đường đi đã tính lại.'); }

  function themKe(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget), ma = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].find((c) => !ke.some((k) => k.ma === c));
    if (!ma) return bao('Đã đủ 26 kệ.');
    const moi = timCho(nhap, { ma, x: 0, z: 0, goc: 0, o: +f.get('o')!, tang: +f.get('tang')! });
    setKe([...ke, moi.ke]);
    setChonKe(ma);
    setXem3D(false);
    bao(moi.vua ? `Đã đặt kệ ${ma} vào chỗ trống. Kéo để chỉnh.` : `Chưa có chỗ trống đủ rộng cho kệ ${ma}. Kéo các kệ để dọn chỗ.`);
  }
  async function chuyen(tu: string, den: string) {
    if (!(await lenh('chuyen', { loc: tu, to: den }))) return;
    setChon(null);
    bao(`Đã chuyển ${tu} sang ${den}.`, () => void lenh('chuyen', { loc: den, to: tu }));
  }
  function bamCho(id: string) {
    if (!doiCho || !chon) return setChon(id === chon ? null : id);
    if (pallet(kho, id)) return bao('Chỗ này đang có hàng. Chọn chỗ trống.');
    void chuyen(chon, id);
  }
  async function doiKhu(x: string) {
    if (!nhom) return bao('Chọn một nhóm hàng trước.');
    const cu = kho.khu[nhom] ?? [];
    await lenh('admin/khu', { nhom, khu: cu.includes(x) ? cu.filter((y) => y !== x) : [...cu, x] });
  }

  const keChon = ke.find((k) => k.ma === chonKe);
  return (
    <>
      <section id="panel">
        <nav role="tablist" aria-label="Quản trị">
          {(Object.keys(MUC) as Muc[]).map((m) => <button key={m} id={'a-' + m} role="tab" aria-selected={m === muc} onClick={() => { setMuc(m); setChon(null); }}><span className="hinh"><Icon ten={m as TenIcon} />{m === 'xep' && lac.length > 0 && <em>{lac.length}</em>}</span>{MUC[m]}</button>)}
          <button id="a-thoat" onClick={thoat}><span className="hinh"><Icon ten="thoat" /></span>Thoát</button>
        </nav>
        <div className="view" key={muc}>
          {muc === 'ke' && <>
            <h2 style={{ marginTop: 0 }}>Bố trí kệ</h2>
            <p className="mut">Kéo kệ trên mặt bằng. Vạch cam là mặt trước, nơi lấy hàng. Hàng trên kệ đi theo kệ.</p>
            <ul className="list" id="kes">{ke.map((k) => <li key={k.ma}><button aria-current={k.ma === chonKe} onClick={() => setChonKe(k.ma === chonKe ? null : k.ma)}><span><b>Kệ {k.ma}</b><small>{k.o} ô, {k.tang} tầng, dài {keDai(k).toLocaleString('vi')} m</small></span><strong>{soHang(k.ma)} chỗ có hàng</strong></button></li>)}</ul>
            {keChon && <div className="row" style={{ marginTop: 10 }}>
              <button id="xoay" onClick={() => suaKe(keChon.ma, (k) => ({ ...k, goc: (k.goc + 90) % 360 }))}><Icon ten="xoay" /> Xoay kệ {keChon.ma}</button>
              <button id="xoaKe" disabled={soHang(keChon.ma) > 0 || ke.length < 2} onClick={() => { setKe(ke.filter((k) => k !== keChon)); setChonKe(null); }}>Xoá kệ</button>
            </div>}
            {keChon && soHang(keChon.ma) > 0 && <p className="mut">Muốn xoá kệ {keChon.ma}, chuyển hết hàng ở {soHang(keChon.ma)} chỗ sang kệ khác trước.</p>}
            {sai.length > 0 && <ul className="canhbao" id="sai">{sai.map((s) => <li key={s}>{s}</li>)}</ul>}
            {doi && <div className="dock"><button id="boKe" onClick={() => setKe(kho.layout.ke)}>Bỏ thay đổi</button><button className="go" id="luuKe" disabled={ban || sai.length > 0} onClick={luuKe}>Lưu bố trí</button></div>}
            <form onSubmit={themKe} id="themKe"><h3>Thêm kệ</h3>
              <div className="two"><div><label htmlFor="kO">Số ô</label><input id="kO" name="o" type="number" inputMode="numeric" min={1} max={30} defaultValue={4} required /></div>
                <div><label htmlFor="kT">Số tầng</label><input id="kT" name="tang" type="number" inputMode="numeric" min={1} max={6} defaultValue={3} required /></div></div>
              <p><button>Thêm kệ</button></p>
            </form>
          </>}
          {muc === 'khu' && <>
            <h2 style={{ marginTop: 0 }}>Khu hàng</h2>
            <p className="mut">{nhom ? <>Bấm vào các tầng kệ để chọn khu cho <b>{nhom}</b>. Lưu ngay khi bấm.</> : 'Chọn nhóm hàng, rồi bấm vào tầng kệ. Khi nhập hàng, app gợi ý chỗ trống trong khu này trước.'}</p>
            <ul className="list" id="nhoms">{nhomDs.map((n) => <li key={n}><button aria-current={n === nhom} onClick={() => setNhom(n === nhom ? null : n)}><span><b>{n}</b><small>{tenKhu(kho.khu[n])}</small></span><strong>{Object.values(kho.pallets).filter((x) => nhomPallet(x).includes(n)).length} chỗ</strong></button></li>)}</ul>
          </>}
          {muc === 'xep' && <>
            <h2 style={{ marginTop: 0 }}>{chon ? `Hàng ở ${chon}` : 'Xếp hàng'}</h2>
            {chon ? (doiCho
              ? <p>Bấm vào chỗ trống để chuyển hàng từ <b>{chon}</b> tới{hang && nhomPallet(hang).some((n) => kho.khu[n]) ? ', chỗ viền xanh là đúng khu' : ''}. <button onClick={() => setDoiCho(false)}>Thôi</button></p>
              : <GhiHang key={chon + JSON.stringify(hang)} kho={kho} loc={chon} pal={hang} ban={ban} bao={bao} onDoiCho={() => setDoiCho(true)} onDong={() => setChon(null)}
                  onLuu={async (than) => { if (await lenh('admin/hang', { loc: chon, ...than })) bao(`Đã ghi hàng ở ${chon}.`); }}
                  onLuuMa={async (m, xong) => { const r = await lenh('ma', m); if (r) bao(xong); return !!r; }} />)
              : <p className="mut">Bấm vào một vị trí trên kệ rồi ghi số lượng hàng ở đó. Muốn chuyển hàng, dùng chuột kéo sang chỗ trống.</p>}
            {lac.length > 0 ? <><h3>Nằm ngoài khu quy định ({lac.length})</h3><ul className="list" id="lac">{lac.slice(0, 60).map((s) => <li key={s.id}><button aria-current={s.id === chon} onClick={() => bamCho(s.id)}><span><b>{s.id}</b><small>{nhomPallet(pallet(kho, s.id)!).map((n) => `${n}: ${tenKhu(kho.khu[n])}`).join('; ')}</small></span></button></li>)}</ul></>
              : <p className="mut">{Object.keys(kho.khu).length ? 'Mọi hàng đều nằm đúng khu.' : 'Chưa chia khu cho nhóm hàng nào.'}</p>}
            {kho.mau && <details id="wipe"><summary>Xoá dữ liệu mẫu</summary>
              <p className="mut">Xoá số lượng, vị trí, mức tối thiểu và lịch sử. Giữ lại danh mục mã, bố trí kệ và khu hàng.</p>
              {hoi === 'xoa' ? <button className="go" id="wipe2" disabled={ban} onClick={async () => { setHoi(''); if (await lenh('admin/xoa-mau', {})) bao('Đã xoá số mẫu. Bắt đầu nhập hàng thật ở tab Nhập.'); }}>Bấm lần nữa để xoá hết</button> : <button id="wipe1" onClick={() => setHoi('xoa')}>Xoá số mẫu</button>}
            </details>}
          </>}
        </div>
      </section>
      {muc === 'ke' ? (
        <div id="mat">
          {xem3D && !sai.length ? <KhoCanh kho={{ ...kho, layout: nhap }} chon={null} hienTrong={false} goc={TONG} tin="" onBam={khong} onGoc={khong} />
            : <main id="stage" aria-label="Mặt bằng kho"><MatBang layout={nhap} chon={chonKe} onChon={setChonKe} onDat={(ma, x, z) => suaKe(ma, (k) => ({ ...k, x, z }))} /></main>}
          <button id="xem3D" disabled={sai.length > 0} aria-pressed={xem3D} onClick={() => setXem3D(!xem3D)}>{xem3D ? 'Xem mặt bằng' : 'Xem 3D'}</button>
        </div>
      ) : (
        <main id="stage" className="cuon" aria-label="Mặt trước các kệ">
          {muc === 'khu' ? <MatKe kho={kho} khu={nhom ? (kho.khu[nhom] ?? []) : null} nhom={nhom} onKhu={doiKhu} /> : <MatKe kho={kho} chon={chon} nhom={hang ? nhomCua(hang.hang[0].sku) : null} onCho={bamCho} onKeo={(a, b) => void chuyen(a, b)} />}
        </main>
      )}
    </>
  );
}

/** Tìm chỗ trống cho kệ mới, chừa lối đi trước mặt; thử cả hai chiều. */
function timCho(l: Layout, moi: Ke): { ke: Ke; vua: boolean } {
  for (const goc of [0, 90]) {
    const [a, b] = nuaCo({ ...moi, goc });
    for (let z = -l.rong / 2 + b; z <= l.rong / 2 - b; z += 0.5) for (let x = -l.dai / 2 + a; x <= l.dai / 2 - a; x += 0.5) {
      const ke = { ...moi, goc, x, z };
      if (l.ke.some((k) => { const [c, d] = nuaCo(k); return Math.abs(k.x - x) < a + c + 3 && Math.abs(k.z - z) < b + d + 3; })) continue;
      if (!kiemLayout({ ...l, ke: [...l.ke, ke] }).length) return { ke, vua: true };
    }
  }
  return { ke: moi, vua: false };
}

function DangNhap({ kho, sanSang, bao, onVao, onThoat }: Props & { onVao: () => void }) {
  const [ban, setBan] = useState(false), moi = !kho.coMatKhau;
  async function gui(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget), mk = String(f.get('mk'));
    if (moi && mk !== f.get('mk2')) return bao('Hai lần nhập chưa giống nhau.');
    setBan(true);
    try { await vaoAdmin(moi ? 'dat-mat-khau' : 'vao', mk); onVao(); } catch (l) { bao((l as Error).message); setBan(false); }
  }
  return (
    <>
      <section id="panel"><div className="view">
        <div className="dau"><button id="back" aria-label="Về trang lấy hàng" onClick={onThoat}><Icon ten="lui" /></button><h2>Trang quản trị</h2></div>
        <p className="mut">{moi ? 'Lần đầu mở: đặt một mật khẩu chung cho những người quản lý kho, ít nhất 6 ký tự.' : 'Nhập mật khẩu quản trị để chỉnh kệ và khu hàng.'}</p>
        <form onSubmit={gui} id="dn">
          <label htmlFor="mk">Mật khẩu</label><input id="mk" name="mk" type="password" required minLength={moi ? 6 : 1} autoComplete={moi ? 'new-password' : 'current-password'} />
          {moi && <><label htmlFor="mk2">Nhập lại mật khẩu</label><input id="mk2" name="mk2" type="password" required autoComplete="new-password" /></>}
          <p><button className="go" disabled={ban || !sanSang}>{moi ? 'Đặt mật khẩu và vào' : 'Vào trang quản trị'}</button></p>
        </form>
      </div></section>
      <KhoCanh kho={kho} chon={null} hienTrong={false} goc={TONG} tin="" onBam={khong} onGoc={khong} />
    </>
  );
}
