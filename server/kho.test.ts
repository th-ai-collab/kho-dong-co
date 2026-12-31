import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LAYOUT_DAU } from '../src/config.ts';
import { kiemLayout, nuaCo, soDo } from '../src/lib/soDo.ts';
import { moKho, type BanDau } from './kho.ts';

const dau = (): BanDau => ({
  mau: true, log: [], motors: [{ sku: 'X' }, { sku: 'Y', min: 3 }],
  pallets: { 'A-01-1T': { sku: 'X', qty: 5, in: '2026-01-01' }, 'B-01-1T': { sku: 'X', qty: 2, in: '2026-02-01' }, 'C-01-1T': { sku: 'Y', qty: 4, in: '2026-01-01' } },
});
const mo = () => moKho(':memory:', dau());

test('lấy cho đơn thì giữ hàng, Done mới trừ tồn', () => {
  const k = mo();
  k.taoDon({ ma: 'D1', hang: [{ sku: 'x', sl: 4 }, { sku: 'Y', sl: 1 }] });
  k.layChoDon('D1', { loc: 'A-01-1T', n: 4 });
  assert.equal(k.doc().pallets['A-01-1T'].qty, 5);
  assert.throws(() => k.done('D1', {}), /chưa lấy đủ: Y/);
  k.layChoDon('D1', { loc: 'C-01-1T', n: 1 });
  const s = k.done('D1', { by: 'Hùng' }).kho;
  assert.equal(s.pallets['A-01-1T'].qty, 1);
  assert.equal(s.pallets['C-01-1T'].qty, 3);
  assert.equal(s.don[0].trangThai, 'xong');
  assert.deepEqual(s.log.map((e) => [e.k, e.don, e.by]), [['Xuất đơn', 'D1', 'Hùng'], ['Xuất đơn', 'D1', 'Hùng']]);
  assert.throws(() => k.done('D1', {}), /đã xong/);
});
test('hai đơn không giữ trùng một cái', () => {
  const k = mo();
  for (const ma of ['D1', 'D2']) k.taoDon({ ma, hang: [{ sku: 'X', sl: 4 }] });
  k.layChoDon('D1', { loc: 'A-01-1T', n: 4 });
  assert.throws(() => k.layChoDon('D2', { loc: 'A-01-1T', n: 2 }), /chỉ còn 1 cái/);
  assert.throws(() => k.lay({ loc: 'A-01-1T', n: 2 }), /chỉ lấy được 1 cái, 4 cái đang giữ/);
  assert.throws(() => k.chuyen({ loc: 'A-01-1T', to: 'A-02-1T' }), /đang giữ/);
  k.huy('D1', {});
  k.layChoDon('D2', { loc: 'A-01-1T', n: 4 });
});
test('không lấy quá số đơn cần, trả lại thì lấy lại được', () => {
  const k = mo();
  k.taoDon({ ma: 'D1', hang: [{ sku: 'X', sl: 2 }] });
  assert.throws(() => k.layChoDon('D1', { loc: 'A-01-1T', n: 3 }), /chỉ còn cần 2/);
  assert.throws(() => k.layChoDon('D1', { loc: 'C-01-1T', n: 1 }), /chỉ còn cần 0/);
  k.layChoDon('D1', { loc: 'A-01-1T', n: 2 });
  k.traLai('D1', { loc: 'A-01-1T' });
  k.layChoDon('D1', { loc: 'B-01-1T', n: 2 });
  assert.equal(k.done('D1', {}).kho.pallets['B-01-1T'], undefined);
});
test('gửi lại cùng đơn không tạo trùng, khác nội dung thì báo lỗi', () => {
  const k = mo(), d = { ma: 'D1', hang: [{ sku: 'X', sl: 1 }, { sku: 'X', sl: 1 }] };
  k.taoDon(d); k.taoDon(d);
  assert.equal(k.doc().don.length, 1);
  assert.deepEqual(k.doc().don[0].hang, [{ sku: 'X', n: 2 }].map((x) => Object.assign(Object.create(null), x)));
  assert.throws(() => k.taoDon({ ma: 'D1', hang: [{ sku: 'X', sl: 9 }] }), /khác danh sách/);
  assert.throws(() => k.taoDon({ hang: [{ sku: 'X', sl: 0 }] }), /số nguyên/);
  assert.throws(() => k.taoDon({ hang: [] }), /danh sách/);
  assert.equal(k.taoDon({ hang: [{ sku: 'LA', sl: 1 }] }).ma, 'PL-0001');
  assert.equal(k.taoDon({ hang: [{ sku: 'X', sl: 1 }] }).ma, 'PL-0002');
});
test('lấy lẻ, hoàn tác một lần, nhập, kiểm kê', () => {
  const k = mo();
  const id = k.lay({ loc: 'B-01-1T', n: 2 }).logId;
  assert.equal(k.doc().pallets['B-01-1T'], undefined);
  assert.deepEqual({ ...k.hoanTac({ id }).kho.pallets['B-01-1T'] }, { sku: 'X', qty: 2, in: '2026-02-01' });
  assert.throws(() => k.hoanTac({ id }), /không hoàn tác/);
  assert.throws(() => k.nhap({ loc: 'A-01-1T', sku: 'X', n: 1 }), /vừa có hàng/);
  assert.throws(() => k.nhap({ loc: 'Z-01-1T', sku: 'X', n: 1 }), /Không có vị trí/);
  k.taoDon({ ma: 'D1', hang: [{ sku: 'X', sl: 2 }] });
  k.layChoDon('D1', { loc: 'A-01-1T', n: 2 });
  // Sổ 5, giữ 2, người đếm thấy 3 trên kệ: khớp.
  assert.equal(k.kiemKe({ loc: 'A-01-1T', n: 3 }).kho.pallets['A-01-1T'].qty, 5);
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
  const s = doi((x) => [...x.filter((r) => r.ma !== 'C'), { ma: 'D', x: -8, z: -8, goc: 90, o: 2, tang: 2 }]);
  assert.deepEqual(s.layout.ke.map((r) => r.ma), ['A', 'B', 'D']);
  assert.deepEqual(s.khu, { GH28: ['A2'] });
  k.nhap({ loc: 'D-02-2P', sku: 'X', n: 1 });
  assert.throws(() => k.nhap({ loc: 'C-01-1T', sku: 'X', n: 1 }), /Không có vị trí/);
  assert.throws(() => k.datKhu({ nhom: 'GH28', khu: ['Z1'] }), /không hợp lệ/);
});
test('đường đi giống cũ ở bố trí gốc, và vòng qua kệ khi bị chắn', () => {
  const { slot } = soDo(LAYOUT_DAU), a = slot['A-01-1T']!, c = slot['C-12-3P']!;
  assert.ok(Math.abs(a.x + 14) < 0.11 && Math.abs(a.met - 7) <= 1 && Math.abs(c.met - 54) <= 1, `${a.x} ${a.met} ${c.met}`);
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
