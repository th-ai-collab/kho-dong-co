const hai = (n: number) => String(n).padStart(2, '0');
export const ngay = (d: string) => (d ? d.split('-').reverse().join('/') : '');
export const homNay = () => { const d = new Date(); return `${d.getFullYear()}-${hai(d.getMonth() + 1)}-${hai(d.getDate())}`; };
export const luc = (t: string) => { const d = new Date(t); return `${hai(d.getDate())}/${hai(d.getMonth() + 1)} ${hai(d.getHours())}:${hai(d.getMinutes())}`; };
