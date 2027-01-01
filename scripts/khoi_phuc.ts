// Thay toàn bộ dữ liệu trên MongoDB bằng một bản sao lưu. Tắt app trước khi chạy.
// npm run khoi-phuc -- data/sao-luu/kho-2027-01-01.json
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chayLenh, DATA, Loi } from '../server/ketNoi.ts';
import { moKho, type DuLieu } from '../server/kho.ts';

await chayLenh(async (c) => {
  const file = process.argv[2];
  if (!file) throw new Loi('Thiếu tên bản sao lưu. Ví dụ: npm run khoi-phuc -- data/sao-luu/kho-2027-01-01.json');
  const d = JSON.parse(readFileSync(file, 'utf8')) as DuLieu, kho = moKho(c);
  if (!d.chung || !d.pallets || !d.motors || !d.log) throw new Loi('File này không phải bản sao lưu của app kho.');
  if (await kho.daCo()) {
    const ban = join(DATA, `kho-truoc-khoi-phuc-${Date.now()}.json`);
    writeFileSync(ban, JSON.stringify(await kho.xuatHet()), { flush: true });
    console.log(`Dữ liệu đang có đã chép ra: ${ban}`);
  }
  await kho.napHet(d, true);
  console.log(`Đã khôi phục ${Object.keys(d.pallets).length} pallet, ${d.log.length} dòng lịch sử.`);
});
