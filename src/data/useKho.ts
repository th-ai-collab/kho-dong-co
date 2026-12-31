import { useCallback, useEffect, useRef, useState } from 'react';
import { LAYOUT_DAU } from '../config';
import { goi, theoDoi } from './api';
import type { Kho } from './types';

const TRONG: Kho = { phienBan: 0, pallets: {}, motors: {}, don: [], log: [], mau: false, layout: LAYOUT_DAU, khu: {}, coMatKhau: false };

export function useKho() {
  const [kho, setKho] = useState<Kho>(TRONG);
  const moiNhat = useRef<Kho>(TRONG);
  const [tin, setTin] = useState('Đang tải tồn kho…');

  const nhan = useCallback((k: Kho) => {
    if (k.phienBan < moiNhat.current.phienBan) return;
    // Bố trí không đổi thì dùng lại đối tượng cũ, để khỏi tính lại đường đi và dựng lại kệ.
    if (JSON.stringify(k.layout) === JSON.stringify(moiNhat.current.layout)) k = { ...k, layout: moiNhat.current.layout };
    moiNhat.current = k;
    setKho(k);
  }, []);
  useEffect(() => theoDoi((k) => { setTin(''); nhan(k); }, () => setTin('Mất kết nối máy chủ kho, đang nối lại…')), [nhan]);

  const gui = useCallback(async (lenh: string, than: object) => { const r = await goi(lenh, than); nhan(r.kho); return r; }, [nhan]);
  /** Dữ liệu mới nhất, dùng trong thao tác chạy sau khi đã chờ. */
  const docMoi = useCallback(() => moiNhat.current, []);
  return { kho, docMoi, gui, tin, sanSang: kho.phienBan > 0 };
}
