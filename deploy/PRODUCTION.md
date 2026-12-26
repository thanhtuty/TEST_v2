# Phát hành trực tiếp trên hai dịch vụ hiện có

Người dùng đã yêu cầu deploy nhánh feature/monolith-completion trực tiếp lên website chính, không tạo staging. render.production.yaml mô tả đúng hai dịch vụ TEST_v2 (Node API, free, Ohio) và TEST_v2-1 (Static Site), giữ URL và MongoDB hiện có. Blueprint phải dùng existingResources=adopt, không dùng create_new. Chỉ áp dụng khi plan xác nhận cập nhật hai ID dịch vụ hiện có, không tạo/xóa tài nguyên hoặc tăng compute plan.

## Tương thích dữ liệu

Sản phẩm cũ không có variants tiếp tục dùng stock chung qua các màu/size sẵn có. Không chia hoặc suy đoán số lượng theo biến thể. Checkout trừ stock chung có điều kiện trong cùng transaction với đơn/giỏ; hủy hoàn đúng loại kho đã trừ, được lưu bằng items.inventoryMode. Sản phẩm mới có variants dùng cơ chế biến thể như trước.

Admin sửa thông tin sản phẩm cũ giữ nguyên kho chung mặc định. Chuyển sang biến thể cần chủ động bật xác nhận phân bổ; không được chuyển khi còn đơn đang giữ kho chung để tránh hoàn sai kho. Cần xử lý các đơn đó trước. Migration CLI cũng chặn trường hợp này.

Đơn v1.0 chưa trừ kho giữ nguyên dữ liệu và cần đối soát trước khi admin xác nhận/giao tiếp; không tự trừ hồi tố. Hủy các đơn này không cộng kho. Việc tương thích sản phẩm cũ không xác nhận rằng đơn cũ đã được thực hiện hay giữ kho.

## Thứ tự phát hành

1. Backup nguồn và diễn tập restore; kiểm thử unit/integration/browser và đợi CI đạt.
2. Push Blueprint lên nhánh cần deploy; tạo plan adopt để xem cấu hình hai dịch vụ trước khi apply.
3. Giữ MONGODB_URI đã cấu hình trên API; generate JWT_SECRET trên Render, đặt CLIENT_URL theo frontend, NODE_ENV=production, readiness=/api/ready. Không in hoặc commit secret.
4. API dùng npm ci --omit=dev và npm start; Static Site dùng npm ci && npm run build, VITE_API_URL trỏ đúng /api và giữ SPA rewrite.
5. Theo dõi deploy đến live, kiểm tra API readiness, đủ danh sách sản phẩm, CSS/JS, trang con và quyền truy cập. Xác minh request trình duyệt không lỗi CORS.

Không tự merge main, xóa dữ liệu, tạo staging hay tăng gói hosting. Đổi nhánh deploy là cấu hình Render, không thay main.

Nếu không thể áp dụng Blueprint qua API, có thể đổi branch trực tiếp tại Settings của từng dịch vụ và khai báo các biến trên. Trạng thái thực tế phải được kiểm tra sau deploy; file YAML có mặt trong Git không có nghĩa đã phát hành.
