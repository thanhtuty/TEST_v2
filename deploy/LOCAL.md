# Chạy thử bằng Docker Compose

Cấu hình này chỉ dành cho máy cá nhân: MongoDB không cấu hình xác thực, dữ liệu nằm trong Docker volume, không có HTTPS, backup hay email. Không mở cổng này ra Internet và không dùng dữ liệu thực.

1. Cài Docker và Docker Compose.
2. Tạo file `.env` ở thư mục gốc với `JWT_SECRET=<giá trị ngẫu nhiên ít nhất 32 ký tự, riêng cho môi trường này>`. Không commit file này.
3. Chạy `docker compose up --build` và mở http://localhost:8080.
4. Để dừng: `docker compose down`. Không thêm `-v` nếu muốn giữ dữ liệu.
5. Kiểm tra API qua http://localhost:8080/api/health và http://localhost:8080/api/ready.

MongoDB chạy replica set `rs0`, có service init chờ primary trước khi server khởi động. Đây là database mới, không tự sao chép sản phẩm và tài khoản v1.0. Gửi mail đặt lại mật khẩu cần SMTP và cấu hình bổ sung. Máy phát triển hiện tại không có Docker; kết quả smoke test container xem GitHub Actions của commit mới.

Để thử image chứa cả frontend và backend: `docker compose --profile fullstack up --build`, mở thêm http://localhost:8081. Để chỉ chạy image này và database phụ thuộc: `docker compose --profile fullstack up --build monolith`. Đây vẫn là môi trường local không xác thực database.

Khởi tạo quản trị viên bằng script trong [hướng dẫn vận hành](OPERATIONS.md). Nếu không có Docker/MongoDB sẵn, dùng `npm run demo` theo README; database demo đó là tạm, khác volume của Compose.

## Chạy frontend/backend riêng khi phát triển

Tạo `server/.env` theo `server/.env.example`, điền MongoDB URI replica set và JWT_SECRET. `cd server && npm ci && npm run dev` (PowerShell có thể chạy từng lệnh). Terminal khác: `cd client`, `npm ci`, `npm run dev`. Frontend mặc định proxy `/api` sang localhost:5000. Nếu `client/.env` đã đặt VITE_API_URL đến dịch vụ khác, đặt lại theo môi trường bạn đang chạy; không dùng nhầm API production để thử dữ liệu.
