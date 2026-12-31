const hai = (n: number) => String(n).padStart(2, '0');
export const ngay = (d: string) => (d ? d.split('-').reverse().join('/') : '');
export const homNay = () => { const d = new Date(); return `${d.getFullYear()}-${hai(d.getMonth() + 1)}-${hai(d.getDate())}`; };
/** Đơn đã chờ bao lâu, để biết đơn nào cần làm trước. */
export const choBaoLau = (t: string) => {
  const p = Math.floor((Date.now() - +new Date(t)) / 60000);
  return p < 1 ? 'vừa tới' : p < 60 ? `${p} phút trước` : p < 1440 ? `${Math.floor(p / 60)} giờ trước` : luc(t);
};
export const luc = (t: string) => { const d = new Date(t); return `${hai(d.getDate())}/${hai(d.getMonth() + 1)} ${hai(d.getHours())}:${hai(d.getMinutes())}`; };
