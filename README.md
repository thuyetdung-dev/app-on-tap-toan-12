# Ôn tập Toán 12 · Thầy Dũng Toán PĐL

Ứng dụng ôn tập cho học sinh lớp 12 với 11 đề tốt nghiệp THPT và cuối học kỳ. Mỗi đề có 22 câu thuộc ba dạng: trắc nghiệm, đúng/sai và trả lời ngắn.

[**Mở ứng dụng**](https://thuyetdung-dev.github.io/app-on-tap-toan-12/)

## Học sinh

- **Tự luyện** cho xem lời giải sau khi trả lời đầy đủ từng câu.
- **Thi thử** có các mốc 45, 60 hoặc 90 phút. Hết giờ, hệ thống chấm các đáp án đã lưu.
- **Gửi kết quả cho thầy**: ảnh ghi họ tên, lớp, điểm từng phần, từng câu đúng/sai, thời gian và cách làm bài.
- **Sổ câu sai**: gom câu sai ở lượt mới nhất của mỗi đề, luyện mỗi lần tối đa 10 câu. Câu làm lại đúng được gạch khỏi sổ.
- **Tiến bộ**: biểu đồ điểm, tỉ lệ điểm theo phần và tối đa 50 lượt đã nộp.
- Nút **A− / A+** đổi cỡ chữ câu hỏi. **In đề** có dòng chấm và bảng đáp án tùy chọn.
- Sau lần mở đầu tiên, app dùng được khi mất mạng và cài được lên màn hình chính.

Họ tên, bài làm và kết quả chỉ lưu trên trình duyệt đang dùng. Đáp án nằm trong trang nên điểm chỉ dùng để theo dõi việc ôn tập, không dùng làm điểm chính thức.

## Giáo viên: nạp đề mới

1. Mở **Quản lý đề → Nạp đề mới**, chọn tệp `.tex` (`\begin{cau}` hoặc `\begin{ex}`) hay JSON V17, kèm các ảnh của đề.
2. Bổ sung ảnh cho hình TikZ, sửa các lỗi được báo rồi bấm **Thêm vào bộ đề** và **Làm thử**.
3. Bấm **Tải tệp de-them.js**, đưa tệp đó lên thư mục gốc của repo này (Add file → Upload files) rồi Commit.

Bảng biến thiên `tkz-tab` và hình MathViz được dựng tự động. Đề cần đủ 12 · 4 · 6 câu; đáp số trả lời ngắn tối đa 4 ký tự.

## Các tệp

| Tệp | Dùng để |
|---|---|
| `index.html` | Ứng dụng và 11 đề có sẵn |
| `de-them.js` | Đề thầy nạp thêm |
| `nap-de.js` | Bộ đọc `.tex` và JSON |
| `sw.js`, `manifest.webmanifest`, `icons/` | Dùng khi mất mạng, cài lên máy |
| `mathjax/` | Thư viện hiển thị công thức (MathJax 3.2.2, giấy phép Apache 2.0) |
