# MODENA — TEST_v2 Monolith

React/Vite + Express + MongoDB replica set. Backend là một ứng dụng Monolith, có các module tài khoản, sản phẩm/tồn kho, giỏ, đơn hàng và admin. COD là phương thức thanh toán hiện được hỗ trợ.

## Chạy demo nhanh trên máy cá nhân

Cần Node.js 24 trở lên và npm. Trên Windows dùng `npm.cmd` nếu PowerShell chặn `npm.ps1`.

```sh
cd client
npm ci
# Build dùng API cùng domain. PowerShell: $env:VITE_API_URL='/api'
# POSIX: export VITE_API_URL=/api
npm run build
cd ../server
npm ci
npm run demo
```

Mở http://localhost:8080. Tài khoản quản trị demo: `admin@modena.local` / `DemoAdmin123!`, trang `/quan-tri`. Tự đăng ký tài khoản khách để mua thử. Demo chỉ nghe trên loopback, dùng database tạm riêng và xóa khi dừng; không đọc `.env`, không kết nối dữ liệu đang có, không gửi email. Lần chạy đầu có thể cần tải MongoDB binary. Demo phục vụ việc xem và kiểm thử, không lưu dữ liệu lâu dài.

## Chạy với dữ liệu lưu lâu dài

Xem [hướng dẫn local](deploy/LOCAL.md), [vận hành và khôi phục](deploy/OPERATIONS.md), [hợp đồng dữ liệu/API](docs/data-api.md) và [bàn giao so với v1.0](docs/handover.md).

Cấu hình Render và trạng thái hạ tầng được ghi tại [staging](deploy/STAGING.md). `render.staging.yaml` là Blueprint riêng, chưa áp dụng. Sau khi có URL staging, chạy `node server/scripts/smoke.js https://<staging-host>` để kiểm tra không ghi dữ liệu.

## Kiểm thử

```sh
cd server
npm test
npm run test:integration
# Build client với VITE_API_URL=/api trước bước này
npx playwright install chromium
npm run test:browser
cd ../client
npm run lint
npm run build
```

Integration và browser test tạo MongoDB replica set riêng, không dùng `MONGODB_URI` hay dữ liệu trong `.env`. Test trình duyệt dùng Chromium headless. Có thể đặt `PLAYWRIGHT_EXECUTABLE_PATH` để dùng Chrome có sẵn; đặt `MONGOMS_DOWNLOAD_DIR` để chọn thư mục cache binary.

## Phạm vi bàn giao

Mốc v1.0 là commit `76082359f0a7a864609d2f13c93d202c4c6e261a`, chưa tạo tag mới. Nhánh làm việc: `feature/monolith-completion`. Không tự merge hoặc chuyển traffic production. Kết quả test local không chứng minh hạ tầng production, SMTP, HTTPS hay backup từ nhà cung cấp đã vận hành thành công.
