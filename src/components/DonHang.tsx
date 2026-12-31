import { useEffect, useRef, useState } from 'react';
import type { DonHang, DongPhieu, Kho } from '../data/types';
import { conLay, conThieu, lapDuong, tienDo, type Diem } from '../lib/kho';
import { tenMa } from '../lib/ma';
import { choBaoLau, luc } from '../lib/ngay';
import { BienViTri } from './BienViTri';
import { Icon } from './Icon';

const KHONG = new Set<string>();

const tongDong = (d: DonHang) => `${d.hang.length} mã, ${tienDo(d).can} cái`;

export function DanhSachDon({ kho, sanSang, onMo }: { kho: Kho; sanSang: boolean; onMo: (ma: string) => void }) {
  const mo = kho.don.filter((d) => d.trangThai === 'moi'), cu = kho.don.filter((d) => d.trangThai !== 'moi');
  return (
    <>
      <h2 style={{ marginTop: 0 }}>Đơn cần lấy</h2>
      <ul className="the" id="dons">
        {mo.map((d) => {
          const { lay, can } = tienDo(d), thieu = lapDuong(kho, conThieu(d), KHONG).thieu.length > 0;
          const [chu, kieu] = lay === can ? ['Chờ Done', 'du'] : thieu ? ['Thiếu hàng', 'thieu'] : lay ? ['Đang lấy', 'dang'] : ['Mới', 'moi'];
          return (
            <li key={d.ma}><button onClick={() => onMo(d.ma)}>
              <span className="hang1"><b>{d.khach || d.ma}</b><em className={kieu}>{chu}</em></span>
              <small>{[d.khach && d.ma, tongDong(d), choBaoLau(d.tao)].filter(Boolean).join(' · ')}</small>
              {d.ghiChu && <small className="ghichu">{d.ghiChu}</small>}
              {lay > 0 && <span className="bar"><i style={{ width: `${(lay / can) * 100}%` }} /></span>}
            </button></li>
          );
        })}
      </ul>
      {!mo.length && <div className="rong"><Icon ten="don" co={40} /><b>{sanSang ? 'Chưa có đơn nào' : 'Đang tải…'}</b>{sanSang && <p>Đơn mới từ phần mềm bán hàng sẽ tự hiện ở đây.</p>}</div>}
      {cu.length > 0 && (
        <details>
          <summary>Đơn đã kết thúc ({cu.length})</summary>
          <ul className="log">
            {cu.map((d) => <li key={d.ma}><div><b>{d.khach ? `${d.khach}, ${d.ma}` : d.ma}</b><small>{d.hang.map((h) => `${h.sku} × ${h.n}`).join(', ')}</small><small>{luc(d.ket!)}, {d.ketBoi || 'chưa ghi tên'}</small></div><strong className={d.trangThai === 'xong' ? 'ok' : 'het'}>{d.trangThai === 'xong' ? 'Xong' : 'Đã huỷ'}</strong></li>)}
          </ul>
        </details>
      )}
    </>
  );
}

type Props = {
  kho: Kho; don: DonHang; diem: Diem[]; thieu: DongPhieu[]; daBoQua: boolean; ban: boolean; bao: (t: string) => void;
  onLay: () => void; onBoQua: () => void; onXemLai: () => void; onTraLai: (loc: string) => void; onDone: () => void; onHuy: () => void; onDong: () => void;
};

/** Dẫn đi lấy từng điểm của đơn; máy quét gõ mã rồi Enter như bàn phím. */
export function LayDon({ kho, don, diem, thieu, daBoQua, ban, bao, onLay, onBoQua, onXemLai, onTraLai, onDone, onHuy, onDong }: Props) {
  const quet = useRef<HTMLInputElement>(null);
  const [hoiHuy, setHoiHuy] = useState(false);
  const d = diem[0], id = d?.slot.id, { lay, can } = tienDo(don), du = lay === can;
  useEffect(() => { 
    if (!quet.current) return;
    quet.current.value = '';
    // Chỉ tự đặt con trỏ ở máy tính có máy quét; trên điện thoại sẽ làm bật bàn phím che màn hình.
    if (matchMedia('(pointer:fine)').matches) quet.current.focus({ preventScroll: true });
   }, [id]);
  const xet = () => {
    const v = quet.current!.value.trim().toUpperCase();
    if (v === id) return onLay();
    bao(`Sai chỗ: vừa quét ${v || 'trống'}, cần đến ${id}.`);
    quet.current!.value = '';
  };
  return (
    <div id="walk">
      <div className="dau">
        <button id="back" aria-label="Danh sách đơn" onClick={onDong}><Icon ten="lui" /></button>
        <h2>{don.khach || don.ma}<small>{[don.khach && don.ma, don.ghiChu].filter(Boolean).join(' · ')}</small></h2>
        <strong className="dem">{lay}/{can}<small>cái</small></strong>
      </div>
      <div className="bar tien" role="progressbar" aria-label="Đã lấy" aria-valuenow={lay} aria-valuemax={can}><i style={{ width: `${(lay / can) * 100}%` }} /></div>
      {thieu.length > 0 && <p className="canhbao">Kho thiếu {thieu.map((t) => `${t.sku} (${t.n} cái)${kho.motors[t.sku] ? '' : ', mã chưa có trong danh mục'}`).join('; ')}</p>}
      {d && <>
        <BienViTri slot={d.slot} />
        <div className="mon"><div><b>{d.sku}</b><small>{tenMa(d.sku, kho.motors[d.sku])}</small></div><strong>{d.n}<small>cái</small></strong></div>
        <div className="dock"><button id="wSkip" disabled={ban} onClick={onBoQua}>Bỏ qua</button><button className="go" id="wOk" disabled={ban} onClick={onLay}><Icon ten="xong" />{ban ? 'Đang lưu…' : `Đã lấy ${d.n} cái`}</button></div>
        <label htmlFor="scan">Quét tem trên kệ</label>
        <input id="scan" ref={quet} autoComplete="off" autoCapitalize="characters" placeholder={`Ví dụ ${id}`} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); xet(); } }} />
        <p className="mut">Đúng vị trí thì tự ghi nhận. Trên kệ đang có {conLay(kho, id)} cái.</p>
      </>}
      {du && <><div className="rong du"><Icon ten="xong" co={40} /><b>Đã lấy đủ đơn</b><p>Bấm Done để trừ {can} cái khỏi tồn kho.</p></div>
        <div className="dock"><button className="go" id="done" disabled={ban} onClick={onDone}>{ban ? 'Đang lưu…' : 'Done, trừ tồn kho'}</button></div></>}
      {!d && !du && <p>Không còn chỗ nào để lấy tiếp. Nhập thêm hàng thì đơn này tự cập nhật.</p>}
      {daBoQua && !du && <button className="alt" id="wBack" onClick={onXemLai}>Quay lại các chỗ đã bỏ qua</button>}
      {diem.length > 1 && <><h3>Còn {diem.length - 1} điểm nữa</h3><ul className="log">{diem.slice(1).map((x) => <li key={x.slot.id}><div><b>{x.slot.id}</b><small>{x.sku}</small></div><strong>{x.n} cái</strong></li>)}</ul></>}
      {don.giu.length > 0 && <>
        <h3>Đã lấy, chờ Done</h3>
        <ul className="log" id="giu">{don.giu.map((g) => <li key={g.loc}><div><b>{g.sku}</b><small>{g.n} cái từ {g.loc}</small></div><button disabled={ban} onClick={() => onTraLai(g.loc)}>Trả lại kệ</button></li>)}</ul>
      </>}
      <details>
        <summary>Huỷ đơn</summary>
        <p className="mut">Hàng đã lấy cho đơn này cần trả về đúng chỗ cũ. Tồn kho không đổi.</p>
        {hoiHuy ? <button className="go" id="huy2" disabled={ban} onClick={onHuy}>Bấm lần nữa để huỷ đơn</button> : <button id="huy1" onClick={() => setHoiHuy(true)}>Huỷ đơn {don.ma}</button>}
      </details>
    </div>
  );
}
