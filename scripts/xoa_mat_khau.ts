// Quên mật khẩu quản trị: tắt app, chạy `npm run xoa-mat-khau`, mở lại app rồi đặt mật khẩu mới.
import { chayLenh } from '../server/ketNoi.ts';
import { moKho } from '../server/kho.ts';

await chayLenh(async (c) => { await moKho(c).xoaMatKhau(); console.log('Đã xoá mật khẩu quản trị.'); });
