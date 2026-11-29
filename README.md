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

Trong SQL Editor của dự án Supabase, chạy nội dung `supabase/migrations/20261129000000_create_appointments.sql`. Bảng `appointments` lưu yêu cầu đặt lịch và bật Row Level Security; khách chưa đăng nhập chỉ có quyền thêm yêu cầu, không được đọc hồ sơ đặt lịch. Bổ sung CAPTCHA/rate limiting và luồng quản trị nếu mở dịch vụ cho lưu lượng thật.

## Triển khai Vercel

Import repository trên Vercel, giữ thiết lập mặc định cho Vite (`npm run build`, thư mục `dist`) và thêm hai biến môi trường `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` cho Production/Preview. Vercel sẽ tự build lại sau mỗi lần đẩy commit lên GitHub.
