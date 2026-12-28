# Tài liệu xác thực và hồ sơ người dùng

## Phạm vi

Đợt này bổ sung đăng ký, đăng nhập, đăng xuất, đổi mật khẩu, phiên đăng nhập và phân quyền cơ bản. Hồ sơ hỗ trợ xem và sửa tên hiển thị, phần giới thiệu, website và trạng thái nhận commission; có tải ảnh đại diện, thống kê hoạt động và danh sách yêu cầu commission khi dữ liệu tồn tại. Sở thích chơi game chưa có giao diện hay logic sử dụng. Cơ sở dữ liệu hiện chưa có dữ liệu thanh toán, nên không hiển thị lịch sử giao dịch tiền.

## Biến và dữ liệu chính

| Tên | Ý nghĩa |
| --- | --- |
| `email` | Email sau khi bỏ khoảng trắng hai đầu và chuyển thành chữ thường; dùng để tìm tài khoản nhất quán. |
| `password` | Mật khẩu người dùng nhập. Chỉ dùng trong yêu cầu hiện tại; không lưu trực tiếp vào cơ sở dữ liệu. |
| `passwordHash` | Chuỗi `scrypt$salt$derivedKey`, gồm salt ngẫu nhiên và khóa dẫn xuất từ mật khẩu. |
| `userId` | UUID của tài khoản, làm khóa chủ sở hữu cho hồ sơ và phiên. |
| `token` | Giá trị phiên ngẫu nhiên 32 byte được mã hóa base64url và gửi trong cookie. |
| `tokenHash` | SHA-256 của `token`; lưu trong bảng `sessions` thay cho giá trị cookie gốc. |
| `expiresAt` | Thời điểm hết hạn phiên; hiện đặt sau 14 ngày. |
| `role` | Quyền tài khoản (`MEMBER` hoặc `ADMIN`); được đọc từ cơ sở dữ liệu để kiểm tra quyền phía máy chủ. |
| `displayName`, `bio`, `socialLinks` | Thông tin hồ sơ. Website chỉ nhận URL HTTP hoặc HTTPS. |
| `avatarUrl` | Đường dẫn ảnh đã lưu. Tên tệp được tạo ngẫu nhiên, không lấy từ tên do người dùng tải lên. |
| `post_count`, `comments_count`, `likes_received` | Các bộ đếm truy vấn từ bài viết, bình luận và lượt thích; chỉ hiện khối thống kê khi có dữ liệu. |

## Thuật toán và luồng xử lý

### Đăng ký

1. Cắt khoảng trắng ở tên/email, chuẩn hóa email thành chữ thường.
2. Kiểm tra tên (2–60 ký tự), email (tối đa 254 ký tự, đúng định dạng cơ bản) và mật khẩu (10–128 ký tự).
3. Tạo salt ngẫu nhiên 16 byte; dùng `scrypt` dẫn xuất khóa 64 byte. Chỉ lưu thuật toán, salt và khóa dẫn xuất.
4. Trong một transaction PostgreSQL, tạo `users` và `profiles`. Nếu trùng email, transaction rollback và trả lỗi chung.
5. Tạo phiên đăng nhập và chuyển người dùng tới `/profile`.

### Đăng nhập và xác thực phiên

1. Chuẩn hóa email rồi truy vấn tài khoản.
2. Tính lại khóa `scrypt` với salt đã lưu và so sánh bằng `timingSafeEqual`. Tài khoản không tồn tại vẫn chạy phép kiểm tra với hash giả để giảm khác biệt thời gian phản hồi.
3. Chỉ chấp nhận tài khoản đang `ACTIVE` và chưa bị xóa mềm.
4. Sinh token ngẫu nhiên, lưu SHA-256 của token cùng hạn dùng trong `sessions`; cookie có `HttpOnly`, `SameSite=Lax`, `Secure` ở production và `Path=/`.
5. Mỗi lần đọc phiên, hash token trong cookie và kiểm tra bản ghi phiên, hạn dùng, trạng thái tài khoản và vai trò. Phiên hết hạn bị dọn khi tạo phiên mới.

### Đổi mật khẩu và đăng xuất

Đổi mật khẩu yêu cầu phiên hợp lệ, mật khẩu hiện tại đúng, mật khẩu mới dài 10–128 ký tự và hai trường mật khẩu mới khớp. Sau khi lưu hash mới, các phiên cũ bị thu hồi rồi tạo phiên mới cho thiết bị đang dùng. Đăng xuất xóa bản ghi phiên hiện tại và xóa cookie.

### Tải ảnh đại diện

1. Yêu cầu phải có phiên đăng nhập; kích thước được giới hạn ở 2 MiB.
2. Kiểm tra MIME khai báo cùng chữ ký byte cho PNG, JPEG hoặc WebP (với WebP kiểm tra thêm marker `WEBP`).
3. Tạo tên tệp UUID, ghi tệp độc quyền vào `public/uploads/avatars` và chỉ lưu đường dẫn công khai vào hồ sơ.

### Hồ sơ và thống kê

Các thao tác hồ sơ lấy `userId` từ phiên máy chủ, không nhận ID chủ sở hữu từ form. Tên hiển thị dài 2–60 ký tự; giới thiệu tối đa 500 ký tự; website tối đa 200 ký tự và chỉ dùng HTTP/HTTPS. Truy vấn lịch sử commission lọc theo `client_id` hoặc `artist_id` của phiên, sắp xếp mới nhất trước và giới hạn 8 dòng.

## Những gì đã làm

- Thêm các luồng `/register`, `/login`, `/account/security`, `/profile` và endpoint tải ảnh `/api/profile/avatar`.
- Thêm session store dựa trên PostgreSQL, cookie bảo mật, kiểm tra quyền người dùng/quản trị viên và thu hồi phiên khi đổi mật khẩu.
- Thêm cập nhật hồ sơ, tải ảnh có giới hạn, thống kê hoạt động và lịch sử commission có dữ liệu.
- Thay trang Next.js mặc định bằng trang giới thiệu tiếng Việt và cập nhật metadata/ngôn ngữ tài liệu.
- Đồng bộ Prisma contract artifacts và tạo migration chuẩn tại `migrations/app/20261222T0352_user_auth_profile`; migration gồm bảng session, index email không phân biệt hoa thường và cột game preferences đã có trong working tree. Tính năng sở thích chơi game vẫn chưa được triển khai.

## Giới hạn cần biết

- Ảnh hiện được ghi vào ổ đĩa cục bộ trong `public`. Cần chuyển sang object storage bền vững trước khi chạy trên nền tảng có filesystem tạm thời hoặc nhiều instance.
- Chưa có bảng thanh toán nên chưa thể hiển thị giao dịch tài chính.
- Hệ thống hiện hỗ trợ email/mật khẩu; chưa có xác minh email, khôi phục mật khẩu, MFA hay đăng nhập mạng xã hội.
- Migration `migrations/app/20261222T0352_user_auth_profile` chưa được áp dụng. Chạy `npx prisma db migrate` với `DATABASE_URL` phù hợp trước khi dùng các luồng mới. Không có `DATABASE_URL` trong phiên làm việc này nên mình chỉ lập migration, chưa thay đổi cơ sở dữ liệu.

## Kiểm tra đã chạy

- `npm run lint` — đạt.
- `npm test` — đạt, 3 kiểm thử về chuẩn hóa email và hash mật khẩu.
- `npx tsc --noEmit` — đạt.
- `npm run build -- --webpack` — đạt. Các trang đọc cookie/phiên được đánh dấu `instant = false` theo hướng dẫn Cache Components của Next.js.
