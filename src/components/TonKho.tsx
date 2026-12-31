import { soDo } from '../lib/soDo';
import type { Kho } from '../data/types';
import { pallet, tongTon } from '../lib/kho';

const PHAN = [['A', 'Kệ'], ['05', 'Ô'], ['2', 'Tầng'], ['T', 'Trái']];
type Props = { kho: Kho; sapHet: string[]; onMa: (sku: string) => void };

export function TonKho({ kho, sapHet, onMa }: Props) {
  return (
    <>
      <h2 style={{ marginTop: 0 }}>Sắp hết hàng</h2>
      <div id="low">
        {sapHet.length ? (
          <ul className="list" style={{ margin: 0 }}>
            {sapHet.map((k) => <li key={k}><button onClick={() => onMa(k)}><span><b>{k}</b><small>Tối thiểu {kho.motors[k].min} cái</small></span><strong className="warn">Còn {tongTon(kho, k)}</strong></button></li>)}
          </ul>
        ) : <p className="mut">Không có mã nào dưới mức tối thiểu. Đặt mức trong trang của từng mã.</p>}
      </div>
      <h3>Sức chứa</h3>
      {kho.layout.ke.map(({ ma: k }) => {
        const ds = soDo(kho.layout).slots.filter((s) => s.ke === k), n = ds.filter((s) => pallet(kho, s.id)).length;
        return <div key={k}>Kệ {k}: {n} trên {ds.length} pallet<div className="bar"><i style={{ width: `${(n / ds.length) * 100}%` }} /></div></div>;
      })}
      <h3>Xuất ra Excel</h3>
      <p><a id="exTon" href="/api/xuat/ton" download>Tải tồn kho</a> · <a id="exLog" href="/api/xuat/lich-su" download>Tải lịch sử</a></p>
      <details>
        <summary>Cách đọc mã vị trí</summary>
        <div className="parts">{PHAN.map(([a, b]) => <div key={b}><b>{a}</b><span>{b}</span></div>)}</div>
        <p>Đứng đối diện mặt trước kệ, ô đếm 01 từ trái sang phải, tầng 1 sát đất. <b>T</b> là pallet bên trái, <b>P</b> là bên phải.</p>
      </details>
    </>
  );
}
