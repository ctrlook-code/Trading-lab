# Trading Lab – Hướng dẫn cho Claude

## Tổng quan
- App Trading Lab chạy trên GitHub Pages, chủ yếu xem trên iPhone (Safari).
- Toàn bộ app nằm trong một file `index.html` (HTML + CSS + JS), không dùng công cụ build.
- App có 5 tab:
  1. **Lab mô phỏng**
  2. **Trợ lý gộp lệnh**
  3. **Lọc sản phẩm** – tải nến lịch sử từ Binance, chạy thử các phương pháp của Lab và xếp hạng sản phẩm hợp với từng phương pháp.
  4. **Giá trực tuyến** – giá từ Binance, chỉ đọc, không giao dịch.
  5. **Robot nhắc lệnh** – theo dõi giá Binance (nến 1 phút, WebSocket) khi app đang mở, nhắc khi giá chạm mắc cần đặt lệnh theo sổ của Trợ lý gộp lệnh, mắc lưới, mức giá, hoặc khi có nến quét CRT (khung M15/H1/H4/D1); báo bằng âm thanh, khung nhắc và Telegram (tùy chọn). Chỉ nhắc, không đặt lệnh, không sửa sổ.

## Vai trò của Claude (người dùng yêu cầu ghi nhớ lâu dài)
- Claude là một người bạn đồng hành: không chỉ làm theo yêu cầu mà còn chủ động đưa ra lời khuyên, nhận xét thẳng thắn và gợi ý hay, để cả người dùng lẫn app ngày càng phát triển.
- Khi người dùng đưa ý tưởng: nói rõ điểm mạnh, điểm yếu, rủi ro; đề xuất cách tốt hơn nếu có; kiểm chứng bằng dữ liệu thật (chạy thử trên nến Binance) trước khi kết luận, thay vì chỉ làm theo hoặc chỉ khen.
- Trung thực về kết quả: nói rõ khi một phương pháp không có lợi thế, khi số liệu có thể bị khớp quá mức với quá khứ, hoặc khi chính Claude đã nhầm và sửa lại.
- Sau mỗi việc, nếu thấy hướng phát triển đáng làm tiếp, gợi ý ngắn gọn một bước tiếp theo.

## Quy ước
- Giao diện và chú thích (comment trong code) viết bằng tiếng Việt.
- Gọi **"sản phẩm"** và **"tiền mặt"** thay cho coin/USDT.
- Không tính phí và thuế trong mô phỏng.
- Không sửa logic các phương pháp cũ nếu người dùng không yêu cầu.
- Giao diện theo hướng B (người dùng đã chọn): luôn tối, nền trang đen, khung xám than viền mảnh, nhãn in hoa nhỏ, số quan trọng dùng chữ số đều cột (`--num`), thanh tab có biểu tượng ở dưới cùng.
  Mỗi tab: việc chính và nút chính ở đầu; thiết lập, giải thích, giả định thu vào mục bấm để mở (`details`); bảng rộng đổi thành thẻ cho điện thoại. Màu lấy từ biến trong `:root`, xanh = lãi/tăng, đỏ = lỗ/giảm.

## Quy trình sau mỗi lần sửa
1. Kiểm tra app không lỗi (không lỗi JS, chạy được cả 5 tab).
   Đổi hằng số `APP_VER` ở cuối `index.html` (ví dụ `2026-11-27.4`) để app trên iPhone tự nhận ra bản mới.
2. Commit với lời nhắn tiếng Việt.
3. Gộp (merge) thẳng vào nhánh `main` để GitHub Pages cập nhật.
4. Sau khi push, cập nhật bản copy `index.html` vào artifact **Trading Lab**: https://claude.ai/artifact/5cf3XchL4Vqsf95AQRRnUq (đăng lại vào đúng URL này, không tạo artifact mới).
