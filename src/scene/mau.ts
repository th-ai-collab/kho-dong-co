import { useEffect, useState } from 'react';

const TEN = ['sky', 'floor', 'mark', 'tuong', 'beam', 'post', 'thung', 'chon'] as const;
export type Mau = Record<(typeof TEN)[number], string>;

/** Đọc màu từ biến CSS để 3D và giao diện dùng chung một bảng màu. */
function doc(): Mau {
  const i = document.createElement('i');
  i.hidden = true;
  document.body.append(i);
  const m = Object.fromEntries(TEN.map((t) => { i.style.color = `var(--${t})`; return [t, getComputedStyle(i).color]; })) as Mau;
  i.remove();
  return m;
}

export function useMau(): Mau {
  const [mau, setMau] = useState(doc);
  useEffect(() => {
    const lai = () => setMau(doc());
    const mq = matchMedia('(prefers-color-scheme:dark)');
    mq.addEventListener('change', lai);
    const mo = new MutationObserver(lai);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    document.fonts?.ready.then(lai); // vẽ lại chữ trong cảnh khi phông đã tải
    return () => { mq.removeEventListener('change', lai); mo.disconnect(); };
  }, []);
  return mau;
}
