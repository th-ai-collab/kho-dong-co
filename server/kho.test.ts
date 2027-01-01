import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { LAYOUT_DAU } from '../src/config.ts';
import { kiemLayout, nuaCo, soDo } from '../src/lib/soDo.ts';
import type { Layout } from '../src/data/types.ts';
import { docSqlite } from '../scripts/doc_sqlite.ts';
import { ketNoi } from './ketNoi.ts';
import { moKho, type DuLieu, type KhoDb } from './kho.ts';

const KE_C: Layout = { ...LAYOUT_DAU, ke: ['A', 'B', 'C'].map((ma, i) => ({ ma, x: 1.5, z: -9 + i * 7.5, goc: 0, o: 12, tang: 3 })) };
const dau = (): DuLieu => ({
  chung: { mau: true, khu: {}, layout: KE_C }, log: [], motors: [{ sku: 'X' }, { sku: 'Y', min: 3 }],
  pallets: {
    'A-01-1T': { v: 'V1', hang: [{ sku: 'X', qty: 5, in: '2026-01-01' }, { sku: 'Y', qty: 1, in: '2026-01-01' }] },
    'B-01-1T': { v: 'V2', hang: [{ sku: 'X', qty: 2, in: '2026-02-01' }] },
    'C-01-1T': { v: '', hang: [{ sku: 'Y', qty: 4, in: '2026-01-01' }] },
  },
});
const client = await ketNoi(process.env.KHO_MONGO_THU ?? 'mongodb://127.0.0.1:27018/?directConnection=true');
const dbThu: string[] = [];
const moDb = () => { const ten = `thu_${process.pid}_${dbThu.length}`; dbThu.push(ten); return ten; };
after(async () => { for (const ten of dbThu) await client.db(ten).dropDatabase(); await client.close(); });
const mo = async (ten = moDb()) => { const k = moKho(client, ten); await k.napHet(dau()); return k; };
const p = async (k: KhoDb, loc: string) => JSON.parse(JSON.stringify((await k.doc()).pallets[loc] ?? null));

test('lấy một mã, các mã khác trên pallet giữ nguyên; hoàn tác một lần', async () => {
  const k = await mo();
  await assert.rejects(() => k.lay({ loc: 'B-01-1T', sku: 'X', n: 3 }), /chỉ còn 2 cái/);
  await assert.rejects(() => k.lay({ loc: 'B-01-1T', sku: 'Y', n: 1 }), /không còn mã Y/);
  await k.lay({ loc: 'A-01-1T', sku: 'Y', n: 1 });
  assert.deepEqual((await p(k, 'A-01-1T')).hang, [{ sku: 'X', qty: 5, in: '2026-01-01' }]);
  const ids = (await k.lay({ loc: 'B-01-1T', sku: 'X', n: 2 })).logIds;
  assert.equal((await p(k, 'B-01-1T')), null);
  await k.hoanTac({ ids });
  assert.deepEqual((await p(k, 'B-01-1T')), { v: 'V2', hang: [{ sku: 'X', qty: 2, in: '2026-02-01' }] });
  await assert.rejects(() => k.hoanTac({ ids }), /không hoàn tác/);
});
test('nhập nhiều mã lên một pallet, xếp thêm vào pallet cùng nhãn, hoàn tác cả lần', async () => {
  const k = await mo(), hang = [{ sku: 'X', n: 2 }, { sku: 'Y', n: 3 }];
  await assert.rejects(() => k.nhap({ loc: 'Z-01-1T', v: 'V1', hang }), /Không có vị trí/);
  await assert.rejects(() => k.nhap({ loc: 'A-02-1T', v: 'V3', hang }), /V1, V2/);
  await assert.rejects(() => k.nhap({ loc: 'A-02-1T', v: 'V1', hang: [hang[0], hang[0]] }), /hai lần/);
  await assert.rejects(() => k.nhap({ loc: 'A-01-1T', v: 'V2', hang }), /là V1/);
  // Một mã sai thì không ghi mã nào.
  await assert.rejects(() => k.nhap({ loc: 'A-02-1T', v: 'V1', hang: [...hang, { sku: 'LA', n: 1 }] }), /LA chưa có/);
  assert.equal((await p(k, 'A-02-1T')), null);
  const truoc = (await p(k, 'A-01-1T')), ids = (await k.nhap({ loc: 'A-01-1T', v: 'V1', hang })).logIds;
  assert.deepEqual((await p(k, 'A-01-1T')).hang, [{ sku: 'X', qty: 7, in: '2026-01-01' }, { sku: 'Y', qty: 4, in: '2026-01-01' }]);
  await k.hoanTac({ ids });
  assert.deepEqual((await p(k, 'A-01-1T')), truoc);
  const id2 = (await k.nhap({ loc: 'A-02-1T', v: 'V2', hang })).logIds;
  await k.lay({ loc: 'A-02-1T', sku: 'Y', n: 1 });
  await assert.rejects(() => k.hoanTac({ ids: id2 }), /đã thay đổi/);
  assert.deepEqual((await p(k, 'A-02-1T')).hang.map((h: any) => h.qty), [2, 2], 'hoàn tác hỏng thì không đổi mã nào');
});
test('kiểm kê cả pallet và sửa nhãn V', async () => {
  const k = await mo();
  await assert.rejects(() => k.kiemKe({ loc: 'A-01-1T', v: 'V1', hang: [{ sku: 'X', n: 3 }] }), /vừa thay đổi/);
  await k.kiemKe({ loc: 'A-01-1T', v: 'V2', hang: [{ sku: 'X', n: 3 }, { sku: 'Y', n: 0 }] });
  assert.deepEqual((await p(k, 'A-01-1T')), { v: 'V2', hang: [{ sku: 'X', qty: 3, in: '2026-01-01' }] });
});
test('quản trị ghi hàng vào một vị trí: chỗ trống, sửa số, bỏ mã, và chặn khi số đã đổi', async () => {
  const k = await mo();
  await k.datHang({ loc: 'A-02-1T', v: 'V2', cu: [], hang: [{ sku: 'X', n: 4 }, { sku: 'Y', n: 1 }] });
  assert.deepEqual([(await p(k, 'A-02-1T')).v, (await p(k, 'A-02-1T')).hang.map((h: any) => [h.sku, h.qty])], ['V2', [['X', 4], ['Y', 1]]]);
  const cu = [{ sku: 'X', n: 5 }, { sku: 'Y', n: 1 }];
  await k.datHang({ loc: 'A-01-1T', v: 'V1', cu, hang: [{ sku: 'X', n: 6 }] });
  assert.deepEqual((await p(k, 'A-01-1T')).hang, [{ sku: 'X', qty: 6, in: '2026-01-01' }]);
  await assert.rejects(() => k.datHang({ loc: 'A-01-1T', v: 'V1', cu, hang: [] }), /vừa thay đổi/);
  await assert.rejects(() => k.datHang({ loc: 'A-03-1T', v: '', cu: [], hang: [{ sku: 'LA', n: 1 }] }), /LA chưa có/);
  await k.datHang({ loc: 'A-01-1T', v: 'V1', cu: [{ sku: 'X', n: 6 }], hang: [] });
  assert.equal((await p(k, 'A-01-1T')), null);
});
test('xoá số mẫu giữ danh mục, không xoá được số thật', async () => {
  const k = await mo(), s = (await k.xoaMau()).kho;
  assert.deepEqual([Object.keys(s.pallets).length, Object.keys(s.motors).length, s.motors.Y.min, s.mau], [0, 2, undefined, false]);
  await assert.rejects(() => k.xoaMau(), /số thật/);
});

test('bố trí kệ: hàng đi theo kệ, không bỏ được chỗ còn hàng', async () => {
  const k = await mo(), ke = structuredClone((await k.doc()).layout.ke);
  const doi = async (f: (x: typeof ke) => typeof ke) => (await k.datLayout({ ke: f(structuredClone(ke)) })).kho;
  await assert.rejects(() => doi((x) => x.filter((r) => r.ma !== 'C')), /Còn 1 pallet.*C-01-1T/);
  await assert.rejects(() => doi((x) => (x[1].z = 5.5, x)), /chồng lên nhau/);
  await assert.rejects(() => doi((x) => (x[0].goc = 90, x)), /ngoài kho/);
  await k.chuyen({ loc: 'C-01-1T', to: 'A-12-1P' });
  await k.datKhu({ nhom: 'GH28', khu: ['C1', 'A2'] });
  const s = await doi((x) => [...x.filter((r) => r.ma !== 'C'), { ma: 'D', x: -8, z: 7, goc: 90, o: 2, tang: 2 }]);
  assert.deepEqual(s.layout.ke.map((r) => r.ma), ['A', 'B', 'D']);
  assert.deepEqual(s.khu, { GH28: ['A2'] });
  await k.nhap({ loc: 'D-02-2P', v: '', hang: [{ sku: 'X', n: 1 }] });
  await assert.rejects(() => k.nhap({ loc: 'C-01-1T', v: '', hang: [{ sku: 'X', n: 1 }] }), /Không có vị trí/);
  await assert.rejects(() => k.datKhu({ nhom: 'GH28', khu: ['Z1'] }), /không hợp lệ/);
});
test('đường đi giống cũ ở bố trí gốc, và vòng qua kệ khi bị chắn', async () => {
  const { slot } = soDo(LAYOUT_DAU), a = slot['B-01-1T']!, c = slot['A-12-3P']!;
  assert.ok(Math.abs(a.x + 14) < 0.11 && Math.abs(a.met - 15) <= 1 && Math.abs(c.met - 54) <= 1, `${a.x} ${a.met} ${c.met}`);
  for (const l of [LAYOUT_DAU, { ...LAYOUT_DAU, ke: [{ ma: 'A', x: -12, z: 2, goc: 90, o: 5, tang: 1 }, { ma: 'B', x: 5, z: -4, goc: 180, o: 6, tang: 2 }, { ma: 'C', x: 16, z: 2, goc: 270, o: 6, tang: 2 }] }]) {
    assert.deepEqual(kiemLayout(l), []);
    const d = soDo(l);
    for (const s of d.slots) {
      const p = d.duongToi(s);
      assert.deepEqual(p[0], l.ban);
      for (let i = 1; i < p.length; i++) {
        const [x1, z1] = p[i - 1], [x2, z2] = p[i];
        assert.ok(Math.abs(x1 - x2) < 1e-6 || Math.abs(z1 - z2) < 1e-6, `chéo ${s.id} ${JSON.stringify(p)}`);
        for (const k of l.ke) {
          const [a, b] = nuaCo(k);
          assert.ok(Math.max(x1, x2) <= k.x - a + 1e-6 || Math.min(x1, x2) >= k.x + a - 1e-6 || Math.max(z1, z2) <= k.z - b + 1e-6 || Math.min(z1, z2) >= k.z + b - 1e-6, `${s.id} xuyên kệ ${k.ma}`);
        }
      }
    }
  }
});
test('mật khẩu quản trị', async () => {
  const k = await mo();
  assert.equal(await k.dungMatKhau(''), false);
  await assert.rejects(() => k.datMatKhau('123'), /6 ký tự/);
  await k.datMatKhau('kho-2026');
  assert.deepEqual([await k.dungMatKhau('kho-2026'), await k.dungMatKhau('sai'), (await k.doc()).coMatKhau, JSON.stringify(await k.doc()).includes('matkhau')], [true, false, true, false]);
});
test('hai máy lấy cùng lúc: không lấy quá số đang có, lịch sử đủ dòng', async () => {
  const ten = moDb(), k = await mo(ten), k2 = moKho(client, ten);
  const kq = await Promise.allSettled(Array.from({ length: 8 }, (_, i) => (i % 2 ? k : k2).lay({ loc: 'A-01-1T', sku: 'X', n: 1 })));
  const hong = kq.filter((r) => r.status === 'rejected');
  assert.equal(hong.length, 3);
  for (const r of hong) assert.match(String(r.reason), /không còn mã X/);
  const s = await k.doc();
  assert.deepEqual([s.pallets['A-01-1T'].hang.map((h) => h.sku), s.log.map((e) => e.left), s.log.map((e) => e.id)], [['Y'], [0, 1, 2, 3, 4], [5, 4, 3, 2, 1]]);
});
test('sao lưu rồi khôi phục ra đúng như cũ, không ghi đè khi chưa cho phép', async () => {
  const k = await mo();
  await k.nhap({ loc: 'A-02-1T', v: 'V2', hang: [{ sku: 'X', n: 2 }], by: 'An' });
  await k.datMatKhau('kho-2026');
  const ban = JSON.parse(JSON.stringify(await k.xuatHet())), truoc = (await k.doc()).phienBan;
  await k.lay({ loc: 'A-02-1T', sku: 'X', n: 2 });
  await assert.rejects(() => k.napHet(ban), /không ghi đè/);
  await k.napHet(ban, true);
  assert.deepEqual(JSON.parse(JSON.stringify(await k.xuatHet())), ban);
  assert.ok((await k.doc()).phienBan > truoc);
  assert.equal(await k.dungMatKhau('kho-2026'), true);
  assert.deepEqual((await k.lay({ loc: 'A-02-1T', sku: 'X', n: 1 })).logIds, [2]);
});
test('chuyển từ SQLite: đủ hàng, lịch sử, bố trí, khu, mật khẩu; hoàn tác được thao tác cũ', async () => {
  const thu = mkdtempSync(join(tmpdir(), 'kho-')), f = join(thu, 'kho.db'), cu = new DatabaseSync(f);
  cu.exec(`CREATE TABLE motors(sku TEXT PRIMARY KEY, mota TEXT, toithieu INTEGER) STRICT; INSERT INTO motors VALUES('X','mô tả',2),('Y',NULL,NULL);
    CREATE TABLE hang(loc TEXT NOT NULL, sku TEXT NOT NULL, v TEXT NOT NULL DEFAULT '', qty INTEGER NOT NULL, ngay TEXT NOT NULL, PRIMARY KEY(loc, sku)) STRICT; INSERT INTO hang VALUES('C-01-1T','Y','V1',4,'2026-01-01'),('C-01-1T','X','V1',5,'2026-01-02');
    CREATE TABLE log(id INTEGER PRIMARY KEY, t TEXT NOT NULL, nguoi TEXT NOT NULL, k TEXT NOT NULL, sku TEXT NOT NULL, n INTEGER NOT NULL, loc TEXT NOT NULL, den TEXT, con INTEGER NOT NULL, don TEXT, ngay TEXT, dahoan INTEGER NOT NULL DEFAULT 0, v TEXT NOT NULL DEFAULT '') STRICT;
    INSERT INTO log VALUES(7,'2026-01-02T00:00:00Z','An','Lấy','X',-1,'C-01-1T',NULL,5,NULL,'2026-01-02',0,'V1');
    CREATE TABLE meta(khoa TEXT PRIMARY KEY, gt TEXT) STRICT; INSERT INTO meta VALUES('mau','0'),('khu','{"GV2.5":["A1"]}'),('matkhau','aa:bb');`);
  assert.throws(() => docSqlite(f), /C-01-1T/, 'hàng ở chỗ không có trên bố trí thì không chuyển');
  cu.prepare("INSERT INTO meta VALUES('layout',?)").run(JSON.stringify(KE_C));
  cu.close();
  const k = moKho(client, moDb());
  await k.napHet(docSqlite(f));
  const s = await k.doc();
  assert.deepEqual([await p(k, 'C-01-1T'), s.motors.X, s.khu, s.layout, s.coMatKhau, s.mau], [
    { v: 'V1', hang: [{ sku: 'Y', qty: 4, in: '2026-01-01' }, { sku: 'X', qty: 5, in: '2026-01-02' }] }, { sku: 'X', desc: 'mô tả', min: 2 }, { 'GV2.5': ['A1'] }, KE_C, true, false]);
  await k.hoanTac({ ids: [7] });
  assert.equal((await p(k, 'C-01-1T')).hang[1].qty, 6);
  assert.equal((await k.doc()).log[0].id, 8);
  rmSync(thu, { recursive: true });
});
