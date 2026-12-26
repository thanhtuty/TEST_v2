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
- Đã tạo nhánh làm việc từ v1.0.
- Chưa hoàn thành khảo sát, kiểm thử toàn hệ thống, migration, triển khai hay đánh giá bảo mật.
- Việc chạy trên Internet cần lựa chọn môi trường, quyền truy cập và ngân sách; không giả định có tài nguyên trả phí.

## Bàn giao và so sánh
Ghi nhận commit, chức năng hoàn thiện, kết quả kiểm thử, thay đổi schema/API, hướng dẫn chạy/khôi phục và mọi hạn chế. So sánh mã nguồn với v1.0 bằng `git diff --stat 76082359f0a7a864609d2f13c93d202c4c6e261a HEAD`; không coi thống kê file là bằng chứng chức năng hoạt động.
