import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { moKho } from '../server/kho.ts';

// Bỏ một kệ cùng hàng mẫu trên kệ. Tắt app trước khi chạy.
// npm run xoa-ke C          chỉ xem trên kệ có gì
// npm run xoa-ke C -- --xoa sao lưu rồi xóa
const [ma = ''] = process.argv.slice(2).filter((x) => !x.startsWith('-')), xoa = process.argv.includes('--xoa');
const data = resolve(process.env.KHO_DATA ?? join(import.meta.dirname, '../data')), file = join(data, 'kho.db');
if (!/^[A-Z]$/.test(ma) || !existsSync(file)) { console.error(existsSync(file) ? 'Ghi tên kệ, ví dụ: npm run xoa-ke C' : `Chưa có dữ liệu ở ${file}.`); process.exit(1); }
const kho = moKho(file);
try {
  const ds = kho.hangTrenKe(ma);
  console.log(`Kệ ${ma}: ${new Set(ds.map((h) => h.loc)).size} chỗ có hàng, ${ds.reduce((t, h) => t + h.qty, 0)} cái.`);
  for (const h of ds.filter((x) => x.tay)) console.log(`  Đã thao tác tay: ${h.loc} ${h.sku} ${h.qty} cái`);
  if (xoa) {
    const ban = join(data, `kho-truoc-xoa-ke-${ma}-${Date.now()}.db`);
    kho.saoLuu(ban);
    kho.xoaKe(ma);
    console.log(`Đã xóa kệ ${ma}. Bản sao lưu: ${ban}`);
  }
} catch (e) { console.error((e as Error).message); process.exitCode = 1; } finally { kho.dong(); }
