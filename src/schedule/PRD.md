# PRD — Ứng dụng Quản lý Lịch Làm Việc 2027 (Spa ONDA & ROHA)

## 1. Mục tiêu sản phẩm
Xây dựng một ứng dụng web **React-only (chạy trực tiếp trên trình duyệt, không cần Backend)** với giao diện hiện đại giống cổng Admin CRM trong `LoveProject` (`/schedule`), giúp nhân viên quản lý chính xác lịch làm việc cả năm **2027** luân phiên giữa **2 Spa ONDA và ROHA**, theo dõi ghi chú ca đặc biệt, tính tổng giờ làm hàng tháng và hạch toán công nợ giờ làm với đồng nghiệp theo đơn giá **40.000đ/giờ**.

---

## 2. Yêu cầu nghiệp vụ chi tiết

### 2.1. Lịch làm việc cố định năm 2027 & Luân phiên 2 Spa
- **Phạm vi thời gian:** Trọn vẹn 12 tháng của năm **2027** (`01/01/2027` – `31/12/2027`).
- **Khung giờ & Màu ca cố định (khớp bảng Excel 2027):**
  - **Ca Vàng (`6 giờ/ca`, `17:30 – 23:30`):** Tối **Thứ 4, Thứ 6, Thứ 7** và tối **Thứ 3** của các tuần làm.
  - **Ca Đỏ (`10 giờ/ca`, `07:00 – 17:00`):** Ngày **Chủ nhật**.
  - **Thứ 3 xen kẽ 2 tuần nghỉ – 2 tuần làm:** Tháng 1 bắt đầu nghỉ `05/01`, `12/01` rồi làm `19/01`, `26/01`, lặp lại chu kỳ 2 nghỉ – 2 làm suốt cả năm.
  - **Ngoại lệ mặc định Tháng 1 (theo Excel):** `02/01` (T7) và `23/01` (T7) là **Ca Đỏ 10h (`07:00–17:00`)**; `03/01` (CN) và `24/01` (CN) là **Ca Vàng 6h (`17:30–23:30`)**.
  - **Thứ 2, Thứ 5:** Mặc định nghỉ.
- **Luân phiên Spa theo tuần (`ONDA` ↔ `ROHA`):**
  - Tuần đầu năm (`01–03/01/2027`) bắt đầu ở **`ONDA`**, tuần kế tiếp (`04–10/01`) là **`ROHA`**, luân phiên liên tục suốt 12 tháng (các tuần giao giữa hai tháng giữ nguyên cùng 1 Spa theo đúng bảng Excel).
  - Hiển thị màu sắc & badge nhận diện rõ ràng (`ONDA` / `ROHA`, Ca Vàng `6h`, Ca Đỏ `10h`) trên từng tuần và từng ô ngày để tránh đi nhầm cơ sở.
  - Vẫn cung cấp **Cài đặt Mốc đầu năm 2027 (Anchor Settings)** nếu cần điều chỉnh.

### 2.2. Chỉnh sửa ngày làm & Ghi chú linh hoạt
- Bấm vào bất kỳ ngày nào trong lịch để mở **Slide-over Drawer** chỉnh sửa:
  - Đổi trạng thái ngày: *Ca cố định*, *Nghỉ*, *Tăng ca / Nhân lương*, *Đổi ca*, *Làm giúp đồng nghiệp*, *Nhờ đồng nghiệp làm giúp*.
  - Tùy chỉnh **giờ bắt đầu – kết thúc**, **số giờ làm**, và **hệ số nhân lương** (`x1`, `x1.5`, `x2`, `x3`... khi làm lễ/tết).
  - Đổi Spa cho riêng ngày đó nếu có đổi ca chéo cơ sở.
  - Nhập **Ghi chú** chi tiết (VD: *"Nhân lương x2 lễ"*, *"Làm giúp chị Lan ca tối"*, *"Đổi ca với bé Vy"*).
  - Có nút **Khôi phục về lịch gốc** cho từng ngày.

### 2.3. Quản lý nợ giờ & Quy đổi tiền với đồng nghiệp (`40.000đ/giờ`)
- Đơn giá mặc định: **`40.000 VNĐ / giờ`** (cho phép tùy chỉnh nếu cần).
- Hai chiều ghi nhận:
  - **Đồng nghiệp nợ mình (`+`):** Mình làm giúp đồng nghiệp $X$ giờ $\rightarrow$ đồng nghiệp nợ mình $X \times 40.000\text{đ}$.
  - **Mình nợ đồng nghiệp (`-`):** Nhờ đồng nghiệp làm giúp $Y$ giờ $\rightarrow$ mình nợ đồng nghiệp $Y \times 40.000\text{đ}$.
- Bảng tổng hợp theo từng **tên đồng nghiệp**:
  - Tổng giờ làm giúp, tổng giờ nhờ giúp, **số giờ chênh lệch ròng** và **số tiền tương ứng** (`40.000đ/giờ`).
  - Nút đánh dấu **Đã thanh toán / Đã trả ca** để chốt sổ.
  - Tùy chọn tạo nhanh bút toán nợ ngay khi chỉnh sửa một ngày làm giúp/đổi ca trên lịch.

### 2.4. Thống kê tổng số giờ làm mỗi tháng & Xuất dữ liệu
- **Dashboard tháng & Bảng 12 tháng năm 2027:**
  - Tổng số ca làm, **Tổng số giờ làm thực tế trong tháng**, Tổng giờ quy đổi theo hệ số nhân lương (`effectiveHours`).
  - Tách riêng số giờ & số ca tại **ONDA** vs **ROHA**.
  - Tổng hợp số giờ nợ/được nợ đồng nghiệp trong tháng.
- **Xuất báo cáo:**
  - Xuất **CSV** (mở được trực tiếp bằng Excel tiếng Việt có dấu) cho từng tháng hoặc cả năm 2027.
  - **Sao lưu / Khôi phục JSON** toàn bộ dữ liệu chỉnh sửa.

---

## 3. Tiêu chí nghiệm thu
1. Mở `/schedule` hiển thị ngay lịch làm việc năm 2027 đầy đủ, phân biệt rõ tuần `ONDA` và `ROHA`, Thứ 3 đúng chu kỳ 2 làm – 2 nghỉ, Thứ 4/6/7 (`17:30–23:30`), Chủ nhật (`07:30–17:30`).
2. Chỉnh sửa ghi chú, nhân lương, đổi spa và công nợ đồng nghiệp lưu bền vững sau khi `F5` (qua `localStorage`).
3. Tính đúng tổng giờ làm mỗi tháng và tính đúng số tiền nợ đồng nghiệp theo mức `40.000đ/giờ`.
4. Hoạt động 100% offline/client-side bằng React, không cần Backend, không ảnh hưởng bundle `/` và `/admin`.
