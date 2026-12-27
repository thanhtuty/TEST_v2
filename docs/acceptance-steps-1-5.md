# Nghiệm thu bước 1–5 — 27/12/2026

Phạm vi: MODENA TEST_v2, phát hành trực tiếp lên hai dịch vụ Render hiện có từ nhánh `feature/monolith-completion`, theo yêu cầu chủ dự án. Không tạo staging hoặc tài nguyên trả phí. Tài liệu mô tả kết quả kiểm tra và phần cần dữ liệu/cấu hình thực tế, không phải chứng nhận an toàn hay khả năng chịu tải không giới hạn.

## 1. Luồng khách hàng và quản trị

Kiểm thử trình duyệt trên database replica set tạm: admin đăng nhập, tạo hai biến thể, sửa kho, ẩn/mở lại sản phẩm, sửa lựa chọn cho sản phẩm cũ; khách đăng ký/đăng nhập/sửa hồ sơ, chọn size/màu, đặt COD, hủy hoàn kho; admin xác nhận → giao → hoàn tất. Giả lập mất phản hồi sau khi đơn đã lưu, tải lại và kiểm tra lại yêu cầu: không tạo đơn hoặc trừ kho hai lần. Kiểm tra yêu thích, lưu sau reload, tìm kiếm và chuyển trang.

Kiểm thử tích hợp gồm chống bán vượt kho khi đồng thời, giao dịch rollback, idempotency, quyền sở hữu giỏ/đơn, session/logout, reset dùng một lần, OCC chỉnh kho, sản phẩm ẩn và tương thích kho chung. Mọi tài khoản/đơn/sản phẩm thử được tạo trong database tạm, không đưa vào Atlas thật.

## 2. Dữ liệu và tồn kho

Thêm `npm run audit:commerce` (từ server): chỉ đọc nguồn, ghi báo cáo riêng trong `server/backups/audit-*`, không sửa nguồn hoặc tạo index trên nguồn. Thêm giao diện sửa stock/sizes/colors cho sản phẩm cũ chưa có variants, có kiểm soát version. Sản phẩm có variants tiếp tục sửa tồn từng biến thể.

Audit dữ liệu hiện tại: 11 sản phẩm đều chưa có ảnh lưu trong trường images; 1 sản phẩm thử tên **Postman test product** thiếu size/màu. 12 đơn đang mở từ dữ liệu cũ chưa có dấu vết giữ kho, cần đối soát. Chưa gán ảnh đại diện thành ảnh hàng thật, chia kho, bịa lựa chọn hoặc tự chuyển trạng thái đơn.

Để hoàn tất dữ liệu: vào quản trị bổ sung URL ảnh thật và size/màu thực bán; kiểm đếm lượng có thể bán; nếu muốn kho từng size/màu thì nhập phân bổ thực tế theo [PRODUCTION.md](../deploy/PRODUCTION.md). Đối soát 12 đơn với sổ giao hàng/tồn thực. Không tự gán inventoryDeducted=true hoặc hồi tố trừ kho. Công cụ hiện có chặn chuyển tiếp các đơn chưa đối soát; quy trình tiếp tục thực hiện các đơn này cần quyết định nghiệp vụ và điều chỉnh có kiểm soát sau khi có kết quả đối soát.

## 3. Tài khoản và email

Đổi mật khẩu thu hồi phiên; reset token hết hạn 15 phút, dùng một lần; đã kiểm thử với mailer giả, không gửi mail thật. Có adapter HTTPS Resend và SMTP với timeout. Chưa cấu hình thì API quên mật khẩu trả 503 rõ ràng và không tạo token. Không đưa key vào frontend/Git/log.

Chủ dự án chưa có dịch vụ mail: phần tích hợp hoàn tất, gửi thực tế còn chờ tài khoản dịch vụ, domain gửi đã xác minh, RESEND_API_KEY và MAIL_FROM trên backend. Hướng dẫn từng biến và kiểm tra hộp thư tại [EMAIL.md](../deploy/EMAIL.md). Chưa xác minh giao thư thật hoặc cấu hình DNS của domain.

## 4. Giao diện

Giữ bố cục MODENA, tăng độ tương phản màu nhấn/nút/chữ phụ/placeholder; ảnh decode bất đồng bộ; modal bỏ qua control bị disabled khi giữ focus. Kiểm tra không tràn ngang ở 360/768/1440px cho catalog, chi tiết, giỏ, tài khoản, đơn; checkout 390px; admin login 390px.

Axe tự động theo WCAG 2 A/AA và 2.1 AA trên đăng nhập, catalog, chi tiết, trang chủ và admin login: không có violation trong phạm vi quét. Kiểm tra này không thay thế đánh giá thủ công bàn phím, trình đọc màn hình hoặc toàn bộ trạng thái của ứng dụng.

## 5. Hiệu năng và độ tin cậy

Catalog chuyển tìm kiếm/lọc/sắp xếp/phân trang sang backend: 12 sản phẩm/trang, API chặn limit quá 48. Trang chủ tải tối đa 24; nút phân trang hiển thị số lượng giới hạn. Có index active/recent và active/price, thứ tự ổn định, hủy request cũ khi đổi bộ lọc. Endpoint không query giữ tương thích cũ và vẫn trả danh sách không phân trang. Yêu thích hiện truy vấn tối đa 100 ID. Chưa dùng search index hay tối ưu danh sách admin cho quy mô lớn.

Kiểm tra tải nhẹ trên MongoDB tạm: 300 sản phẩm, 40 lượt đọc theo nhóm 8 đồng thời, response đúng và giới hạn 12. Kết quả lần chạy đầu p95 36ms trên máy phát triển; không suy ra mức chịu tải hoặc SLA production từ số này. Chưa chạy stress test trên Render Free.

Unit 24/24; integration 28/28; browser 1/1 với nhiều luồng ở trên; frontend lint/build đạt. CI còn chạy Docker Compose smoke trước khi Render tự deploy sau checks đạt.

Diễn tập nguồn thật lúc 11:59 UTC: backup/restore đủ 16 users, 11 products, 2 carts, 14 orders, 0 sessions; 12 smoke checks đạt; đặt/replay/hủy/logout trên bản sao đạt. Nguồn không ghi bản ghi, bản sao tạm đã hủy. Backup và báo cáo riêng trong `server/backups/rehearsal-2026-12-27T11-59-26-837Z`, không commit. Chưa có backup tự động ngoài máy, cảnh báo vận hành hoặc diễn tập khôi phục trên hạ tầng production; xem [OPERATIONS.md](../deploy/OPERATIONS.md).

## Kiểm tra bản phát hành

Chỉ coi đã phát hành khi cả hai deploy của commit mới ở trạng thái **live**, readiness connected, catalog đọc được dữ liệu với CORS đúng và browser tải được JS/CSS/trang con. Tình trạng phát hành thực tế được báo sau khi Render hoàn thành; báo cáo kiểm thử cục bộ này không tự xác nhận deployment.
