# Kho động cơ 3D, bản chạy tại công ty

Tra động cơ đang nằm ở đâu, chỉ đường tới đúng chỗ trên mô hình 3D, lấy hàng thì trừ tồn kho.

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

## Trang quản trị

Bấm nút bên phải ô tên ở đầu trang. Lần đầu mở ngay trên máy chạy app để đặt mật khẩu chung, ít nhất 6 ký tự.

- **Bố trí kệ**: kéo, xoay, thêm, xoá kệ trên mặt bằng. Hàng đi theo kệ. Kệ còn hàng thì chưa xoá được. Lưu xong app tự tính lại đường đi.
- **Khu hàng**: chọn các tầng kệ cho từng nhóm (GH28, GV50...). Khi nhập hàng, app gợi ý chỗ trống trong khu này trước.
- **Xếp pallet**: kéo pallet sang chỗ trống, xem các pallet nằm sai khu.

Quên mật khẩu: tắt app, chạy `npm run xoa-mat-khau`, mở lại rồi đặt mật khẩu mới.
Mật khẩu chỉ khoá phần bố trí kệ, khu hàng và xoá dữ liệu mẫu. Lấy, nhập, chuyển, kiểm kê thì ai mở app cũng làm được.
Kệ mới cần tem: `python3 scripts/tao_tem.py D 4 3` (tên kệ, số ô, số tầng).

## Quy tắc tồn kho

- Lấy hàng ở “Tra hàng”: trừ tồn ngay và ghi lịch sử. Bấm nhầm thì hoàn tác được.
- Kiểm kê: nhập số đếm được trên kệ.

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
