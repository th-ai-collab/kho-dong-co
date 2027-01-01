import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { moKho } from '../server/kho.ts';

// Đưa dữ liệu đã có về bố trí trong src/config.ts (kệ A 12 ô, kệ B 10 ô). Tắt app trước khi chạy.
// npm run thu-gon           chỉ xem hàng ở những chỗ sẽ bỏ
// npm run thu-gon -- --xoa  sao lưu rồi bỏ
const data = resolve(process.env.KHO_DATA ?? join(import.meta.dirname, '../data')), file = join(data, 'kho.db');
if (!existsSync(file)) { console.error(`Chưa có dữ liệu ở ${file}.`); process.exit(1); }
const kho = moKho(file);
try {
  const ds = kho.hangThua();
  console.log(`Ở chỗ sẽ bỏ: ${new Set(ds.map((h) => h.loc)).size} pallet, ${ds.reduce((t, h) => t + h.qty, 0)} cái.`);
  for (const h of ds.filter((x) => x.tay)) console.log(`  Đã thao tác tay: ${h.loc} ${h.sku} ${h.qty} cái`);
  if (process.argv.includes('--xoa')) {
    const ban = join(data, `kho-truoc-thu-gon-${Date.now()}.db`);
    kho.saoLuu(ban);
    console.log(`Bản sao lưu: ${ban}`);
    console.log(`Xong. Kệ: ${kho.thuGon().kho.layout.ke.map((k) => `${k.ma} ${k.o} ô`).join(', ')}.`);
  }
} catch (e) { console.error((e as Error).message); process.exitCode = 1; } finally { kho.dong(); }
