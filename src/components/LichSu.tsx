import { useState } from 'react';
import type { SuKien } from '../data/types';
import { chuan } from '../lib/kho';
import { luc } from '../lib/ngay';

export function LichSu({ log }: { log: SuKien[] }) {
  const [loc, setLoc] = useState('');
  const q = chuan(loc);
  const ds = log.filter((e) => !q || chuan([e.sku, e.v, e.loc, e.to, e.by, e.k, e.don].join(' ')).includes(q)).slice(0, 200);
  return (
    <>
      <label htmlFor="lq" style={{ marginTop: 0 }}>Lọc lịch sử</label>
      <input id="lq" type="search" autoComplete="off" placeholder="Mã, vị trí hoặc tên người" value={loc} onChange={(e) => setLoc(e.target.value)} />
      <ul className="log" id="logs">
        {ds.map((e) => (
          <li key={e.id}>
            <div><b>{e.k} {e.sku}{e.v && ` (${e.v})`}</b><small>{e.loc}{e.to && ` sang ${e.to}`}, còn {e.left} cái mã này{e.don && `, đơn ${e.don}`}</small><small>{luc(e.t)}, {e.by || 'chưa ghi tên'}</small></div>
            <strong>{e.n > 0 && '+'}{e.n || ''}</strong>
          </li>
        ))}
        {!ds.length && <li className="mut">{q ? 'Không có lần nào khớp.' : 'Chưa có lần xuất nhập nào.'}</li>}
      </ul>
    </>
  );
}
