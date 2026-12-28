# Energy Lab – Nhóm 31

**Website chính:** [energy-nhom31.pages.dev](https://energy-nhom31.pages.dev/) (Cloudflare Pages, triển khai trực tiếp ngày 28/12/2026).

**Dự phòng:** [GitHub Pages](https://darkta2003-png.github.io/energy-nhom31/).

Website dự báo điện năng hộ gia đình bằng XGBoost ở các tầm 1, 3, 6 và 24 giờ. Suy luận trực tiếp bằng JavaScript từ cây đã huấn luyện; dữ liệu đầu vào UCI hoặc CSV theo giờ. Không cần backend Python khi triển khai web tĩnh.

- `index.html`: cấu trúc giao diện HTML5.
- `energy-theme-v3.css`: CSS3, bố cục, giao diện responsive, màu sắc và biểu đồ.
- `energy-dashboard.js`: JavaScript điều hướng, biểu đồ, phân tích và tương tác dự báo.
- `engine.js`: tạo đặc trưng và suy luận XGBoost.
- `model-data.js`: các cây, tham số tiền xử lý và chuỗi dữ liệu lịch sử UCI.
- `sample_upload.csv`: dữ liệu mẫu để thử nhập CSV.

Chạy cục bộ: mở `index.html` hoặc phục vụ thư mục bằng `python -m http.server 8000`. Nguồn dữ liệu: [UCI Individual Household Electric Power Consumption](https://doi.org/10.24432/C58K54).

Đây là bản web công khai, không gồm hồ sơ cá nhân và báo cáo riêng của nhóm.

## Tài khoản hộ gia đình (28/12/2026)

- `household.js`: đăng ký, đăng nhập, nhập CSV/điện năng theo giờ, thống kê, ước tính và lịch sử dự báo.
- `backend/worker.mjs`: API Cloudflare Workers, D1 binding `DB`. API đã triển khai tại https://energy-nhom31-api.darkta2003.workers.dev/health.
- `backend/test_worker.mjs`: kiểm thử SQLite cục bộ bằng Node.js 24 (`node backend/test_worker.mjs`).
- Frontend chỉ cho các origin Cloudflare Pages và GitHub Pages đã cấu hình; cần thêm origin khi triển khai nơi khác. Không có khóa API hay dữ liệu tài khoản trong repo.
- Đã kiểm thử đăng ký, nhập 168 bản ghi UCI, chạy 4 tầm và đăng nhập lại trên Cloudflare. Đây là bản học tập; chưa tích hợp công tơ, khôi phục mật khẩu hoặc kiểm định mô hình trên hộ mới. Đơn giá do người dùng tự cài, không phải hóa đơn EVN.

## So sánh mô hình

Biểu đồ ngang tương tác cho 8 ứng viên, 4 tầm và 3 chỉ số MAE, RMSE, MAPE. Biểu đồ phụ so sánh MAE mô hình chọn với baseline và hiệu quả bổ sung đặc trưng. Bảng kết quả được giữ trong mục mở rộng; số liệu thực nghiệm không thay đổi.
