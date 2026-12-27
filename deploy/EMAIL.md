# Email đặt lại mật khẩu

Đã có adapter HTTPS cho Resend và adapter SMTP. Hiện chưa có tài khoản/API key của nhà cung cấp nên chưa bật gửi thật. Khi thiếu cấu hình, endpoint quên mật khẩu trả 503 cùng thông báo cho mọi địa chỉ, không tạo reset token hoặc báo giả rằng đã gửi thành công.

## Cấu hình trên backend Render

Trong Render Dashboard, mở Web Service **TEST_v2** → Environment. Thêm các biến sau trực tiếp tại đó, không thêm vào Static Site và không gửi key qua chat:

| Biến | Giá trị cần điền |
|---|---|
| MAIL_PROVIDER | `resend` |
| RESEND_API_KEY | API key gửi email do tài khoản Resend của bạn cấp |
| MAIL_FROM | Tên và địa chỉ gửi thuộc domain đã xác minh, ví dụ `MODENA <support@ten-mien-cua-ban.vn>` |
| CLIENT_URL | `https://test-v2-1-ipzx.onrender.com` (giữ cấu hình hiện tại) |

Bạn cần tự tạo tài khoản dịch vụ, xác minh domain gửi bằng các bản ghi DNS mà nhà cung cấp yêu cầu và tạo key có quyền gửi mail. Kiểm tra chính sách/hạn mức/chi phí của tài khoản trước khi bật. Ví dụ MAIL_FROM ở trên phải thay bằng domain thật của bạn. Không dùng địa chỉ thử nghiệm bị giới hạn người nhận để tuyên bố phục vụ được mọi khách hàng.

Lưu Environment và deploy lại **backend** để cấu hình có hiệu lực. Frontend không cần giữ key. Không đưa key vào Git, file VITE_*, ảnh chụp hoặc log.

Adapter gửi `POST https://api.resend.com/emails`, timeout 10 giây. Nội dung có link về frontend, token hết hạn 15 phút và dùng một lần. Reset thành công thu hồi tất cả phiên đăng nhập. Khi nhà cung cấp từ chối, token của chính yêu cầu đó được xóa và API vẫn giữ phản hồi chung để tránh tiết lộ tài khoản tồn tại; kiểm tra log lỗi tổng quát và dashboard nhà cung cấp khi xác minh gửi thật.

## Kiểm tra sau khi cấu hình

1. Dùng tài khoản kiểm thử do bạn kiểm soát, mở `/quen-mat-khau`, gửi yêu cầu một lần.
2. Xác nhận thư thực sự đến hộp thư (kể cả Spam), domain gửi đúng và link mở frontend chính.
3. Đặt mật khẩu mới; đăng nhập bằng mật khẩu mới. Xác nhận link cũ không thể dùng lại và phiên trước đó đã bị thu hồi.
4. Kiểm tra sự kiện giao thư trong dashboard nhà cung cấp. API 200 chỉ là phản hồi bảo vệ riêng tư, không phải bằng chứng thư đã giao.

Các kiểm thử tự động hiện dùng mailer giả, không gửi email thật và không yêu cầu secret trong CI. Chưa kiểm chứng giao thư, SPF/DKIM/DMARC hoặc khả năng vào Inbox với domain thật.

SMTP tùy chọn: `MAIL_PROVIDER=smtp`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`. Render Free chặn kết nối SMTP ra ngoài qua cổng 25/465/587; với backend hiện tại dùng adapter HTTPS ở trên.

Tài liệu: [Resend Send Email API](https://resend.com/docs/api-reference/emails/send-email), [Render Free service limitations](https://render.com/docs/free).
