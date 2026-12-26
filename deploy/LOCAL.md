# Chạy thử bằng Docker Compose

Cấu hình này chỉ dành cho máy cá nhân: MongoDB không cấu hình xác thực, dữ liệu nằm trong Docker volume, không có HTTPS, backup hay email. Không mở cổng này ra Internet và không dùng dữ liệu thực.

1. Cài Docker và Docker Compose.
2. Tạo file `.env` ở thư mục gốc với `JWT_SECRET=<giá trị ngẫu nhiên dài, riêng cho môi trường này>`. Không commit file này.
3. Chạy `docker compose up --build` và mở http://localhost:8080.
4. Để dừng: `docker compose down`. Không thêm `-v` nếu muốn giữ dữ liệu.
5. Kiểm tra API qua http://localhost:8080/api/health và http://localhost:8080/api/ready.

Đây là database mới, không tự sao chép sản phẩm và tài khoản v1.0. Gửi mail đặt lại mật khẩu cần SMTP và cấu hình bổ sung. Chưa kiểm thử build/chạy Docker trong môi trường phát triển hiện tại.
