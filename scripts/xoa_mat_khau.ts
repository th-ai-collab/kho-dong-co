// Quên mật khẩu quản trị: tắt app, chạy `npm run xoa-mat-khau`, mở lại app rồi đặt mật khẩu mới.
import { join, resolve } from 'node:path';
import { moKho } from '../server/kho.ts';

const kho = moKho(join(resolve(process.env.KHO_DATA ?? join(import.meta.dirname, '../data')), 'kho.db'));
kho.xoaMatKhau();
kho.dong();
console.log('Đã xoá mật khẩu quản trị.');
