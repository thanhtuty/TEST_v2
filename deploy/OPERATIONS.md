# Vận hành, migration và khôi phục

## Chuẩn bị production

Image root `Dockerfile` chứa cả frontend đã build và backend trong một tiến trình Express. `/api/*` xử lý API, các URL giao diện trả SPA. Có thể giữ cấu hình tách nginx/frontend và backend như Compose local; cả hai vẫn dùng một backend Monolith.

```sh
docker build -t modena:<commit> .
docker run --env-file /secure/modena.env -p 127.0.0.1:5000:5000 modena:<commit>
```

Mẫu biến môi trường tại `server/.env.example`; production cần `NODE_ENV=production`, MongoDB URI có TLS/xác thực và replica set, JWT_SECRET ngẫu nhiên riêng, CLIENT_URL là HTTPS domain thật. Root image đã có STATIC_DIR. `TRUST_PROXY_HOPS` phải khớp chính xác proxy tin cậy; không bật tùy ý. LOG_REQUESTS bật mặc định khi production, log JSON chỉ gồm requestId/method/path/status/duration, không có body/token/query. Thu gom stdout/stderr ở nền tảng, đặt cảnh báo readiness lỗi, HTTP 5xx và thời gian xử lý tăng.

Đặt image sau ingress có HTTPS; chỉ ingress được công khai, MongoDB không mở Internet. Cấu hình domain, chứng chỉ và gia hạn ở nền tảng hoặc reverse proxy hiện có. Bật HSTS ở ingress sau khi xác minh HTTPS. Giữ phiên bản image trước để rollback. Không dùng MongoDB không xác thực của Compose demo cho production.

Trước nhận traffic: sao lưu database, audit dữ liệu cũ, thử restore vào database riêng, migration có maintenance window nếu cần, kiểm tra index, chạy thử tài khoản/giỏ/đặt/hủy/admin trên bản sao cô lập, kiểm tra HTTPS/domain/email, kiểm thử health/readiness và giám sát. Phát hành hiện tại đi thẳng production theo yêu cầu chủ dự án, không tạo staging. Không tự chạy migration hay restore trong startup.

Hạ tầng hiện có: Render Web Service và Static Site cùng MongoDB Atlas replica set, chi tiết ở [PRODUCTION.md](PRODUCTION.md). Còn cần cấu hình dịch vụ gửi mail theo [EMAIL.md](EMAIL.md), lưu trữ backup ngoài máy được mã hóa và log/alert. Chưa cấp phát tài nguyên trả phí, chưa cấu hình lịch backup production hoặc cảnh báo ngoài nền tảng.

## Bootstrap admin và audit người dùng

Từ `server`, đặt MONGODB_URI đúng môi trường. Chạy `node scripts/audit-users.js` trước khi tạo unique email index trên dữ liệu cũ. Report chỉ đưa ID có email sai/role sai/trùng email, không ghi email/mật khẩu. Xử lý trùng và khoảng trắng thủ công sau khi backup; không tự merge tài khoản/đơn/giỏ. Startup sẽ thất bại nếu unique index không tạo được.

Database mới: đặt `ADMIN_EMAIL`, `ADMIN_PASSWORD` (12–128 ký tự) qua secret manager hoặc biến môi trường tạm, chạy `npm run create-admin`, rồi xóa ADMIN_PASSWORD khỏi môi trường. Script từ chối khi đã có admin hoặc email trùng; không có endpoint tự nâng quyền. Token admin bản cũ phải đăng nhập lại sau nâng cấp.

## Migration tồn kho v1.0

Trước migration thật, có thể chạy `npm run rehearse` từ server với MONGODB_URI nguồn trong .env. Lệnh yêu cầu bản build client đã có. Nó backup nguồn ở chế độ chỉ đọc, khôi phục vào MongoDB replica set mới chỉ nghe trên loopback, kiểm tra số bản ghi, chạy smoke và tạo sản phẩm/tài khoản/đơn tổng hợp trên bản sao để kiểm thử đặt lại/hủy/hoàn kho/logout. Bản sao tạm bị hủy khi kết thúc; nguồn không được migration hoặc ghi thử. Backup, report và allocation-plan nằm trong server/backups/rehearsal-* đã gitignore; giữ riêng, không upload vào CI hoặc repository.

Allocation-plan để variants trống có chủ ý: người vận hành phải bổ sung lượng thực tế theo màu/size. Report chỉ xác nhận diễn tập bản sao và chỉ ra việc cần đối soát; không phải chứng nhận production-ready. Lệnh sử dụng dev dependency mongodb-memory-server nên chạy ở máy kiểm thử, không chạy trong image production.

1. Dừng writer và chặn checkout/admin trong maintenance window; dùng backup database đầy đủ trước.
2. Từ `server`, chạy `node scripts/migrate-inventory.js` và lưu JSON UTF-8 thành `allocation-plan.json` ngoài Git. Report liệt kê sản phẩm chưa có variants và tồn tổng cũ.
3. Kiểm đếm/đối soát thực tế và điền variants cho từng ID, giữ version. Tổng lượng phân bổ phải bằng legacyStock; không tự chia đều. Sản phẩm có tồn cũ không hợp lệ cần xử lý riêng có phê duyệt dữ liệu.
4. `node scripts/migrate-inventory.js --plan allocation-plan.json` chỉ kiểm tra, không ghi database.
5. Đặt `MAINTENANCE_MODE=true`, chạy `node scripts/migrate-inventory.js --plan allocation-plan.json --apply --backup /secure/inventory-before.json`.
6. Script tạo backup bằng cơ chế không ghi đè file, kiểm tra snapshot/version rồi cập nhật toàn bộ plan trong transaction. Nếu sản phẩm đổi sau lúc kiểm tra, hủy transaction. Lưu backup ở nơi chỉ người vận hành được đọc.
7. Kiểm tra tồn theo biến thể, tổng có thể bán và đơn cũ; bật traffic sau khi xác minh. Sản phẩm cũ chưa phân bổ tiếp tục dùng kho chung nếu stock và lựa chọn hợp lệ; không tự giả định đã chia kho theo biến thể.

Rollback khi writer vẫn dừng: `node scripts/migrate-inventory.js --restore /secure/inventory-before.json` để xem trước, thêm `--apply` để phục hồi. Chỉ phục hồi khi inventory và version vẫn đúng sau migration; nếu đã có checkout/chỉnh sửa mới, script từ chối ghi đè. Phải đối soát hoặc dùng phục hồi sang database riêng trong trường hợp đó.

Đơn v1.0 chưa giữ kho: đối soát từng đơn, tồn thực và tiến độ giao trước khi quyết định tiếp tục/hủy. Code chặn chuyển tiếp đơn thiếu inventoryDeducted thay vì tự cộng/trừ kho không có căn cứ. Không tự gán cờ này trên production.

## Backup đầy đủ và diễn tập khôi phục

Chạy từ `server` với MONGODB_URI của nguồn: `node scripts/database-backup.js backup /secure/modena-backup.json`. Snapshot transaction giữ nhất quán users/products/carts/orders/auth_sessions. File dùng Extended JSON, bao gồm hash mật khẩu và dữ liệu riêng tư; quyền file 0600 trên POSIX, cần ACL thích hợp trên Windows và mã hóa ổ/lưu trữ. Không commit file. Lập lịch bằng công cụ hạ tầng được chọn, kiểm tra tuổi backup và diễn tập định kỳ; chưa có scheduler production được cấp phát.

Khôi phục: chọn **database đích riêng, trống**; đặt MONGODB_URI của đích và RESTORE_CONFIRM bằng đúng tên database đó, chạy `node scripts/database-backup.js restore /secure/modena-backup.json`. Script tạo index và restore trong transaction, từ chối nếu collection nghiệp vụ đích đã có dữ liệu. Không xóa dữ liệu cũ. Tất cả session và link reset cũ bị vô hiệu hóa để không hồi sinh phiên đã logout. Kiểm thử luồng nghiệp vụ trước khi chuyển ứng dụng sang URI mới.

Công cụ logical backup này đọc dữ liệu vào bộ nhớ, phù hợp dự án nhỏ. Với dữ liệu lớn, dùng backup/PITR của nền tảng hoặc MongoDB Database Tools với quy trình nhất quán phù hợp. Chưa diễn tập disaster recovery trên hạ tầng thật hoặc xác định RPO/RTO; không coi test database tạm là bằng chứng cho production.

Rollback mã: triển khai lại image commit trước, chỉ chuyển traffic sau health/readiness và smoke test. Nếu rollback về code v1.0, dừng bán và đối soát schema/tồn kho trước vì code cũ không hiểu biến thể/đơn đã giữ kho. Không chỉ đổi image rồi tiếp tục bán bằng stock tổng cũ.
