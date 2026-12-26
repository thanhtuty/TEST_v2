# MODENA React storefront

## Chạy frontend

Trong thư mục `client`, chạy `npm install` nếu chưa có dependencies, sau đó `npm run dev`.
Trên PowerShell chặn script `npm.ps1`, dùng `npm.cmd run dev`.

- URL phát triển mặc định: http://localhost:5173
- `VITE_API_URL` trong `.env` có thể trỏ tới backend, ví dụ `http://localhost:5000/api`.
- Khi không đặt biến này, frontend gọi `/api`; Vite chuyển tiếp đến `http://localhost:5000`.
- Khi triển khai production, cấu hình `VITE_API_URL` lúc build hoặc reverse proxy `/api` về backend. Máy chủ phục vụ frontend cần fallback các đường dẫn React về `index.html`.
- Kiểm tra: `npm run lint` và `npm run build`.

## Các trang

| Đường dẫn                                     | Chức năng                                                                    |
| --------------------------------------------- | ---------------------------------------------------------------------------- |
| `/`                                           | Trang chủ, sản phẩm cập nhật gần nhất, danh mục lấy từ API                   |
| `/san-pham`                                   | Tìm kiếm, lọc danh mục/tồn kho, sắp xếp giá/tên/ngày cập nhật, phân trang    |
| `/san-pham/:id`                               | Ảnh, mô tả, giá, size, màu, tồn kho, thêm giỏ                                |
| `/yeu-thich`                                  | Sản phẩm được đánh dấu yêu thích trên trình duyệt                            |
| `/dang-nhap`, `/dang-ky`                      | Đăng nhập, tạo tài khoản                                                     |
| `/quen-mat-khau`, `/reset-password?token=...` | Khôi phục mật khẩu qua API hiện có                                           |
| `/tai-khoan`                                  | Sửa hồ sơ, đổi mật khẩu, đăng xuất                                           |
| `/gio-hang`                                   | Giỏ từ backend, cập nhật số lượng, xóa sản phẩm, cảnh báo món không khả dụng |
| `/thanh-toan`                                 | Thông tin giao hàng, đặt đơn COD                                             |
| `/don-hang`                                   | Lọc trạng thái, xem chi tiết, xác nhận hủy đơn đang chờ                      |

## Dữ liệu và phạm vi

- Không sửa mã nguồn backend, không thêm collection, seed hoặc sản phẩm tĩnh.
- Sản phẩm, danh mục, giá, ảnh, size, màu và tồn kho đều dùng API `/product`. Danh mục được suy ra từ sản phẩm thật vì backend chưa có endpoint danh mục riêng.
- Giỏ và tổng tiền hiển thị theo phản hồi `/cart`; đặt hàng gửi ID giỏ và thông tin người nhận để backend kiểm tra lại giá/tồn kho. Không tự áp phí giao hàng, giảm giá hay thanh toán trực tuyến khi backend chưa hỗ trợ.
- Khi kiểm tra, API trả 11 sản phẩm. Các sản phẩm được kiểm tra chưa có URL ảnh trong `images`, nên hiển thị ô báo thiếu ảnh. Thêm URL hợp lệ vào dữ liệu hiện có sẽ tự hiển thị; không thay bằng ảnh sản phẩm mẫu. Ảnh hero có sẵn chỉ dùng làm banner thương hiệu.
- Backend không có API yêu thích: chỉ lưu ID sản phẩm trong `localStorage` trên trình duyệt hiện tại; thông tin sản phẩm vẫn được lấy từ backend. Không đồng bộ yêu thích giữa thiết bị/tài khoản.
- Token đăng nhập được lưu ở `sessionStorage`. Khi phiên hết hạn, xóa trạng thái tài khoản và yêu cầu đăng nhập lại. Đổi/reset mật khẩu cũng xóa phiên frontend.
- Email khôi phục phụ thuộc cấu hình mail/backend hiện có. Backend hiện chỉ hỗ trợ COD; phần xử lý kho vẫn giữ nguyên hành vi backend.

## Tổ chức mã

- `/quan-tri`: đăng nhập quản trị bằng `/admin/auth/login`, phiên riêng trong `sessionStorage`, tổng quan tính từ dữ liệu thật, tìm kiếm/lọc sản phẩm và đơn hàng, thêm/sửa/xóa sản phẩm với xác nhận xóa, nhập URL ảnh vào `images`, xem chi tiết đơn và xác nhận chuyển trạng thái theo các bước backend hỗ trợ. Đăng xuất admin chỉ xóa phiên trên thiết bị vì backend chưa có endpoint đăng xuất admin.
- `src/pages/Admin.jsx` và `Admin.scss`: giao diện quản trị responsive, dùng token riêng với storefront; không tự tạo tài khoản admin. Cần tài khoản admin đã có trong MongoDB.

- `src/lib/api.js`: fetch, token, lỗi, timeout và định dạng tiền.
- `src/context/ShopContext.jsx`: sản phẩm, tài khoản, giỏ, yêu thích và thông báo.
- `src/components/UI.jsx`: icon, ảnh/placeholder, trạng thái tải/rỗng/lỗi, modal hỗ trợ bàn phím.
- `src/pages/Storefront.jsx`, `Account.jsx`, `Shopping.jsx`: các luồng hiển thị và gọi API.
- `src/layouts/clients/LayoutDefault`: điều hướng, routes, footer và SCSS responsive.

## Đã kiểm tra

Build production và lint không có lỗi/cảnh báo. Kiểm tra trình duyệt bằng dữ liệu API thật: trang chủ/danh sách, lọc danh mục, sắp xếp giá tăng dần, chi tiết và biến thể, chuyển đăng nhập khi thêm giỏ lúc chưa đăng nhập, menu mobile, lưu/bỏ yêu thích, tìm kiếm không có kết quả, chặn kết nối API để kiểm tra trạng thái lỗi và thử lại. Không tràn ngang ở các chiều rộng 360/390/768/1280/1440px đã kiểm tra. Không có lỗi JavaScript trong các luồng đã chạy. Các luồng yêu cầu xác thực đã nối theo controller hiện có nhưng chưa kiểm thử đầu cuối bằng tài khoản thật; không tự tạo tài khoản hay đơn hàng thử trong MongoDB.
