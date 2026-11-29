# PRD — Yêu Mỗi Ngày (Gia Huy & Thanh Yên)

**Phiên bản:** 1.0  
**Ngày cập nhật:** 29/11/2026  
**Vai trò tài liệu:** Product Requirements Document (PRD)  
**Ngôn ngữ giao diện:** Tiếng Việt  
**Đối tượng sử dụng:** Gia Huy & Thanh Yên (2 người dùng trên trình duyệt Desktop & Mobile)

---

## 1. Tổng quan sản phẩm (Product Overview)

### 1.1. Tầm nhìn & Mục tiêu
**Yêu Mỗi Ngày (Gia Huy & Thanh Yên)** là một không gian web riêng tư, ấm áp, giúp hai người lưu giữ kỷ niệm, gửi lời yêu thương và nhắc nhở nhau quan tâm những thói quen nhỏ mỗi ngày. Ứng dụng đề cao tính **mở nhanh tức thì**, **không cần đăng ký tài khoản rườm rà**, giao diện mang phong cách **Warm Glassmorphism & Cozy Editorial** giúp mang lại cảm giác thư giãn mỗi khi mở trang.

### 1.2. Nguyên tắc thiết kế cốt lõi
- **Zero-Friction Access:** Mở web là xem được ngay ở chế độ chỉ đọc (Read-only). Khi cần thêm/sửa/xóa dữ liệu mới cần nhập mã bí mật chung.
- **Supabase Cloud Sync + Offline Cache:** Toàn bộ dữ liệu (Lời nhắn, Care Checklist, Kỷ niệm, Love Jar, Cài đặt) được lưu và đồng bộ thời gian thực qua **Supabase PostgreSQL & Realtime** để Gia Huy và Thanh Yên dùng chung trên nhiều thiết bị, đồng thời cache vào `localStorage` để mở nhanh tức thì.
- **Ambient Focus Layout:** Lấy đồng hồ đếm ngày yêu và lời nhắc trọng tâm làm trung tâm trên nền không gian cảm xúc toàn màn hình; các tính năng còn lại mở gọn qua thanh công cụ và panel/modal kính mờ (`backdrop-blur`).
- **Stitch-Ready Design Structure:** Giao diện được chia thành một màn hình chính (Ambient Canvas) và hệ thống các overlay/drawer/modal rõ ràng để thuận tiện thiết kế trên Google Stitch và chuyển đổi sang React component.

---

## 2. Cơ chế truy cập, phân quyền & dữ liệu (Access & Data Model)

### 2.1. Chế độ Chỉ đọc & Mở khóa chỉnh sửa (Read-only & Passcode Gate)
| Trạng thái | Quyền hạn | Ghi chú UX |
|---|---|---|
| **Chế độ Xem (Mặc định khi mở web)** | Xem đồng hồ đếm ngày, lời nhắc trọng tâm, mốc kỷ niệm; nghe nhạc & âm thanh nền; xem thử/chuyển chủ đề giao diện tạm thời hoặc đã lưu; xem lịch sử Daily Note, Khoảnh khắc & rút giấy Love Jar. | Hiển thị huy hiệu trạng thái `Chế độ xem` + nút `Mở khóa viết` ở thanh trên cùng. |
| **Chế độ Chỉnh sửa (Đã nhập Mã bí mật)** | Toàn bộ quyền xem + Thêm/sửa/xóa Daily Love Note, tick/thêm Care Checklist, thêm Khoảnh khắc & ảnh, thêm/xóa mảnh giấy Love Jar, chỉnh ngày kỷ niệm, lưu chủ đề mặc định, đổi mã bí mật. | Lưu trạng thái mở khóa trong `sessionStorage` (không mất khi F5 trong cùng phiên, tự khóa khi đóng tab hoặc bấm nút `Khóa lại`). |

### 2.2. Chọn danh tính thao tác (Persona Switcher)
- Khi ở **Chế độ Chỉnh sửa**, trên thanh trên cùng (hoặc ngay trong form viết) hiển thị nút chuyển nhanh tác giả đang thao tác: **Gia Huy** hoặc **Thanh Yên**.
- Mọi lời nhắn, mục checklist được tick, kỷ niệm hoặc mảnh giấy Love Jar mới tạo sẽ tự động gắn nhãn tác giả tương ứng (ví dụ: `Từ Gia Huy`, `Thanh Yên đã tick`).

### 2.3. Trạng thái khởi tạo lần đầu (Pre-seeded Defaults)
- Ngay lần đầu mở web (khi `localStorage` còn trống), hệ thống tự động nạp bộ dữ liệu mẫu đẹp mắt gồm:
  - Ngày bắt đầu yêu mặc định (có thể sửa ngay trong Cài đặt).
  - Mã bí mật mặc định (ví dụ `1402`, có thông báo gợi ý nhẹ trong lần mở khóa đầu tiên và khuyến khích đổi trong Cài đặt).
  - Danh sách Care Checklist mẫu hằng ngày (Uống đủ nước, Ăn trưa đúng giờ, Đi ngủ trước 23h, Nhắn tin/Gọi điện cho nhau).
  - 1 bài nhạc lofi/chill mặc định trong playlist + bộ âm thanh môi trường.
  - 4 chủ đề nền mặc định + một vài mảnh giấy mẫu trong Love Jar & lời nhắn chào mừng.

---

## 3. Yêu cầu chức năng chi tiết (Functional Requirements)

### Tính năng 1: Đồng hồ đếm ngày yêu & Lời nhắc trọng tâm (Centerpiece)
**Mục tiêu:** Tạo điểm nhấn cảm xúc ngay khi mở trang, hiển thị hành trình yêu và thông điệp quan tâm theo thời điểm.

- **FR-1.1 — Đồng hồ đếm ngày yêu:**
  - Tính số ngày đã bên nhau từ `startDate` (có thể tùy chỉnh ngày/tháng/năm trong Cài đặt) đến thời điểm hiện tại.
  - Hiển thị nổi bật số ngày dạng lớn (ví dụ: `365 Ngày`), kèm dòng phụ chi tiết (ví dụ: `1 năm · 0 tháng · 0 ngày` hoặc ngày kỷ niệm `DD/MM/YYYY`).
  - Tự động cập nhật khi bước sang 00:00 mỗi ngày.
- **FR-1.2 — Lời nhắc & Lời nhắn trọng tâm giữa màn hình:**
  - **Ưu tiên 1 (Ghim trong ngày):** Nếu Gia Huy hoặc Thanh Yên có viết và ghim `Daily Love Note` cho hôm nay, hiển thị lời nhắn đó kèm tên người gửi ở vị trí trung tâm.
  - **Ưu tiên 2 (Theo khung giờ):** Nếu hôm nay chưa có note được ghim, tự động hiển thị thông điệp quan tâm ấm áp phù hợp theo 4 khung giờ trong ngày:
    - *Sáng (05:00 – 11:29):* Chúc buổi sáng, nhắc ăn sáng & uống nước.
    - *Trưa (11:30 – 14:29):* Nhắc nghỉ trưa, ăn uống đầy đủ.
    - *Chiều (14:30 – 17:59):* Động viên nhẹ nhàng, thư giãn.
    - *Tối / Khuya (18:00 – 04:59):* Nhắc nghỉ ngơi, ngủ sớm & chúc ngủ ngon.
- **FR-1.3 — Các mốc kỷ niệm sắp tới (Upcoming Milestones):**
  - Tự động tính toán và hiển thị 2–3 mốc gần nhất (ví dụ: `Còn 12 ngày nữa tới 400 ngày`, `Còn 45 ngày nữa tới Kỷ niệm 2 năm`).
  - Hỗ trợ cả mốc tự động theo bội số ngày (`100`, `200`, `300`, `365`, `500`, `730`, `1000`...) và mốc tùy chỉnh (sinh nhật, ngày đặc biệt) do người dùng thêm trong Cài đặt.

---

### Tính năng 2: Gửi lời yêu thương & Nhắc nhở hằng ngày (Daily Love Note & Care Checklist)
**Mục tiêu:** Biến sự quan tâm thành hành động nhỏ mỗi ngày và lưu lại thành nhật ký hằng ngày.

- **FR-2.1 — Care Checklist hằng ngày (Cơ chế Hybrid):**
  - **Danh sách mẫu lặp lại mỗi ngày (Recurring Templates):** Người dùng có thể cấu hình danh sách thói quen quan tâm mặc định (mặc định có: Uống đủ 2L nước, Ăn trưa đúng giờ, Ngủ sớm, Nhắn/Gọi cho nhau).
  - **Tự động làm mới theo ngày (Daily Reset at 00:00):** Khi người dùng mở web vào một ngày mới (`YYYY-MM-DD` khác ngày lưu gần nhất), hệ thống tự động tạo bản ghi ngày mới với trạng thái chưa tick từ danh sách mẫu, đồng thời đóng băng và lưu trọn vẹn bản ghi ngày cũ vào Lịch sử.
  - **Việc riêng trong ngày (Ad-hoc Daily Tasks):** Ngoài mẫu cố định, có thể thêm nhắc nhở riêng chỉ cho hôm nay (ví dụ: *"Nhớ mang áo mưa chiều nay"*).
  - **Trạng thái hoàn thành hai chiều:** Khi đã mở khóa, Gia Huy hoặc Thanh Yên có thể tick hoàn thành từng mục (hiển thị dấu tick kèm tên người đã tick hoặc trạng thái hoàn thành của từng người).
- **FR-2.2 — Daily Love Note:**
  - Cho phép viết lời nhắn yêu thương của ngày hôm nay, chọn cảm xúc/mood nhỏ (ví dụ: Nhớ nhung, Vui vẻ, Cần ôm, Biết ơn) và tùy chọn **"Ghim ra màn hình chính"**.
  - Cho phép có nhiều note ngắn trong cùng một ngày (theo luồng trò chuyện/nhắn gửi qua lại giữa Gia Huy và Thanh Yên).
- **FR-2.3 — Lịch sử theo ngày (Daily History):**
  - Giao diện xem lại theo ngày/lịch (Calendar hoặc danh sách ngày gần đây): chọn bất kỳ ngày nào trong quá khứ để đọc lại các Daily Love Note và xem mức độ hoàn thành Care Checklist của ngày hôm đó (chế độ chỉ đọc vẫn xem được lịch sử).

---

### Tính năng 3: Trình phát nhạc nền lãng mạn & Âm thanh thư giãn
**Mục tiêu:** Tạo bầu không khí chill/lãng mạn ngay lập tức, vẫn hoạt động tốt ngay cả khi mất mạng hoặc link YouTube gặp hạn chế nhúng.

- **FR-3.1 — YouTube IFrame Player:**
  - Tích hợp sẵn một playlist mặc định gồm 4–6 bản nhạc lofi / acoustic / piano nhẹ nhàng (chọn lọc các video cho phép nhúng).
  - Cho phép người dùng **dán link YouTube bất kỳ** (hỗ trợ cả `youtube.com/watch?v=...`, `youtu.be/...`, `youtube.com/shorts/...` hoặc link playlist) để phát ngay và tùy chọn lưu vào danh sách yêu thích.
  - Điều khiển trực tiếp trên UI của app (Play/Pause, Next/Prev, thanh trượt âm lượng 0–100%, chế độ Loop).
  - **Xử lý lỗi & chính sách trình duyệt:** Không ép autoplay có tiếng vi phạm chính sách trình duyệt; hiển thị nút Play nổi bật dễ bấm ngay lần đầu. Nếu video YouTube bị chủ sở hữu chặn nhúng (Error 101/150) hoặc mất mạng, hiển thị thông báo thân thiện và gợi ý chuyển sang bài khác hoặc âm thanh môi trường tích hợp.
- **FR-3.2 — Âm thanh môi trường tích hợp (Offline Ambient Soundscape):**
  - Cung cấp 3 kênh âm thanh thư giãn tích hợp sẵn chạy hoàn toàn offline (dùng file audio nhẹ hoặc bộ tổng hợp Web Audio API): **Mưa rơi**, **Sóng biển**, **Lửa trại ấm áp**.
  - Cho phép bật độc lập (khi không dùng YouTube) hoặc **trộn âm thanh (mixer)** cùng nhạc YouTube với thanh âm lượng riêng cho từng kênh.

---

### Tính năng 4: Tùy chỉnh giao diện & Không gian cảm xúc (Theme & Mood Customizer)
**Mục tiêu:** Cho phép thay đổi không gian thị giác theo tâm trạng của hai người.

- **FR-4.1 — Bộ chủ đề mặc định (Curated Themes):**
  - Cung cấp tối thiểu 4 chủ đề tích hợp sẵn với bảng màu overlay & độ tương phản chữ được tinh chỉnh chuẩn xác:
    1. **Hoàng hôn (Golden Sunset):** Tông cam đào, hồng tím dịu, ấm áp.
    2. **Biển chiều (Evening Sea):** Tông xanh lam nhạt, ánh bạc bình yên.
    3. **Rừng thông (Misty Pine):** Tông xanh rêu trầm, thư thái.
    4. **Phòng ấm áp (Cozy Room):** Tông hổ phách, đèn vàng dịu, thân mật.
- **FR-4.2 — Ảnh kỷ niệm tùy chỉnh của hai người:**
  - Khi đã mở khóa bằng mã bí mật, người dùng có thể tải lên 1 ảnh từ thiết bị làm hình nền cá nhân hóa.
  - Ảnh được tự động nén/resize trên trình duyệt trước khi lưu Base64 vào `localStorage` để đảm bảo tốc độ và không vượt ngưỡng dung lượng.
- **FR-4.3 — Hiệu ứng không gian nhẹ nhàng:**
  - Tùy chọn bật/tắt hiệu ứng hạt sáng trôi nhẹ (floating warm dust/fireflies) hoặc làm mờ nền (Background Blur & Dimmer slider) để chữ ở trung tâm luôn dễ đọc.

---

### Tính năng 5: Nhật ký khoảnh khắc & Hộp thư nhỏ (Memory & Love Jar)
**Mục tiêu:** Nơi cất giữ ký ức dài hạn và những lời động viên ngọt ngào để mở ra khi cần.

- **FR-5.1 — Giao diện 2 Tab trong cùng Panel:**
  - **Tab 1: Khoảnh khắc (Memory Timeline):**
    - Hiển thị danh sách kỷ niệm theo dòng thời gian (mới nhất lên trên hoặc lọc theo năm/tag).
    - Mỗi kỷ niệm gồm: Tiêu đề, Ngày diễn ra, Nội dung câu chuyện, Tag (Đi chơi, Kỷ niệm, Đời thường, Bất ngờ), Tác giả (`Gia Huy` / `Thanh Yên`), và tối đa 1 bức ảnh nhỏ đính kèm (đã nén Base64).
    - Cho phép bấm vào ảnh để xem phóng to (Lightbox).
  - **Tab 2: Chiếc Lọ Yêu Thương (Love Jar):**
    - Phân loại mảnh giấy theo 3 nhóm màu sắc cảm xúc:
      1. *Lý do yêu nhau* (hồng đào)
      2. *Lời dỗ dành & Xin lỗi dễ thương* (vàng kem)
      3. *Lời hứa nhỏ & Điều muốn làm cùng nhau* (xanh mint/oải hương)
    - Nút tương tác chính: **"Rút ngẫu nhiên 1 mảnh giấy"** — hiển thị hiệu ứng mở mảnh giấy ngẫu nhiên đầy cảm xúc; có thể rút lại hoặc xem danh sách toàn bộ mảnh giấy (khi đã mở khóa có thể thêm/sửa/xóa).

---

### Tính năng 6: Cài đặt & Quản trị dữ liệu cục bộ (Settings & Storage Guardrails)
- **FR-6.1:** Chỉnh sửa ngày kỷ niệm bắt đầu yêu, tên hiển thị (mặc định Gia Huy & Thanh Yên), thêm/xóa mốc kỷ niệm tùy chỉnh.
- **FR-6.2:** Đổi Mã bí mật chung.
- **FR-6.3:** Hiển thị thanh đo **Dung lượng bộ nhớ trình duyệt đã dùng** (ví dụ `1.4 MB / ~5.0 MB localStorage`) vì ảnh Base64 được lưu trực tiếp trong `localStorage`, kèm cảnh báo khi dung lượng đạt >80%.
- **FR-6.4:** Hỗ trợ **Xuất / Nhập bản sao lưu (Export / Import `.json`)** như một tiện ích an toàn trong Cài đặt giúp hai bạn sao lưu kỷ niệm phòng khi đổi trình duyệt hoặc xóa cache.

---

## 4. Yêu cầu phi chức năng (Non-Functional Requirements)

- **Hiệu năng & Dung lượng:**
  - Thời gian tải lần đầu (First Contentful Paint) < 1.5s trên mạng thông thường.
  - Ảnh tải lên ở Memory hoặc Custom Background bắt buộc qua bộ nén Canvas (giới hạn chiều dài cạnh tối đa ~800px–1200px, định dạng WebP/JPEG chất lượng 0.72–0.8) sao cho mỗi ảnh sau nén chỉ ~60KB–180KB Base64, tránh làm tràn giới hạn ~5MB của `localStorage`.
- **Khả năng đọc & Tiếp cận (Accessibility & Contrast):**
  - Mọi chữ đặt trên ảnh nền phải có lớp phủ gradient/scrim hoặc thẻ glassmorphism (`backdrop-blur-md` + nền bán trong suốt) đảm bảo độ tương phản tối thiểu chuẩn WCAG AA (≥ 4.5:1 cho text thường).
  - Hỗ trợ điều khiển bằng bàn phím (`Esc` để đóng modal/drawer, `Space` hoặc nút rõ ràng cho trình phát nhạc).
- **Responsive Design:**
  - Hoạt động mượt mà trên Desktop (≥ 1024px) và Mobile (360px – 430px): trên Mobile thanh dock chuyển xuống đáy màn hình dạng bottom bar gọn gàng, các drawer chuyển thành bottom sheet hoặc full-height sheet dễ thao tác một tay.
- **Độ tin cậy cục bộ:**
  - Mọi thao tác đọc/ghi `localStorage` đều phải bọc `try/catch` để bắt lỗi `QuotaExceededError` hoặc JSON hỏng, không làm trắng trang (crash UI).

---

## 5. Phạm vi ngoài dự án V1 (Out of Scope for V1)
- Không đồng bộ thời gian thực qua Internet giữa 2 thiết bị khác nhau (do lựa chọn lưu cục bộ 100% ở V1).
- Không gửi thông báo đẩy (Push Notification) khi đóng trình duyệt.
- Không lưu video trực tiếp vào `localStorage` (chỉ hỗ trợ ảnh nén và link YouTube cho nhạc).

---

## 6. Tiêu chí nghiệm thu (Acceptance Criteria)
1. Mở web ở trình duyệt sạch (chưa có dữ liệu): hiển thị ngay giao diện đầy đủ với dữ liệu mẫu, đồng hồ đếm ngày chạy đúng, chuyển được giữa 4 chủ đề nền, phát được âm thanh môi trường offline và nhạc YouTube.
2. Ở chế độ chưa nhập mã bí mật: không thể sửa/thêm/xóa note, checklist, ảnh, cài đặt; bấm vào hành động ghi sẽ hiện hộp thoại nhập mã bí mật.
3. Nhập đúng mã bí mật: mở khóa chỉnh sửa trong phiên hiện tại, chọn được tác giả `Gia Huy` hoặc `Thanh Yên`, thêm Daily Note ghim ra giữa màn hình thành công.
4. Giả lập đổi sang ngày hôm sau: Care Checklist tự động làm mới từ mẫu, dữ liệu ngày hôm trước vẫn xem lại được đầy đủ trong Lịch sử.
5. Tải lên ảnh kỷ niệm dung lượng lớn (ví dụ 3–5MB): hệ thống tự động nén xuống kích thước an toàn trước khi lưu Base64 vào `localStorage`, hiển thị ngay trên Timeline và cập nhật thanh đo dung lượng.
6. Giao diện hiển thị cân đối, không vỡ layout trên cả màn hình Desktop (1440×900) và Mobile (390×844).

