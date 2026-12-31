# Kho động cơ 3D, bản chạy tại công ty

Nhận đơn từ phần mềm bán hàng, dẫn đội lấy hàng tới từng motor trên mô hình 3D, bấm Done thì trừ tồn kho.

## Mở app

1. Cài Node.js bản LTS (22.18 trở lên) từ nodejs.org.
2. Nếu lấy code từ GitHub (không phải file zip), chạy một lần trong thư mục app: `npm install` rồi `npm run build`.
3. Windows: bấm đúp `Mo app kho.bat`. Máy khác: chạy `npm start`.
4. Trình duyệt mở http://localhost:4000. Đóng cửa sổ đen là tắt app.

Muốn điện thoại hoặc máy khác cùng mạng công ty vào được, dùng `Mo app kho cho ca mang.bat` (hoặc `npm run start:lan`). App chưa có đăng nhập: ai ở trong mạng đó cũng sửa được tồn kho, nên không mở ra Internet.

## Dữ liệu

- `data/kho.db` (SQLite) là toàn bộ dữ liệu. Tạo ra ở lần mở đầu tiên từ `mau/kho_ban_dau.json`.
- Mỗi ngày app tự sao lưu một bản vào `data/sao-luu`, giữ 30 bản. Chép thư mục này sang ổ khác định kỳ, phòng khi hỏng máy.
- Khôi phục: tắt app, xoá `kho.db`, `kho.db-wal`, `kho.db-shm`, chép bản sao lưu vào và đổi tên thành `kho.db`.

## Gửi đơn vào app

    POST http://localhost:4000/api/don
    Content-Type: application/json

    {
      "ma": "DH/001",
      "khach": "Công ty ABC",
      "ghiChu": "Giao trước 10h",
      "hang": [
        { "sku": "GH28-0.75KW-25", "sl": 2 },
        { "sku": "GV32-1.5KW-30", "sl": 1 }
      ]
    }

- Thành công: `{ "ok": true, "ma": "DH/001" }`. Lỗi: `{ "loi": "..." }`, mã 400 (sai dữ liệu) hoặc 409 (đơn đã có nhưng khác hàng).
- Gửi lại cùng một đơn không tạo trùng.
- `sku` phải trùng mã trong app kho. Mã lạ vẫn nhận, nhưng đơn báo thiếu hàng.
- Xem trạng thái: `GET /api/don/DH%2F001`, trường `trangThai` là `moi`, `xong` hoặc `huy` (dấu / viết thành %2F).

Thử nhanh khi app đang mở: `npm run don-thu`.

## Trang quản trị

Bấm nút bên phải ô tên ở đầu trang. Lần đầu mở ngay trên máy chạy app để đặt mật khẩu chung, ít nhất 6 ký tự.

- **Bố trí kệ**: kéo, xoay, thêm, xoá kệ trên mặt bằng. Hàng đi theo kệ. Kệ còn hàng thì chưa xoá được. Lưu xong app tự tính lại đường đi.
- **Khu hàng**: chọn các tầng kệ cho từng nhóm (GH28, GV50...). Khi nhập hàng, app gợi ý chỗ trống trong khu này trước.
- **Xếp pallet**: kéo pallet sang chỗ trống, xem các pallet nằm sai khu.

Quên mật khẩu: tắt app, chạy `npm run xoa-mat-khau`, mở lại rồi đặt mật khẩu mới.
Mật khẩu chỉ khoá phần bố trí kệ, khu hàng và xoá dữ liệu mẫu. Lấy, nhập, chuyển, kiểm kê thì ai mở app cũng làm được.
Kệ mới cần tem: `python3 scripts/tao_tem.py D 4 3` (tên kệ, số ô, số tầng).

## Quy tắc tồn kho

- Xác nhận lấy ở một chỗ: giữ hàng cho đơn, đơn khác không lấy trùng, tồn chưa đổi.
- Lấy đủ thì nút Done hiện ra. Done trừ tồn cả đơn một lần và ghi lịch sử.
- Huỷ đơn: bỏ giữ hàng, tồn không đổi.
- Lấy lẻ ở “Tra hàng” không theo đơn thì trừ ngay.
- Kiểm kê: nhập số đếm được trên kệ, không tính hàng đã lấy ra chờ Done.

## Sửa code

    npm install
    npm start        # máy chủ, cổng 4000
    npm run dev      # giao diện tự cập nhật khi sửa, mở song song với npm start
    npm test         # thử các quy tắc tồn kho
    npm run build    # đóng gói giao diện vào dist

- `src/config.ts`: kích thước kho và ô kệ, bố trí ban đầu. Số hiện tại là giả định.
- `src/lib/soDo.ts`: từ bố trí kệ tính ra mã vị trí và đường đi vòng qua kệ.
- `server/kho.ts`: cơ sở dữ liệu và mọi quy tắc tồn kho. `server/index.ts`: đường dẫn API.
- `src/App.tsx`, `src/components/`: màn hình. `src/scene/`: mô hình 3D. `src/data/`: gọi máy chủ.
- `scripts/tao_tem.py`: tạo PDF tem vị trí.
