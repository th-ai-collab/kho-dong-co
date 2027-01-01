import type { Pallet } from '../data/types';
import { gomNhan, tachMa } from '../lib/ma';

/** Nét đếm như viết tay trên thanh kệ: mỗi cái một nét, đủ 5 là ô vuông có gạch chéo. */
const NET = ['M3 3V17', 'M3 17H17', 'M3 3H17', 'M17 3V17', 'M3 3 17 17'];
function NetDem({ n }: { n: number }) {
  const o = Math.ceil(n / 5);
  if (o > 5) return null; // nhiều quá thì chỉ ghi số
  return <svg className="net" width={o * 20} height={20} viewBox={`0 0 ${o * 20} 20`} aria-hidden="true">{Array.from({ length: o }, (_, i) => <path key={i} transform={`translate(${i * 20})`} d={NET.slice(0, n - i * 5).join('')} />)}</svg>;
}

type Props = {
  pallet: Pallet;
  /** Tầng của pallet, chỉ truyền khi cần hiện đủ nhãn để chép lên thanh kệ: thêm nhãn V và mũi tên. */
  ghiTang?: number;
  sku?: string | null; onSku?: (sku: string) => void;
};

/** Nhãn trên thanh kệ cam, cùng cách ghi với kho: dòng - công suất - tỉ số và nét đếm. */
export function NhanKe({ pallet, ghiTang, sku, onSku }: Props) {
  // Pallet tầng 1 nằm dưới đất nên nhãn ghi ở thanh phía trên nó, mũi tên chỉ xuống.
  const duoi = ghiTang === 1;
  return (
    <div className="nhan">
      <div className="nhom">
        {gomNhan(pallet.hang).map(([nhan, ds]) => (
          <section key={nhan} aria-label={nhan}>
            <b>{nhan}</b>
            <div>
              {ds.map((h) => {
                const trong = <><b>{tachMa(h.sku).tiSo}</b><NetDem n={h.qty} /><span>{h.qty}<small> cái</small></span></>;
                return onSku ? <button key={h.sku} className="ts" aria-pressed={h.sku === sku} aria-label={`${h.sku}, ${h.qty} cái`} onClick={() => onSku(h.sku)}>{trong}</button> : <div key={h.sku} className="ts">{trong}</div>;
              })}
            </div>
          </section>
        ))}
      </div>
      {ghiTang && <div className="v" role="img" aria-label={`${pallet.v || 'Chưa ghi V1, V2'}, pallet ${duoi ? 'dưới' : 'trên'} thanh này`}><b>{pallet.v && `(${pallet.v})`}</b><i>{duoi ? '↓' : '↑'}</i></div>}
    </div>
  );
}
