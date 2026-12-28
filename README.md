# Energy Lab – Nhóm 31

**Website chính:** [energy-nhom31.pages.dev](https://energy-nhom31.pages.dev/) (Cloudflare Pages, triển khai trực tiếp ngày 28/12/2026).

**Dự phòng:** [GitHub Pages](https://darkta2003-png.github.io/energy-nhom31/).

Website dự báo điện năng hộ gia đình bằng XGBoost ở các tầm 1, 3, 6 và 24 giờ. Suy luận trực tiếp bằng JavaScript từ cây đã huấn luyện; dữ liệu đầu vào UCI hoặc CSV theo giờ. Không cần backend Python khi triển khai web tĩnh.

- `index.html`: giao diện và biểu đồ.
- `engine.js`: tạo đặc trưng và suy luận XGBoost.
- `model-data.js`: các cây, tham số tiền xử lý và chuỗi dữ liệu lịch sử UCI.
- `sample_upload.csv`: dữ liệu mẫu để thử nhập CSV.

Chạy cục bộ: mở `index.html` hoặc phục vụ thư mục bằng `python -m http.server 8000`. Nguồn dữ liệu: [UCI Individual Household Electric Power Consumption](https://doi.org/10.24432/C58K54).

Đây là bản web công khai, không gồm hồ sơ cá nhân và báo cáo riêng của nhóm.
