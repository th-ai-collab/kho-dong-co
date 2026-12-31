// Giả làm phần mềm bán hàng: gửi một đơn ngẫu nhiên vào app kho đang chạy. Chạy: npm run don-thu
import { readFileSync } from 'node:fs';

const kho = JSON.parse(readFileSync(new URL('../mau/kho_ban_dau.json', import.meta.url), 'utf8')) as { pallets: Record<string, { sku: string }> };
const ma = [...new Set(Object.values(kho.pallets).map((p) => p.sku))].sort(() => Math.random() - 0.5).slice(0, 3);
const don = { ma: `THU-${Date.now() % 100000}`, khach: 'Khách thử', ghiChu: 'Đơn gửi từ script thử', hang: ma.map((sku) => ({ sku, sl: 1 })) };
const r = await fetch(`http://127.0.0.1:${process.env.PORT ?? 4000}/api/don`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(don) });
console.log(r.status, await r.json(), don.hang);
