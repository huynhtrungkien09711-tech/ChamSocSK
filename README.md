# Nhà An — Chăm sóc sức khỏe tại nhà

Ứng dụng React + Vite cho dịch vụ chăm sóc tại nhà, kết nối PostgreSQL qua Supabase và sẵn sàng triển khai lên Vercel.

## Chạy trên máy

```sh
npm install
cp .env.example .env.local
npm run dev
```

Điền `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY` trong `.env.local`. Đây là publishable/anon key dùng ở trình duyệt; tuyệt đối không dùng `service_role` key ở frontend.

## Cấu hình Supabase

Trong SQL Editor của dự án Supabase, chạy lần lượt các tệp trong `supabase/migrations/`. Migration đầu tạo lịch hẹn; migration thứ hai thêm hồ sơ và vai trò, giới hạn lịch theo khách hàng/nhân viên/quản lý. Khách đăng ký luôn được tạo với vai trò `customer`. Sau đó, thay `you@example.com` trong lệnh SQL cuối migration thứ hai bằng email tài khoản quản trị đã đăng ký và chạy riêng câu lệnh đó để khởi tạo manager đầu tiên.

Để bật mời/xóa nhân viên từ màn hình manager, triển khai Edge Function `manage-team` bằng Supabase CLI: `supabase functions deploy manage-team`. Function dùng `SUPABASE_SERVICE_ROLE_KEY` phía máy chủ để gọi Supabase Auth Admin API; khóa này không được đưa vào trình duyệt/Vercel env.

Trong Supabase Auth > URL Configuration, đặt Site URL là URL Vercel sau deploy và cấu hình Redirect URLs cho domain Production/Preview cần dùng. Đặt lịch vẫn cho phép khách chưa đăng nhập; tài khoản khách đã đăng nhập sẽ thấy lịch riêng. Staff chỉ có thể xác nhận trạng thái lịch. Manager có thể mời nhân viên qua email, đổi vai trò và xóa tài khoản.

## Triển khai Vercel

Import repository trên Vercel, giữ thiết lập mặc định cho Vite (`npm run build`, thư mục `dist`) và thêm hai biến môi trường `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` cho Production/Preview. Vercel sẽ tự build lại sau mỗi lần đẩy commit lên GitHub.
