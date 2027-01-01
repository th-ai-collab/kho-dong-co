# Kho động cơ 3D, bản chạy tại công ty

Tra động cơ đang nằm ở đâu, chỉ đường tới đúng chỗ trên mô hình 3D, lấy hàng thì trừ tồn kho.

## Mở app

1. Cài Node.js bản LTS (22.18 trở lên) từ nodejs.org.
2. Nếu lấy code từ GitHub (không phải file zip), chạy một lần trong thư mục app: `npm install` rồi `npm run build`.
3. Windows: bấm đúp `Mo app kho.bat`. Máy khác: chạy `npm start`.
4. Trình duyệt mở http://localhost:4000. Đóng cửa sổ đen là tắt app.

Muốn điện thoại hoặc máy khác cùng mạng công ty vào được, dùng `Mo app kho cho ca mang.bat` (hoặc `npm run start:lan`). App chưa có đăng nhập: ai ở trong mạng đó cũng sửa được tồn kho, nên không mở ra Internet.

## Mở app bằng Docker (tuỳ chọn)

Dùng cách này thì không cần cài Node.js, và app tự mở lại mỗi khi Docker Desktop chạy. Chỉ dùng một trong hai cách trên cùng một máy: mỗi cách giữ dữ liệu riêng.

1. Cài và mở Docker Desktop, chờ báo "Engine running".
2. Tắt app kiểu cũ nếu đang mở, rồi bấm đúp `Mo app kho bang Docker.bat`. Máy khác: `docker compose up -d --build --wait`.
3. Lần đầu, app chép dữ liệu đang có trong `data/kho.db` vào Docker. Từ đó hai bên tách rời, `data/kho.db` không đổi nữa.

- Cập nhật app: lấy code mới rồi bấm lại file đó. Dữ liệu giữ nguyên.
- Tắt app: `docker compose stop`. **Không chạy `docker compose down -v`**: lệnh đó xoá cả dữ liệu.
- Cho cả mạng công ty vào: tạo file `.env` có dòng `KHO_MANG=0.0.0.0` rồi mở lại. Đặt mật khẩu quản trị trước khi làm bước này.
- Bản sao lưu hằng ngày vẫn nằm ở `data/sao-luu` trên máy. Khôi phục (thay tên file cho đúng ngày):

      docker compose stop
      docker compose run --rm kho sh -c "rm -f data/kho.db* && cp /may/sao-luu/kho-2027-01-01.db data/kho.db"
      docker compose start

- Lệnh `npm run ...` ở phần dưới: tắt app, chạy `docker compose run --rm kho npm run xoa-mat-khau`, rồi `docker compose start`.

## Dữ liệu

- `data/kho.db` (SQLite) là toàn bộ dữ liệu. Tạo ra ở lần mở đầu tiên từ `mau/kho_ban_dau.json`.
- Mỗi ngày app tự sao lưu một bản vào `data/sao-luu`, giữ 30 bản. Chép thư mục này sang ổ khác định kỳ, phòng khi hỏng máy.
- Khôi phục: tắt app, xoá `kho.db`, `kho.db-wal`, `kho.db-shm`, chép bản sao lưu vào và đổi tên thành `kho.db`.

- Bản cũ mỗi chỗ chỉ ghi được một mã. Lần đầu mở bản này, app tự đổi dữ liệu và chép bản cũ ra `data/kho-truoc-nang-cap.db`. Cần quay lại bản cũ thì dùng file đó.

## Nhãn trên thanh kệ

App ghi mỗi pallet giống nhãn viết tay trên thanh cam: `GV32 - 1,5`, rồi từng tỉ số với nét đếm (đủ ô vuông gạch chéo là 5). Màn Nhập hiện thêm nhãn V1 hoặc V2 và mũi tên chỉ pallet ở trên hay dưới thanh, để chép lên kệ. Một pallet chứa được nhiều tỉ số và chỉ có một nhãn V.

Khi nhập, bấm **Bấm chọn trên kệ** rồi bấm một chỗ màu xanh trong mô hình 3D để chọn nơi cất: chỗ trống, hoặc pallet cùng loại còn xếp thêm được.

Màu trong app: vàng là chỗ cần tới, cam là nhãn trên kệ, xanh là nút bấm.

## Trang quản trị

Bấm nút bên phải ô tên ở đầu trang. Lần đầu mở ngay trên máy chạy app để đặt mật khẩu chung, ít nhất 6 ký tự.

- **Bố trí kệ**: kéo, xoay, thêm, xoá kệ trên mặt bằng. Hàng đi theo kệ. Kệ còn hàng thì chưa xoá được. Lưu xong app tự tính lại đường đi.
- **Khu hàng**: chọn các tầng kệ cho từng nhóm (GH28, GV50...). Khi nhập hàng, app gợi ý chỗ trống trong khu này trước.
- **Xếp hàng**: bấm vào một vị trí trên kệ rồi ghi số lượng từng tỉ số ở đó, không cần tạo pallet. Kéo hàng sang chỗ trống để chuyển, xem hàng nằm sai khu.

Quên mật khẩu: tắt app, chạy `npm run xoa-mat-khau`, mở lại rồi đặt mật khẩu mới.
Mật khẩu chỉ khoá phần bố trí kệ, khu hàng, ghi hàng theo vị trí và xoá dữ liệu mẫu. Lấy, nhập, chuyển, kiểm kê thì ai mở app cũng làm được.
Dữ liệu tạo từ bản có kệ C và kệ B 12 ô: tắt app, chạy `npm run thu-gon` để xem hàng ở những chỗ sẽ bỏ, rồi `npm run thu-gon -- --xoa`. Lệnh này sao lưu trước, ghi lịch sử, thay bố trí kệ đã lưu bằng bố trí trong `src/config.ts`, và từ chối nếu ở đó có hàng đã nhập hoặc sửa tay.
Kệ mới cần tem: `python3 scripts/tao_tem.py D 4 3` (tên kệ, số ô, số tầng).

## Quy tắc tồn kho

- Lấy hàng ở “Tra hàng”: trừ tồn ngay và ghi lịch sử. Bấm nhầm thì hoàn tác được.
- Lấy một tỉ số thì các tỉ số khác trên pallet giữ nguyên.
- Nhập: cất nhiều tỉ số một lần, vào chỗ trống hoặc xếp thêm lên pallet cùng dòng, cùng công suất, cùng nhãn V. Xếp thêm vào mã đang có thì giữ ngày nhập cũ.
- Kiểm kê: đếm cả pallet, sửa được nhãn V. Chuyển chỗ là chuyển cả pallet.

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
