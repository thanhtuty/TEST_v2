# Thiết kế dữ liệu và hợp đồng API

## Quan hệ và ràng buộc

- `users`: email trim/lowercase khi tạo; unique index có collation `en`, strength 2 để chặn trùng khác hoa/thường. Role chỉ `customer` hoặc `admin`. Password Argon2 không trả ra API. `authVersion` thay đổi khi đổi/reset mật khẩu.
- `auth_sessions`: userId → users, expiresAt có TTL; middleware luôn kiểm tra thời hạn, chủ sở hữu và authVersion, không phụ thuộc thời điểm MongoDB dọn TTL.
- `products`: `variants: [{size, color, stock}]`; tổ hợp màu/size duy nhất trong từng sản phẩm, số nguyên không âm. `stock` là tổng lượng **có thể bán** của các biến thể, `sizes`/`colors` được backend suy ra. Giá là số nguyên VND không âm. `__v` dùng kiểm soát sửa đồng thời.
- `carts`: mỗi user một document nhờ unique userId; items tham chiếu sản phẩm và cặp màu/size, lượng nguyên dương; optimistic concurrency tránh ghi đè giỏ.
- `orders`: snapshot tên/giá/biến thể tại lúc đặt; backend tự tính tổng. userId → users; items.productId → products. Unique `(userId, idempotencyKey)` chỉ áp dụng khi key có kiểu string để tương thích đơn cũ. `inventoryDeducted` ghi việc đơn đã trừ kho.

Đặt COD trừ lượng có thể bán ngay khi tạo đơn pending. Xác nhận/giao/hoàn tất không trừ lần nữa. Hủy hoàn lượng có thể bán đúng một lần. Hàng trả sau khi giao chưa có trong phạm vi này.

Tương thích phát hành trực tiếp: sản phẩm cũ chưa có variants tiếp tục dùng stock chung qua các màu/size hiện có; không tự phân bổ. items.inventoryMode lưu shared hoặc variant để hoàn đúng kho. Giỏ cộng gộp qua mọi size/màu khi dùng kho chung. Chuyển sản phẩm từ kho chung sang biến thể cần confirmAllocation và không còn đơn đang giữ kho chung. Chi tiết tại deploy/PRODUCTION.md; quy tắc cũ coi sản phẩm thiếu variants là không bán được đã được thay bằng cơ chế tương thích này.

## Giao dịch và cạnh tranh

MongoDB phải là replica set hoặc sharded cluster hỗ trợ transaction; startup từ chối standalone. Trong cùng transaction: kiểm tra chủ giỏ → đọc giá hiện tại → trừ kho với điều kiện `stock >= quantity` trên từng biến thể → lưu đơn → làm rỗng giỏ. Lỗi bất kỳ bước nào rollback toàn bộ. Driver retry các lỗi transaction tạm thời. Unique index và phiên bản giỏ bảo vệ cả cùng key và khác key khi đặt từ cùng giỏ.

Client gửi `Idempotency-Key` ngẫu nhiên 16–128 ký tự `[a-zA-Z0-9_-]` trong POST `/api/order`. Lần đầu thành công trả 201; cùng key, cùng giỏ/thông tin người nhận/phương thức trả 200 với đơn đã có. Cùng key nhưng nội dung khác trả 409. Client lưu yêu cầu chưa xác nhận trong sessionStorage; sau mất phản hồi/tải lại trang có thể kiểm tra lại bằng cùng key. Không tự tạo key mới sau lỗi mạng/5xx. Key có phạm vi từng user và giữ theo thời gian lưu đơn.

Kho là tổng có thể bán, không phải tổng đếm vật lý trong kho. Admin điều chỉnh số lượng phải trừ các đơn đã giữ kho khỏi số đếm vật lý. PATCH sản phẩm yêu cầu `version` bằng `__v` vừa đọc; checkout/hủy cũng tăng phiên bản. Sửa dựa trên màn hình cũ trả 409, cần tải lại.

Không xóa biến thể đã tồn tại; đặt tồn kho 0 khi ngừng bán. DELETE sản phẩm là ẩn mềm (`isActive=false`) để đơn cũ còn hoàn kho được.

## Trạng thái đơn

| Từ | Sang | Quyền |
|---|---|---|
| pending | confirmed | admin |
| confirmed | shipping | admin |
| shipping | completed | admin |
| pending | cancelled | chủ đơn hoặc admin |
| confirmed | cancelled | admin |

completed và cancelled kết thúc. Gửi lại trạng thái hiện tại trả cùng đơn; không hoàn kho thêm. Đơn v1.0 thiếu `inventoryDeducted=true` không tự được coi đã giữ kho: chặn xác nhận/giao tiếp cho đến khi đối soát. Hủy đơn cũ không cộng kho vì trước đây chưa trừ. Không có migration tự suy đoán việc thực hiện đơn cũ.

## API chính

| Nhóm | Endpoint | Ghi chú |
|---|---|---|
| Hệ thống | GET `/api/health`, `/api/ready` | Liveness và kết nối database; readiness 503 khi mất kết nối |
| Auth | POST `/api/auth/register`, `/login`, `/logout` | Register không nhận role từ client; logout cần Bearer token |
| Mật khẩu | PATCH `/api/auth/password`; POST `/api/auth/forgot-password`, `/reset-password` | Đổi/reset thu hồi tất cả phiên; reset token 15 phút, dùng một lần |
| Hồ sơ | GET/PATCH `/api/user/profile` | Chỉ fullName/phone được cập nhật |
| Sản phẩm | GET `/api/product`, `/:id` | Chỉ sản phẩm đang bán; có query thì tìm kiếm/lọc/sắp xếp/phân trang ở backend |
| Giỏ | POST/GET `/api/cart`; GET `/:id` | Chỉ chủ giỏ |
| Món trong giỏ | POST `/api/cart/:id/items`; PATCH/DELETE `/:itemId`; DELETE `/api/cart/:id/items` | Quantity PATCH là thay thế; response giỏ có availableStock và unavailableReason |
| Đơn | POST/GET `/api/order`; GET `/:id`; PATCH `/:id/cancel` | Chủ đơn; tạo đơn yêu cầu Idempotency-Key |
| Admin auth | POST `/api/admin/auth/login`, `/logout` | Dùng session thu hồi được; token admin cũ không có sessionId phải đăng nhập lại |
| Admin sản phẩm | GET/POST `/api/admin/product`; GET/PATCH/DELETE `/:id` | variants bắt buộc khi tạo, version bắt buộc khi sửa |
| Admin đơn | GET `/api/admin/order`, `/:id`; PATCH `/:id` | PATCH body `{status}` theo bảng chuyển trạng thái |

Ví dụ tạo sản phẩm:

```json
{"name":"Áo polo","price":250000,"isActive":true,"variants":[{"size":"M","color":"Đen","stock":5}]}
```

Ví dụ sửa: `{ "version": 3, "variants": [{"size":"M","color":"Đen","stock":4}] }`. Sản phẩm đã có variants không nhận stock/sizes/colors thay cho variants. Sản phẩm cũ chưa có variants được sửa kho chung, sizes và colors với cùng kiểm soát version; không tự chuyển cách giữ kho. `400` dữ liệu sai, `401` phiên sai/hết hạn, `403` không có quyền, `404` không có tài nguyên trong phạm vi người dùng, `409` xung đột nghiệp vụ/phiên bản, `429` giới hạn xác thực, `503` thiếu khả năng transaction hoặc chưa cấu hình email (endpoint quên mật khẩu).

`GET /api/product?page=1&limit=12&sort=newest` trả `{product,pagination:{page,limit,total,pages},categories:[{name,count}],catalogTotal}`. Limit mặc định 12, tối đa 48; page vượt cuối được đưa về trang cuối. Sort: newest, price-asc, price-desc, name; luôn có _id để phá hòa. Lọc q (tối đa 100 ký tự, tìm chuỗi literal không diễn giải regex), category, stock=true và ids (tối đa 100 ObjectId, ids trống trả danh sách rỗng). Facet danh mục tính trên tập sản phẩm active/ids trước các bộ lọc khác. Query sai trả 400. Không có query giữ hợp đồng danh sách cũ; ứng dụng mới luôn gửi limit. Trang chủ lấy tối đa 24, catalog 12/trang, danh sách yêu thích truy vấn tối đa 100 ID. Index hỗ trợ active/recent và active/price; tìm chuỗi chưa dùng search index, chưa kiểm chứng tải lớn.

Cấu hình và kiểm tra gửi email thật: xem [EMAIL.md](../deploy/EMAIL.md).

Giới hạn xác thực 60 request/15 phút/IP trong bộ nhớ từng instance, không thay thế chống lạm dụng ở ingress. JWT HS256 1 giờ, secret tối thiểu 32 ký tự, CORS theo CLIENT_URL, JSON tối đa 128 KB, API no-store. Chưa có đánh giá pentest độc lập, MFA hoặc hệ thống chống gian lận.
