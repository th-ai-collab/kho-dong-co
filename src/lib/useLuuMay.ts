import { useEffect, useState } from 'react';

/** State nhớ trên trình duyệt này; máy chặn lưu trữ thì vẫn chạy như state thường. */
export function useLuuMay<T>(khoa: string, dau: T, doc: (s: string) => T, ghi: (v: T) => string) {
  const [v, setV] = useState<T>(() => { try { const s = localStorage.getItem(khoa); return s == null ? dau : doc(s); } catch { return dau; } });
  useEffect(() => { try { localStorage.setItem(khoa, ghi(v)); } catch { /* bỏ qua */ } });
  return [v, setV] as const;
}
