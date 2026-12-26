# Kế hoạch hoàn thiện MODENA Monolith

## Mốc tham chiếu
Phiên bản v1.0: commit `76082359f0a7a864609d2f13c93d202c4c6e261a`. Nhánh làm việc phát triển từ commit này; chưa coi các chức năng hiện có là đã kiểm thử hoàn chỉnh.

## Phạm vi
Website bán quần áo: tài khoản và phân quyền; danh mục sản phẩm, biến thể màu/size, tồn kho; giỏ hàng; đơn hàng COD; trang quản trị sản phẩm và đơn hàng. Thanh toán trực tuyến và vận chuyển tự động chưa thuộc phạm vi khởi đầu.

## Kiến trúc
React/Vite gọi HTTP API của một ứng dụng Express; Express sử dụng MongoDB. Các module nghiệp vụ nằm trong một ứng dụng backend. Tách trách nhiệm route, validation, controller, service, model theo nhu cầu; tránh đổi cấu trúc hàng loạt trước khi có kiểm thử.

## Các quyết định cần hoàn thiện
- Thiết kế biến thể và tồn kho theo từng cặp màu/size; lập phương án chuyển dữ liệu hiện có.
- Đặt hàng và thay đổi tồn kho cần xử lý cạnh tranh, gửi lặp, lỗi giữa chừng và chính sách hoàn kho khi hủy; đánh giá transaction MongoDB và yêu cầu triển khai replica set.
- Xác thực, phân quyền, vòng đời phiên và bảo vệ API; rà soát secret và cấu hình production.
- Tiêu chí sức khỏe dịch vụ phải phản ánh database; cấu hình production thiếu database không được báo sẵn sàng.

## Thứ tự triển khai
1. Khảo sát và chạy baseline; kiểm tra API, UI, các bài test.
2. Thiết kế hợp đồng API, dữ liệu, trạng thái đơn và phương án migration.
3. Hoàn thiện xác thực, sản phẩm/biến thể, giỏ hàng, đơn hàng và quản trị.
4. Hoàn thiện kết nối giao diện; kiểm thử đơn vị, tích hợp, luồng chính và phân quyền.
5. Đóng gói Docker, CI, cấu hình production, theo dõi và sao lưu.
6. Kiểm thử triển khai và lập bảng so sánh với v1.0.

## Trạng thái
- Đã hoàn thiện tồn kho biến thể, transaction đặt/hủy COD, idempotency, session admin và đồng bộ UI; migration/backup có kiểm thử trên replica set tạm.
- Kết quả và phạm vi chưa kiểm chứng được cập nhật tại [bàn giao](handover.md), [thiết kế dữ liệu/API](data-api.md) và [vận hành](../deploy/OPERATIONS.md).
- Production, dữ liệu thật và SMTP còn phụ thuộc môi trường/quyền/ngân sách; không tự cấp phát tài nguyên trả phí hoặc coi test local là production-ready.

## Bàn giao và so sánh
Ghi nhận commit, chức năng hoàn thiện, kết quả kiểm thử, thay đổi schema/API, hướng dẫn chạy/khôi phục và mọi hạn chế. So sánh mã nguồn với v1.0 bằng `git diff --stat 76082359f0a7a864609d2f13c93d202c4c6e261a HEAD`; không coi thống kê file là bằng chứng chức năng hoạt động.
