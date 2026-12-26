# Bàn giao MODENA Monolith

Ngày kiểm chứng local: 27/12/2026. Repository: https://github.com/thanhtuty/TEST_v2. Nhánh: `feature/monolith-completion`; mốc v1.0 giữ nguyên tại `76082359f0a7a864609d2f13c93d202c4c6e261a`, chưa tự tạo tag hoặc merge main. Đã fetch và xác nhận nhánh bàn giao trước sửa ở `82c1a8cba2c072abcea539c7b307b77accfafd9b`; thư mục làm việc ban đầu sạch. Repository thực tế trên máy nằm trong `D:\workspace\project\test_v2\TEST_v2`.

## Kết quả kiểm chứng

- 19 unit/API test đạt sau cập nhật thiết kế tồn kho, bao gồm giới hạn xác thực và ID không hợp lệ. Các test cũ giả định COD không trừ kho được thay bằng kiểm thử transaction thật.
- 18 integration test đạt trên MongoDB replica set tạm: giá backend, biến thể, 8 người tranh món cuối, request trùng/cùng giỏ, rollback khi lỗi dòng sau hoặc lỗi sau lưu đơn, hủy đồng thời, ownership, trạng thái, version admin, sản phẩm/đơn cũ, email trùng, thu hồi session, reset dùng một lần, migration và backup/restore.
- 1 bài browser E2E đạt trên Chrome headless: admin tạo hai biến thể; khách đăng ký/đăng nhập/sửa hồ sơ, chọn size và thấy kho tương ứng, đặt/hủy đơn; mô phỏng mất phản hồi sau commit rồi tải lại trang và truy vấn cùng key không tạo trùng; admin xử lý đơn đến hoàn tất, sửa tồn kho và logout. Có kiểm tra giao diện đơn hàng ở chiều rộng 390px, không có pageerror hoặc tràn ngang trong luồng đó.
- Frontend lint và production build đạt với `VITE_API_URL=/api`. `.env` frontend sẵn có của người dùng được giữ nguyên, không dùng làm đích API trong test.
- Máy local không có Docker. [CI run 51982034458](https://github.com/thanhtuty/TEST_v2/actions/runs/51982034458) trên commit mã nguồn `f09000fa03f80d1b586ab4128bc25202f0bc2c97` đã hoàn tất thành công cả 4 job backend, frontend, browser và docker-smoke. Docker job build/chạy Compose replica set, frontend nginx và image Monolith; readiness hai cấu hình và SPA route đều đạt. Commit tài liệu sau đó chỉ cập nhật bằng chứng bàn giao; xem Actions để biết trạng thái head mới nhất.

PR review: https://github.com/thanhtuty/TEST_v2/pull/1 (draft, chưa merge). Demo local đang được cung cấp qua script `npm run demo`; database là tạm và tách khỏi dữ liệu hiện có.

Test không đọc dữ liệu production và không gửi SMTP thật. Không có tuyên bố pentest, load test dài hạn, HA, HTTPS/domain, production deployment hoặc disaster recovery thật đã đạt.

## Đối chiếu với v1.0

| Hạng mục | Mốc v1.0 | Phiên bản mới | Đã kiểm thử | Chưa kiểm chứng/phụ thuộc |
|---|---|---|---|---|
| Khách hàng | Tài khoản/hồ sơ/sản phẩm/giỏ/đơn cơ bản | Đồng bộ UI với biến thể và kho; kiểm tra lại kết quả request thất lạc | Browser đăng ký, login, hồ sơ, mua/hủy; integration auth/cart/order | Ma trận trình duyệt/thiết bị đầy đủ |
| Quản trị | Login, CRUD sản phẩm, trạng thái đơn | Phiên thu hồi được, editor biến thể, version chống ghi đè kho, ẩn mềm sản phẩm | Browser tạo/sửa/đơn/logout; integration quyền và cạnh tranh | UX với danh mục dữ liệu lớn |
| Kiến trúc | React + Express + MongoDB | Giữ một backend Monolith; service inventory/orders/migration; tùy chọn fullstack image | Build và API/browser local | Hạ tầng production chưa chọn |
| Dữ liệu | stock chung sản phẩm | variants và tổng có thể bán; snapshot đơn, cờ trừ kho, index email/idempotency | Schema/service, migration/restore trên replica set | Phân bổ kho và đối soát đơn v1.0 trên dữ liệu thật |
| API | Route cơ bản | Idempotency-Key, version, lỗi 400/409 rõ, kiểm tra ID/ownership | HTTP với database thật | Load/abuse test dài hạn |
| Bảo mật | JWT và session khách cơ bản, admin JWT riêng | Session admin, authVersion, email unique không phân biệt hoa/thường, giới hạn xác thực, CORS/no-store/body limit | Phân quyền, logout, đổi/reset password, token giả | SMTP thật, MFA, pentest độc lập, limiter chia sẻ nhiều instance |
| Kiểm thử | Có unit/mock test giỏ và sản phẩm/đơn, chưa kiểm chứng transaction kho thật | Unit, replica set integration, browser E2E | 38 bài local đạt; backend/browser CI đạt ở f09000f | Không thay thế load test/pentest production |
| Docker | Chưa có trong mốc v1.0 | Compose replica set có init; root image React+Express; chạy non-root | Build, khởi động, readiness và SPA đạt trên CI f09000f | Chưa chạy container trên hạ tầng production |
| CI/CD | Chưa có trong mốc v1.0 | Actions lint/build/test/integration/browser/Docker | Cả 4 job đạt trên CI f09000f | Không tự CD lên production khi push |
| Triển khai | Không có bằng chứng deploy production trong tài liệu | Health/readiness, secret guard, HTTPS runbook, shutdown và log | Readiness mất DB, build frontend; thêm Docker smoke | Domain/TLS, tài khoản hosting, ngân sách, log Render đúng dịch vụ |
| Vận hành | Chưa có quy trình chuẩn trong mốc v1.0 | Audit, bootstrap admin, dry-run migration, backup nhất quán, restore database trống | Migration rollback, từ chối dữ liệu mới, full restore thu hồi phiên | Lịch backup production, cảnh báo, mã hóa storage, RPO/RTO |

## Điểm cần người vận hành quyết định

1. Đích triển khai, quyền truy cập và ngân sách trước tạo tài nguyên. Chưa phát sinh tài nguyên/chi phí hosting mới.
2. Phân bổ kho theo màu/size từ kiểm đếm thực tế; không có thuật toán suy ra chính xác từ stock tổng.
3. Đối soát các đơn cũ chưa trừ kho; không tự gán đã giữ kho hoặc sửa dữ liệu thật.
4. SMTP và domain thật nếu cần luồng reset email hoạt động; test hiện dùng mail transport mô phỏng.
5. Backup/retention, RPO/RTO và thử khôi phục trên staging phù hợp.

Thanh toán trực tuyến, tích hợp vận chuyển và microservices chưa triển khai theo phạm vi tài liệu. Bộ nhớ limiter là từng instance; cần ingress hoặc store chung nếu mở rộng nhiều instance. Các trang catalog hiện lọc/tìm kiếm tại frontend, cần pagination phía server khi dữ liệu lớn.

## Cách review và tiếp tục

```sh
git log --oneline 76082359f0a7a864609d2f13c93d202c4c6e261a..HEAD
git diff --stat 76082359f0a7a864609d2f13c93d202c4c6e261a HEAD
git diff 76082359f0a7a864609d2f13c93d202c4c6e261a HEAD -- server/src client/src
```

Diff chỉ mô tả thay đổi, không thay kiểm thử nghiệp vụ. Xem README để chạy demo/test, `docs/data-api.md` để review schema/API và `deploy/OPERATIONS.md` cho migration, backup, triển khai và rollback. Không chạy `docker compose down -v` với dữ liệu muốn giữ.
