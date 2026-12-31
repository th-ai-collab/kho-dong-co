import type { Kho, TraLoi } from './types';

/* Vé quản trị: chỉ sống trong tab đang mở, mất khi đóng trình duyệt. */
export const coVe = () => sessionStorage.getItem('kho_ve');
export const boVe = () => sessionStorage.removeItem('kho_ve');
/** Đặt mật khẩu lần đầu hoặc đăng nhập trang quản trị. */
export async function vaoAdmin(viec: 'vao' | 'dat-mat-khau', mk: string) {
  const r = (await goi('admin/' + viec, { mk })) as unknown as { ve: string };
  sessionStorage.setItem('kho_ve', r.ve);
}

/** Gửi một lệnh tới máy chủ kho. Lỗi trả về có câu chữ để hiện thẳng cho người dùng. */
export async function goi(lenh: string, than: object): Promise<TraLoi> {
  let r: Response;
  const ve = coVe();
  try {
    r = await fetch('/api/' + lenh, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-App-Kho': '1', ...(ve && { 'X-Admin': ve }) }, body: JSON.stringify(than) });
  } catch { throw new Error('Không kết nối được máy chủ kho. Kiểm tra máy đang chạy app.'); }
  const b = await r.json().catch(() => null);
  if (r.status === 401) boVe();
  if (!r.ok || !b) throw new Error(b?.loi ?? 'Máy chủ kho gặp lỗi, thử lại nhé.');
  return b;
}

/** Nhận dữ liệu mới ngay khi có thay đổi; mất mạng thì trình duyệt tự nối lại. */
export function theoDoi(nhan: (k: Kho) => void, matMang: () => void) {
  const s = new EventSource('/api/su-kien');
  s.onmessage = (e) => nhan(JSON.parse(e.data));
  s.onerror = matMang;
  return () => s.close();
}
