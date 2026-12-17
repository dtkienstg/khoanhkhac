# Lumina — Nhật ký Khoảnh khắc & AI Caption

Ứng dụng nhật ký ảnh tối giản phong cách kiến trúc đá tự nhiên, đồng bộ thời gian thực qua Firebase Firestore và gợi ý lời bình tiếng Việt bằng Gemini Vision.

## 1. Triển khai lên GitHub Pages (Static + Đồng bộ Firebase)

Dự án đã tích hợp sẵn workflow `.github/workflows/deploy.yml`:

1. Đẩy mã nguồn lên GitHub (bấm nút **GitHub** trong AI Studio).
2. Trên kho GitHub của bạn, vào **Settings → Pages**.
3. Tại mục **Build and deployment → Source**, chọn **GitHub Actions**.
4. Mỗi lần push lên nhánh `main` (hoặc `master`), GitHub sẽ tự động build và xuất bản trang web tại `https://<ten-github>.github.io/<ten-repo>/`.
5. Trong **Firebase Console → Authentication → Settings → Authorized domains**, thêm tên miền `<ten-github>.github.io` để đăng nhập quản trị hoạt động trên GitHub Pages.

## 2. Triển khai Full-Stack (bao gồm Gemini Vision AI)

Nếu bạn muốn sử dụng đầy đủ API gợi ý caption Gemini Vision (`/api/analyze-image`), hãy triển khai trực tiếp trên AI Studio (**Publish**) hoặc kết nối kho GitHub với dịch vụ chạy Node.js (Cloud Run, Render, Railway) với lệnh:

- Build: `npm run build`
- Start: `npm start`
- Biến môi trường cần thiết: `GEMINI_API_KEY`, `ADMIN_USERNAME` (`admin`), `ADMIN_PASSWORD`
