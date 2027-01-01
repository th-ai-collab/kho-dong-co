# Kho động cơ 3D, bản chạy tại công ty

Tra động cơ đang nằm ở đâu, chỉ đường tới đúng chỗ trên mô hình 3D, lấy hàng thì trừ tồn kho.

## Mở app

1. Cài Node.js bản LTS (22.18 trở lên) từ nodejs.org.
2. Chạy một lần trong thư mục app: `npm install` rồi `npm run build`. Làm phần “Nối với MongoDB Atlas” bên dưới.
3. Windows: bấm đúp `Mo app kho.bat`. Máy khác: chạy `npm start`.
4. Trình duyệt mở http://localhost:4000. Đóng cửa sổ đen là tắt app.

Muốn điện thoại hoặc máy khác cùng mạng công ty vào được, dùng `Mo app kho cho ca mang.bat` (hoặc `npm run start:lan`). App chưa có đăng nhập: ai ở trong mạng đó cũng sửa được tồn kho, nên không mở ra Internet.

## Nối với MongoDB Atlas (làm một lần)

Dữ liệu nằm trên MongoDB Atlas, nên máy chạy app phải có Internet.

1. Chép `.env.mau` thành `.env`. Mở `.env` bằng Notepad, dán chuỗi kết nối vào `KHO_MONGO` (giữ nguyên chữ `<db_password>`) và ghi mật khẩu vào `KHO_MONGO_MAT_KHAU`.
2. Trên [trang Atlas](https://cloud.mongodb.com), mục **Network Access**, thêm địa chỉ IP của máy chạy app. Mạng công ty đổi IP thì phải thêm lại.
3. Đang có dữ liệu của bản cũ (`data/kho.db`): tắt app, chạy `npm run chuyen-mongo`. Lệnh này chép riêng một bản, chuyển sang MongoDB rồi so từng dòng. Nó không sửa `kho.db` và từ chối nếu MongoDB đã có dữ liệu.

File `.env` chứa mật khẩu: không gửi cho ai, không đưa lên GitHub (git đã bỏ qua file này).

## Mở app bằng Docker (tuỳ chọn)

Dùng cách này thì app tự mở lại mỗi khi Docker Desktop chạy. Dữ liệu vẫn là dữ liệu trên MongoDB, giống cách mở thường.

1. Cài và mở Docker Desktop, chờ báo "Engine running".
2. Tắt app kiểu thường nếu đang mở, rồi bấm đúp `Mo app kho bang Docker.bat`. Máy khác: `docker compose up -d --build --wait`.

- Cập nhật app: lấy code mới rồi bấm lại file đó. Tắt app: `docker compose stop`.
- Cho cả mạng công ty vào: thêm dòng `KHO_MANG=0.0.0.0` vào `.env` rồi mở lại. Đặt mật khẩu quản trị trước khi làm bước này.
- Lệnh `npm run ...` ở các phần dưới chạy trong Docker: `docker compose run --rm kho npm run xoa-mat-khau`.

## Dữ liệu

- Toàn bộ dữ liệu nằm trong cơ sở dữ liệu `kho_dong_co` trên MongoDB Atlas: `pallets`, `motors`, `log` và `meta`.
- Mỗi ngày app chép toàn bộ về `data/sao-luu` trên máy này, giữ 30 bản. Chép thư mục này sang ổ khác định kỳ.
- Khôi phục: tắt app, chạy `npm run khoi-phuc -- data/sao-luu/kho-2027-01-01.json`. Dữ liệu đang có được chép ra `data` trước khi thay.
- Chỉ mở app ở một máy, các máy khác vào qua trình duyệt. Mở ở hai máy thì số vẫn đúng, nhưng màn hình máy này không tự cập nhật khi máy kia ghi.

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
    npm run test:db  # mở MongoDB để thử (cần Docker), không đụng dữ liệu thật
    npm test         # thử các quy tắc tồn kho
    npm run build    # đóng gói giao diện vào dist

- `src/config.ts`: kích thước kho và ô kệ, bố trí ban đầu. Số hiện tại là giả định.
- `src/lib/soDo.ts`: từ bố trí kệ tính ra mã vị trí và đường đi vòng qua kệ.
- `server/kho.ts`: cơ sở dữ liệu và mọi quy tắc tồn kho. `server/index.ts`: đường dẫn API.
- `src/App.tsx`, `src/components/`: màn hình. `src/scene/`: mô hình 3D. `src/data/`: gọi máy chủ.
- `scripts/tao_tem.py`: tạo PDF tem vị trí.
