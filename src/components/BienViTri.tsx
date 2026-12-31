import { moTa, oSo, type Slot } from '../lib/soDo';

/** Biển vị trí giống tem dán trên kệ, kèm hình nhìn thẳng vào ô: chỗ tô cam là pallet cần tới. */
export function BienViTri({ slot }: { slot: Slot }) {
  const phan = [['Kệ', slot.ke], ['Ô', oSo(slot.o)], ['Tầng', slot.tang], ['Bên', slot.ben === 'T' ? 'Trái' : 'Phải']];
  return (
    <div className="bien" role="group" aria-label={`${slot.id}: ${moTa(slot)}`} data-loc={slot.id}>
      <div className="phan" aria-hidden="true">{phan.map(([t, v]) => <div key={t}><span>{t}</span><b>{v}</b></div>)}</div>
      <div className="mat" aria-hidden="true">
        {Array.from({ length: slot.soTang }, (_, i) => slot.soTang - i).map((t) => <div key={t}>{(['T', 'P'] as const).map((b) => <i key={b} className={t === slot.tang && b === slot.ben ? 'on' : ''} />)}</div>)}
      </div>
    </div>
  );
}
