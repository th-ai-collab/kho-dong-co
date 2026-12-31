import { useEffect, useState } from 'react';

/** Chuỗi nhớ trên trình duyệt này; máy chặn lưu trữ thì vẫn chạy như state thường. */
export function useLuuMay(khoa: string) {
  const [v, setV] = useState(() => { try { return localStorage.getItem(khoa) ?? ''; } catch { return ''; } });
  useEffect(() => { try { localStorage.setItem(khoa, v); } catch { /* bỏ qua */ } });
  return [v, setV] as const;
}
