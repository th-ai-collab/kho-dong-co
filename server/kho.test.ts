import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { LAYOUT_DAU } from '../src/config.ts';
import { kiemLayout, nuaCo, soDo } from '../src/lib/soDo.ts';
import { moKho, type BanDau, type KhoDb } from './kho.ts';

const dau = (): BanDau => ({
  mau: true, log: [], motors: [{ sku: 'X' }, { sku: 'Y', min: 3 }],
  pallets: {
    'A-01-1T': { v: 'V1', hang: [{ sku: 'X', qty: 5, in: '2026-01-01' }, { sku: 'Y', qty: 1, in: '2026-01-01' }] },
    'B-01-1T': { v: 'V2', hang: [{ sku: 'X', qty: 2, in: '2026-02-01' }] },
    'C-01-1T': { v: '', hang: [{ sku: 'Y', qty: 4, in: '2026-01-01' }] },
  },
});
const mo = () => moKho(':memory:', dau());
/** Đổi về đối tượng thường để so sánh. */
const p = (k: KhoDb, loc: string) => JSON.parse(JSON.stringify(k.doc().pallets[loc] ?? null));

test('lấy một mã, các mã khác trên pallet giữ nguyên; hoàn tác một lần', () => {
  const k = mo();
  assert.throws(() => k.lay({ loc: 'B-01-1T', sku: 'X', n: 3 }), /chỉ còn 2 cái/);
  assert.throws(() => k.lay({ loc: 'B-01-1T', sku: 'Y', n: 1 }), /không còn mã Y/);
  k.lay({ loc: 'A-01-1T', sku: 'Y', n: 1 });
  assert.deepEqual(p(k, 'A-01-1T').hang, [{ sku: 'X', qty: 5, in: '2026-01-01' }]);
  const ids = k.lay({ loc: 'B-01-1T', sku: 'X', n: 2 }).logIds;
  assert.equal(p(k, 'B-01-1T'), null);
  k.hoanTac({ ids });
  assert.deepEqual(p(k, 'B-01-1T'), { v: 'V2', hang: [{ sku: 'X', qty: 2, in: '2026-02-01' }] });
  assert.throws(() => k.hoanTac({ ids }), /không hoàn tác/);
});
test('nhập nhiều mã lên một pallet, xếp thêm vào pallet cùng nhãn, hoàn tác cả lần', () => {
  const k = mo(), hang = [{ sku: 'X', n: 2 }, { sku: 'Y', n: 3 }];
  assert.throws(() => k.nhap({ loc: 'Z-01-1T', v: 'V1', hang }), /Không có vị trí/);
  assert.throws(() => k.nhap({ loc: 'A-02-1T', v: 'V3', hang }), /V1, V2/);
  assert.throws(() => k.nhap({ loc: 'A-02-1T', v: 'V1', hang: [hang[0], hang[0]] }), /hai lần/);
  assert.throws(() => k.nhap({ loc: 'A-01-1T', v: 'V2', hang }), /là V1/);
  // Một mã sai thì không ghi mã nào.
  assert.throws(() => k.nhap({ loc: 'A-02-1T', v: 'V1', hang: [...hang, { sku: 'LA', n: 1 }] }), /LA chưa có/);
  assert.equal(p(k, 'A-02-1T'), null);
  const truoc = p(k, 'A-01-1T'), ids = k.nhap({ loc: 'A-01-1T', v: 'V1', hang }).logIds;
  assert.deepEqual(p(k, 'A-01-1T').hang, [{ sku: 'X', qty: 7, in: '2026-01-01' }, { sku: 'Y', qty: 4, in: '2026-01-01' }]);
  k.hoanTac({ ids });
  assert.deepEqual(p(k, 'A-01-1T'), truoc);
  const id2 = k.nhap({ loc: 'A-02-1T', v: 'V2', hang }).logIds;
  k.lay({ loc: 'A-02-1T', sku: 'Y', n: 1 });
  assert.throws(() => k.hoanTac({ ids: id2 }), /đã thay đổi/);
  assert.deepEqual(p(k, 'A-02-1T').hang.map((h: any) => h.qty), [2, 2], 'hoàn tác hỏng thì không đổi mã nào');
});
test('kiểm kê cả pallet và sửa nhãn V', () => {
  const k = mo();
  assert.throws(() => k.kiemKe({ loc: 'A-01-1T', v: 'V1', hang: [{ sku: 'X', n: 3 }] }), /vừa thay đổi/);
  k.kiemKe({ loc: 'A-01-1T', v: 'V2', hang: [{ sku: 'X', n: 3 }, { sku: 'Y', n: 0 }] });
  assert.deepEqual(p(k, 'A-01-1T'), { v: 'V2', hang: [{ sku: 'X', qty: 3, in: '2026-01-01' }] });
});
test('quản trị ghi hàng vào một vị trí: chỗ trống, sửa số, bỏ mã, và chặn khi số đã đổi', () => {
  const k = mo();
  k.datHang({ loc: 'A-02-1T', v: 'V2', cu: [], hang: [{ sku: 'X', n: 4 }, { sku: 'Y', n: 1 }] });
  assert.deepEqual([p(k, 'A-02-1T').v, p(k, 'A-02-1T').hang.map((h: any) => [h.sku, h.qty])], ['V2', [['X', 4], ['Y', 1]]]);
  const cu = [{ sku: 'X', n: 5 }, { sku: 'Y', n: 1 }];
  k.datHang({ loc: 'A-01-1T', v: 'V1', cu, hang: [{ sku: 'X', n: 6 }] });
  assert.deepEqual(p(k, 'A-01-1T').hang, [{ sku: 'X', qty: 6, in: '2026-01-01' }]);
  assert.throws(() => k.datHang({ loc: 'A-01-1T', v: 'V1', cu, hang: [] }), /vừa thay đổi/);
  assert.throws(() => k.datHang({ loc: 'A-03-1T', v: '', cu: [], hang: [{ sku: 'LA', n: 1 }] }), /LA chưa có/);
  k.datHang({ loc: 'A-01-1T', v: 'V1', cu: [{ sku: 'X', n: 6 }], hang: [] });
  assert.equal(p(k, 'A-01-1T'), null);
});
test('thu gọn kho: giữ bố trí cũ khi còn hàng, chặn hàng nhập tay, ghi lịch sử', () => {
  const k = mo(), co = () => k.doc().layout.ke.map((x) => x.ma + x.o).join();
  assert.equal(co(), 'A12,B12,C12');
  assert.equal(moKho(':memory:', { ...dau(), pallets: {} }).doc().layout, LAYOUT_DAU);
  k.nhap({ loc: 'B-11-1T', v: 'V1', hang: [{ sku: 'X', n: 1 }] });
  assert.throws(() => k.thuGon(), /tay ở B-11-1T/);
  assert.deepEqual([co(), p(k, 'C-01-1T').hang.length], ['A12,B12,C12', 1]);
  k.chuyen({ loc: 'B-11-1T', to: 'A-05-1T' });
  const s = k.thuGon().kho;
  assert.deepEqual([co(), Object.keys(s.pallets).sort().join(), s.log[0].k, s.log[0].n], ['A12,B10', 'A-01-1T,A-05-1T,B-01-1T', 'Bỏ chỗ', -4]);
});
test('mở dữ liệu bản cũ: giữ đủ hàng và lịch sử, có bản chép trước khi đổi', () => {
  const thu = mkdtempSync(join(tmpdir(), 'kho-')), f = join(thu, 'kho.db'), cu = new DatabaseSync(f);
  cu.exec(`CREATE TABLE motors(sku TEXT PRIMARY KEY, mota TEXT, toithieu INTEGER) STRICT; INSERT INTO motors VALUES('X',NULL,NULL);
    CREATE TABLE pallets(loc TEXT PRIMARY KEY, sku TEXT NOT NULL, qty INTEGER NOT NULL CHECK(qty > 0), ngay TEXT NOT NULL) STRICT; INSERT INTO pallets VALUES('A-01-1T','X',5,'2026-01-01');
    CREATE TABLE log(id INTEGER PRIMARY KEY, t TEXT NOT NULL, nguoi TEXT NOT NULL, k TEXT NOT NULL, sku TEXT NOT NULL, n INTEGER NOT NULL, loc TEXT NOT NULL, den TEXT, con INTEGER NOT NULL, don TEXT, ngay TEXT, dahoan INTEGER NOT NULL DEFAULT 0) STRICT;
    INSERT INTO log VALUES(1,'2026-01-02T00:00:00Z','An','Lấy','X',-1,'A-01-1T',NULL,5,NULL,'2026-01-01',0);
    CREATE TABLE meta(khoa TEXT PRIMARY KEY, gt TEXT) STRICT; INSERT INTO meta VALUES('mau','0');`);
  cu.close();
  for (let lan = 0; lan < 2; lan++) {
    const k = moKho(f, dau());
    assert.deepEqual([p(k, 'A-01-1T'), Object.keys(k.doc().pallets).length, k.doc().log.length], [{ v: '', hang: [{ sku: 'X', qty: 5, in: '2026-01-01' }] }, 1, 1]);
    k.dong();
  }
  const ban = new DatabaseSync(join(thu, 'kho-truoc-nang-cap.db'));
  assert.equal(ban.prepare('SELECT qty FROM pallets').get()!.qty, 5);
  ban.close();
  rmSync(thu, { recursive: true });
});
test('xoá số mẫu giữ danh mục, không xoá được số thật', () => {
  const k = mo(), s = k.xoaMau().kho;
  assert.deepEqual([Object.keys(s.pallets).length, Object.keys(s.motors).length, s.motors.Y.min, s.mau], [0, 2, undefined, false]);
  assert.throws(() => k.xoaMau(), /số thật/);
});

test('bố trí kệ: hàng đi theo kệ, không bỏ được chỗ còn hàng', () => {
  const k = mo(), ke = structuredClone(k.doc().layout.ke);
  const doi = (f: (x: typeof ke) => typeof ke) => k.datLayout({ ke: f(structuredClone(ke)) }).kho;
  assert.throws(() => doi((x) => x.filter((r) => r.ma !== 'C')), /Còn 1 pallet.*C-01-1T/);
  assert.throws(() => doi((x) => (x[1].z = 5.5, x)), /chồng lên nhau/);
  assert.throws(() => doi((x) => (x[0].goc = 90, x)), /ngoài kho/);
  k.chuyen({ loc: 'C-01-1T', to: 'A-12-1P' });
  k.datKhu({ nhom: 'GH28', khu: ['C1', 'A2'] });
  const s = doi((x) => [...x.filter((r) => r.ma !== 'C'), { ma: 'D', x: -8, z: 7, goc: 90, o: 2, tang: 2 }]);
  assert.deepEqual(s.layout.ke.map((r) => r.ma), ['A', 'B', 'D']);
  assert.deepEqual(s.khu, { GH28: ['A2'] });
  k.nhap({ loc: 'D-02-2P', v: '', hang: [{ sku: 'X', n: 1 }] });
  assert.throws(() => k.nhap({ loc: 'C-01-1T', v: '', hang: [{ sku: 'X', n: 1 }] }), /Không có vị trí/);
  assert.throws(() => k.datKhu({ nhom: 'GH28', khu: ['Z1'] }), /không hợp lệ/);
});
test('đường đi giống cũ ở bố trí gốc, và vòng qua kệ khi bị chắn', () => {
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
test('mật khẩu quản trị', () => {
  const k = mo();
  assert.equal(k.dungMatKhau(''), false);
  assert.throws(() => k.datMatKhau('123'), /6 ký tự/);
  k.datMatKhau('kho-2026');
  assert.deepEqual([k.dungMatKhau('kho-2026'), k.dungMatKhau('sai'), k.doc().coMatKhau, JSON.stringify(k.doc()).includes('matkhau')], [true, false, true, false]);
});
