# Ôn tập Toán 12 · Thầy Dũng Toán PĐL

Ứng dụng ôn tập cho học sinh lớp 12 với 12 đề tốt nghiệp THPT, giữa kỳ, cuối kỳ và 125 câu chuyên đề Nguyên hàm. Mỗi đề có 22 câu thuộc ba dạng: trắc nghiệm, đúng/sai và trả lời ngắn.

[**Mở ứng dụng**](https://thuyetdung-dev.github.io/app-on-tap-toan-12/)

## Học sinh

- **Tự luyện** cho xem lời giải sau khi trả lời đầy đủ từng câu.
- **Thi thử** có các mốc 45, 60 hoặc 90 phút. Hết giờ, hệ thống chấm các đáp án đã lưu.
- **Gửi kết quả cho thầy**: ảnh ghi họ tên, lớp, điểm từng phần, từng câu đúng/sai, thời gian và cách làm bài.
- **Sổ câu sai**: gom câu sai ở lượt mới nhất của mỗi đề, luyện mỗi lần tối đa 10 câu. Câu làm lại đúng được gạch khỏi sổ.
- **Tiến bộ**: biểu đồ điểm, tỉ lệ điểm theo phần và tối đa 50 lượt đã nộp.
- Nút **A− / A+** đổi cỡ chữ câu hỏi. **In đề** có dòng chấm và bảng đáp án tùy chọn.
- Sau lần mở đầu tiên, app dùng được khi mất mạng và cài được lên màn hình chính.

Giao diện lấy từ lớp học: giấy ô ly, mực tím, bút đỏ chấm bài và ô tròn tô đáp án. Trang **Cho thầy cô** giải thích từng lựa chọn thiết kế, có phần thử tại chỗ và các bước tự làm app.

Khi làm bài, app có hai kiểu hiện đề. **Máy tính:** đề bên trái, trả lời bên phải, cỡ chữ và hình tự chỉnh để trọn câu nằm trong một màn hình. **Điện thoại:** một cột, cuộn dọc. Màn hình rộng từ 1000px thì được chọn kiểu; hẹp hơn thì luôn dùng kiểu điện thoại.

Họ tên, bài làm và kết quả chỉ lưu trên trình duyệt đang dùng. Đáp án nằm trong trang nên điểm chỉ dùng để theo dõi việc ôn tập, không dùng làm điểm chính thức.

## Giáo viên: nạp đề mới

1. Mở **Cho thầy cô → Nạp đề mới**, chọn tệp `.tex` (`\begin{cau}` hoặc `\begin{ex}`) hay JSON V17, kèm các ảnh của đề.
2. Bổ sung ảnh cho hình TikZ, sửa các lỗi được báo rồi bấm **Thêm vào bộ đề** và **Làm thử**.
3. Bấm **Tải tệp de-them.js**, đưa tệp đó lên thư mục gốc của repo này (Add file → Upload files) rồi Commit.

Bảng biến thiên `tkz-tab` và hình MathViz được dựng tự động. Đề cần đủ 12 · 4 · 6 câu; đáp số trả lời ngắn tối đa 4 ký tự.

## Các tệp

| Tệp | Dùng để |
|---|---|
| `index.html` | Ứng dụng và 11 đề có sẵn |
| `de-them.js` | Đề thầy nạp thêm |
| `nguyen-ham.js` | Chuyên đề Nguyên hàm: 125 câu chia 11 lượt |
| `giao-vien.html`, `.css`, `.js` | Dashboard giáo viên, đọc CSV tải từ Google Sheet |
| `tests/` | Kiểm thử chấm điểm và dashboard |
| `cau-hinh.js` | Địa chỉ nhận kết quả (Google Sheet) |
| `google-sheet/Ma.gs` | Mã Google Apps Script ghi kết quả |
| `nap-de.js` | Bộ đọc `.tex` và JSON |
| `sw.js`, `manifest.webmanifest`, `icons/` | Dùng khi mất mạng, cài lên máy |
| `icons/chia-se.png` | Ảnh hiện ra khi gửi link qua Zalo, Facebook |
| `fonts/` | Phông Lexend (giấy phép OFL) |
| `mathjax/` | Thư viện hiển thị công thức (MathJax 3.2.2, giấy phép Apache 2.0) |

## Ghi kết quả vào Google Sheet

Tính năng này tắt cho đến khi `cau-hinh.js` có địa chỉ Google.

1. Mở https://script.google.com, tạo dự án mới, dán toàn bộ `google-sheet/Ma.gs`, lưu lại.
2. Chọn hàm `batDau`, bấm **Chạy** và cấp quyền. Bảng tính "Kết quả Ôn tập Toán 12" xuất hiện trong Drive.
3. **Triển khai → Tùy chọn triển khai mới → Ứng dụng web**. Thực thi bằng: *Tôi*. Người có quyền truy cập: *Bất kỳ ai*.
4. Dán địa chỉ có đuôi `/exec` vào `cau-hinh.js`.

Khi `Ma.gs` thay đổi: dán lại mã mới, lưu, chạy lại hàm `batDau` và cấp quyền nếu được hỏi, rồi **Triển khai → Quản lý các tùy chọn triển khai → Chỉnh sửa → Phiên bản mới**. Địa chỉ `/exec` giữ nguyên.

Bài nộp vào trang **Kết quả** ngay. Hai trang **Theo học sinh** và **Câu hay sai** cập nhật mỗi 5 phút; cần xem ngay thì chạy hàm `capNhat`. Bảng nhận tối đa 20.000 lượt; khi đầy, bài mới nằm chờ trên máy học sinh.

Điểm chỉ được gửi khi học sinh đánh dấu đồng ý trước khi làm bài. Link điền sẵn lớp: `?lop=12A05`.

## Đề đổi số

`doi-so.js` chứa 204 câu mẫu theo cú pháp của Xưởng Đề Đổi Số. Mỗi lần bấm nút, app sinh một đề với số mới và tự tính lại đáp án, lời giải:

- Học kỳ 1, học kỳ 2: 12 - 4 - 6, 22 câu, 90 phút.
- Chương I đến VI: 12 - 2 - 3, 17 câu, 45 phút. Điểm từng phần vẫn là 3 - 4 - 3: trắc nghiệm 0,25 điểm/câu, đúng/sai tối đa 2 điểm/câu, trả lời ngắn 1 điểm/câu.
- Đề theo chương: mỗi vị trí có hai dạng, mỗi đề bốc ngẫu nhiên một dạng.

Câu sai trong đề đổi số được luyện lại với số khác.

## Bản nâng cấp 23/12/2026

- Trang chủ tổng quan, lọc thư viện theo tên/mã đề (không dấu), nhóm đề và trạng thái.
- Dùng một thanh cuộn trang ở chế độ điện thoại, giữ thanh điều khiển bài làm ở cuối màn hình.
- Chấm đề theo chương theo đúng 3–4–3: chỉ nhân hệ số 2 cho phần II, III (bản cũ nhân cả phần I, tối đa 13 điểm).
- Quy điểm chuyên đề theo thang 10, phân bổ làm tròn đến 0,01 điểm; tính tỷ lệ từng phần theo điểm tối đa thực tế.
- Tự luận không chấm điểm; lịch sử và màn hình kết quả không ghi điểm 0 giả.
- Không bỏ đề đổi số đang có bài làm hoặc kết quả còn được lưu khi sinh thêm đề.
- Cache ngoại tuyến có thêm ngân hàng nguyên hàm và bộ nạp đề. Giữ tiền tố localStorage, mã đề, dữ liệu nguồn.
- Hộp đồng ý gửi điểm mặc định bỏ chọn, kể cả truy cập bằng link có mã lớp.

## Dashboard giáo viên (bản mới)
Mở **Cho thầy cô → Dashboard giáo viên** hoặc `giao-vien.html`.

- Dùng **Google Sheets → trang Kết quả → Tệp → Tải xuống → CSV**; nạp tệp bằng nút Nhập CSV kết quả. Không cần công khai Sheet, không có kết nối tự động và không sửa Apps Script.
- Để đo tỷ lệ tham gia thật, nạp thêm danh sách lớp CSV có hai cột **Lớp, Họ tên**. Tỷ lệ = số học sinh có tên trong danh sách đã nộp / tổng số học sinh có tên trong danh sách sau khi lọc lớp và tên. Không dùng số lượt nộp làm mẫu số.
- Có bộ lọc lớp, đề/chương, cách làm, ngày, tên; phân bố điểm; điểm trung bình theo lượt; câu sai/bỏ trống theo vị trí đề; tiến độ từng học sinh; tải CSV tổng hợp và in.
- Dữ liệu xử lý tại trình duyệt, không gửi tới server, không lưu giữa các phiên và không đưa dữ liệu thật vào mã nguồn. Trang mở bằng dữ liệu giả lập có nhãn rõ ràng.
- Các điểm cũ vượt 10 hoặc thiếu dữ liệu bắt buộc bị loại và báo số dòng; không tự quy đổi điểm cũ. Với trường hợp trùng họ tên cùng lớp chưa có mã học sinh, không phân biệt được. Đề đổi số chỉ phân tích theo vị trí câu trong đề cùng tên.
- Không sử dụng kết quả tự luyện làm điểm kiểm tra chính thức. Bản xem thử riêng vẫn tắt gửi dữ liệu về Google Sheet.
- Kiểm thử: `node tests/kiem-thu-gui-diem.cjs`, `node tests/kiem-thu-dashboard.cjs` và `node tests/kiem-thu-cham-diem.cjs`.
- Điểm đề theo chương đã gửi về Google Sheet bằng bản cũ có thể sai (tối đa tới 13), không tự sửa; cần rà soát riêng.

## Bản quyền

© 2026 Hồ Thuyết Dũng. Giữ mọi quyền. Không sao chép, phân phối hoặc bán lại mã nguồn, câu mẫu đổi số và lời giải khi chưa được đồng ý bằng văn bản. MathJax và phông chữ theo giấy phép riêng của từng gói.
