import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { MongoClient, MongoError } from 'mongodb';

const GOC = resolve(import.meta.dirname, '..');
/** Nơi để bản sao lưu hằng ngày, và dữ liệu kho.db của bản cũ. */
export const DATA = resolve(process.env.KHO_DATA ?? join(GOC, 'data'));
export const TEN_DB = 'kho_dong_co';

/** Lỗi có thể hiện thẳng cho người dùng. */
export class Loi extends Error {
  ma: number;
  constructor(chu: string, ma = 409) { super(chu); this.ma = ma; }
}

/** Chuỗi kết nối lấy từ .env. Mật khẩu để dòng riêng, ký tự đặc biệt được tự mã hoá. */
function chuoi() {
  const uri = process.env.KHO_MONGO?.trim(), mk = process.env.KHO_MONGO_MAT_KHAU;
  if (!uri) throw new Loi('Chưa có chuỗi kết nối MongoDB. Chép file .env.mau thành .env rồi điền theo hướng dẫn trong đó.');
  if (!uri.includes('<db_password>')) return uri;
  if (!mk) throw new Loi('Chưa điền mật khẩu MongoDB. Mở file .env, ghi vào dòng KHO_MONGO_MAT_KHAU.');
  return uri.replace('<db_password>', () => encodeURIComponent(mk));
}

export const matKetNoi = () => new Loi('Không tới được cơ sở dữ liệu. Kiểm tra Internet, xem tab Lịch sử đã ghi chưa rồi hãy thử lại.', 503);
/** Lỗi của MongoDB nói bằng lời. Lỗi khác giữ nguyên. */
export function dichLoi(e: unknown): unknown {
  if (!(e instanceof MongoError)) return e;
  if (e.code === 18 || e.code === 8000) return new Loi('MongoDB không nhận tên hoặc mật khẩu. Kiểm tra lại file .env.', 503);
  if (e.name === 'MongoParseError') return new Loi('Chuỗi kết nối MongoDB trong file .env không đúng dạng.', 503);
  return matKetNoi();
}

export async function ketNoi(uri?: string) {
  const env = join(GOC, '.env');
  if (!uri && existsSync(env)) process.loadEnvFile(env);
  try {
    const client = new MongoClient(uri ?? chuoi(), { ignoreUndefined: true, serverSelectionTimeoutMS: 10_000, socketTimeoutMS: 10_000, appName: TEN_DB });
    await client.connect();
    return client;
  } catch (e) {
    const l = dichLoi(e);
    // Ở lúc mở app, nguyên nhân hay gặp nhất ngoài mất mạng là Atlas chưa cho phép địa chỉ IP của máy.
    throw l instanceof Loi && e instanceof MongoError && l.message.startsWith('Không tới được')
      ? new Loi(`Không tới được MongoDB. Kiểm tra Internet, và mục Network Access trên Atlas đã cho phép máy này chưa. (${e.name})`) : l;
  }
}

/** Chạy một lệnh ở cửa sổ đen: nối, làm, đóng; lỗi thì in câu dễ hiểu. */
export async function chayLenh(viec: (c: MongoClient) => Promise<void>) {
  let c: MongoClient | undefined;
  try { c = await ketNoi(); await viec(c); } catch (e) { const l = dichLoi(e); console.error(l instanceof Loi ? l.message : l); process.exitCode = 1; } finally { await c?.close(); }
}
