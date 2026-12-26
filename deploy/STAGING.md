# Staging và bước phát hành kế tiếp

## Hiện trạng đã xác minh ngày 27/12/2026

Workspace Render đã được người dùng xác nhận. Dịch vụ hiện có tên TEST_v2, liên kết repository này ở nhánh main, native Node, root directory server/. Dịch vụ đang chạy mốc v1.0, không build frontend. Danh sách biến môi trường trực tiếp của dịch vụ hiện trống; log lần deploy gần nhất ghi chưa có MONGODB_URI. Không coi trạng thái live này là ứng dụng bán hàng đã hoạt động.

Log deploy thất bại đầu tiên ghi ENOENT tại `/opt/render/project/src/package.json`; event sau đó xác nhận root directory đã được sửa và deploy thành công. Chưa có bằng chứng lỗi cũ do MongoDB hoặc mã checkout mới. Không cần tiếp tục sửa lỗi ENOENT đã hết ở deploy sau.

MongoDB trong .env local kết nối được và hỗ trợ transaction, nhưng có dữ liệu đang tồn tại. Rà soát chỉ đọc cho thấy sản phẩm chưa phân bổ variants và còn đơn đang xử lý chưa giữ kho. Không tự nối bản staging vào database này, không migration hoặc thay đổi schema/dữ liệu trước khi thống nhất phạm vi bảo toàn. Có backup local trong thư mục gitignore; không đưa vào Git hoặc artifact CI.

## Cấu hình staging đã chuẩn bị

`render.staging.yaml` định nghĩa dịch vụ **modena-staging** riêng, không nhận quản lý dịch vụ TEST_v2. Dockerfile/context ở gốc repository, dùng nhánh feature/monolith-completion, region ohio theo dịch vụ hiện có. APP_ENV=staging thêm X-Robots-Tag noindex/nofollow. Kiểm tra sức khỏe `/api/ready`; JWT được Render sinh; MONGODB_URI và CLIENT_URL nhập qua secret/config Dashboard, không ghi vào YAML.

Auto-deploy được cấu hình `checksPass`: chỉ triển khai commit đã qua các checks. File đã qua JSON Schema chính thức của Render. Đã cài CLI 2.46.1 riêng ngoài repository và thử `render blueprints validate render.staging.yaml`; bước validation trên nền tảng chưa chạy được vì CLI chưa đăng nhập. Render MCP vẫn truy cập được workspace đã xác nhận. Schema validation không thay thế kiểm tra trên nền tảng hoặc deploy thật.

Blueprint là cấu hình chờ áp dụng; chưa tạo dịch vụ staging, chưa đổi runtime/branch/dữ liệu của TEST_v2. Nếu dùng Dashboard Blueprint, chọn đúng branch và file render.staging.yaml đã push; không mặc định main đã có file. Cần xem planned changes để đảm bảo chỉ tạo modena-staging. Không merge main chỉ để làm staging.

## Điều kiện để triển khai

1. Xác nhận database cũ cần giữ hay chỉ là dữ liệu thử. Dùng database staging riêng, tài khoản giới hạn quyền vào database đó; không dùng bản sao nguyên dữ liệu cá nhân cho demo công khai.
2. Có MongoDB URI staging đã được kiểm tra transaction/TLS và network allowlist phù hợp, secret chỉ đưa vào Render Environment.
3. Kiểm tra quota/billing của workspace trước cấp phát. `plan: free` chỉ dành cho staging: dịch vụ có thể sleep, dùng chung giờ chạy theo workspace và có quota bandwidth/build; không mặc định không thể phát sinh phụ phí.
4. Chốt SMTP hoặc dịch vụ gửi email qua HTTPS. Gói Free hiện chặn các cổng SMTP 25/465/587; chưa kiểm thử gửi mail thật, không coi reset email đã hoạt động khi thiếu transport phù hợp.
5. Apply cấu hình staging, theo dõi deploy ID đến live rồi chạy smoke và nghiệm thu có đăng nhập. Chỉ khi staging đạt mới lên kế hoạch production với backup, maintenance window và rollback.

Nguồn đối chiếu nền tảng: [Blueprint](https://render.com/docs/blueprint-spec), [auto-deploy và CI](https://render.com/docs/deploys#integrating-with-ci), [giới hạn Free](https://render.com/docs/free). Giá/gói/quota phải kiểm tra lại trước cấp phát.

## Kiểm tra sau triển khai

Đã bổ sung diễn tập nâng cấp trên bản sao dữ liệu bằng `npm run rehearse`: backup nguồn chỉ đọc, restore sang replica set localhost, kiểm tra smoke và luồng COD trên dữ liệu tổng hợp. Đã thực thi thành công với snapshot dữ liệu hiện có; danh sách sản phẩm thiếu biến thể và đơn cũ chưa giữ kho được ghi trong báo cáo riêng ngoài Git. Không áp dụng migration vào nguồn và chưa đổi nhánh deploy của hai dịch vụ đang chạy. Cần điền kế hoạch phân bổ/đối soát trước khi phát hành phiên bản có cơ chế kho mới.

```sh
node server/scripts/smoke.js https://<staging-host>
```

Script chỉ đọc: kiểm tra HTTPS, health/readiness có database thật, SPA và asset JS/CSS, từ chối truy cập ẩn danh vào giỏ/đơn/hồ sơ/admin, API không tồn tại phải trả JSON 404. Không đăng ký, tạo đơn hoặc sửa dữ liệu khi smoke.

Kiểm chứng local của phần bổ sung: 21 unit/API test, 18 integration test và 1 browser E2E đạt (40 tổng). Browser chạy trực tiếp app Express có STATIC_DIR như image production và thực hiện 12 smoke check trước luồng mua hàng; header noindex của staging được kiểm tra. Frontend lint/build đạt. Kết quả CI của commit bổ sung xem Actions; không suy từ JSON Schema rằng staging đã live.

Workflow `Staging smoke` chạy thủ công, đọc biến STAGING_URL từ GitHub Environment staging. Tạo environment/variable sau khi biết URL thật; workflow chưa bật lịch tự gọi dịch vụ Free để tránh giữ máy luôn thức. Smoke cũng được nối vào Docker CI cho image fullstack.

Nghiệm thu nghiệp vụ vẫn dùng tài khoản và sản phẩm staging riêng: đăng nhập, biến thể, giỏ, đặt/hủy, xử lý đơn, logout, reset email thật. Smoke chỉ đọc không thay thế luồng nghiệp vụ hoặc kiểm tra phục hồi.
