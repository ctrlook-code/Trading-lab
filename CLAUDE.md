# Trading Lab – Hướng dẫn cho Claude

## Tổng quan
- App Trading Lab chạy trên GitHub Pages, chủ yếu xem trên iPhone (Safari).
- Toàn bộ app nằm trong một file `index.html` (HTML + CSS + JS), không dùng công cụ build.
- App có 5 tab:
  1. **Lab mô phỏng**
  2. **Trợ lý gộp lệnh**
  3. **Lọc & tối ưu** – thanh chọn 4 chế độ ở đầu tab (Tìm kiếm · Tối ưu · Danh mục · Phân tích), mỗi lúc chỉ hiện một (phần tử có `data-lm` chỉ hiện ở chế độ ghi trong đó):
     - *Tìm kiếm*: tải nến lịch sử từ Binance, chạy thử các phương pháp của Lab và xếp hạng sản phẩm hợp với từng phương pháp; chấm điểm công bằng như Tối ưu (vốn có hạn, phí 0,1%, báo cháy; lưới tối đa 20 lệnh dùng hết vốn). Xếp hạng chỉ mô tả khoảng nến đã tải: chạy thử cho thấy thứ hạng PP6 theo 500 nến H4 không giữ được ở 500 nến kế tiếp (tương quan ≈ 0), nên thẻ kết quả ghi rõ điều này và hướng sang Tối ưu.
     - *Tối ưu*: tải khoảng 6 năm nến, chạy thử mọi bộ thông số, chọn bộ tốt và ổn định trên phần đầu, kiểm tra trên 12 tháng cuối. Cách *Chung* (danh sách sản phẩm × khung H4 + D1) và *Riêng* (1 sản phẩm · 1 khung, có kiểm soát theo kết quả Chung). Có độ tin cậy, khóa / tự động (đổi một thông số thì các thông số khác nhảy theo, đã tính sẵn), áp vào Lab; kết quả lưu ở `localStorage` (`tl_opt`), quá 7 ngày nhắc tính lại.
     - *Danh mục*: chạy thử PP6 (rủi ro trên toàn bộ vốn, nhiều sản phẩm) cùng một lưới (PP1/PP4, một phần vốn, chu kỳ 90 ngày, mức dừng khi lỗ) chung một tài khoản trên khoảng 6 năm H4, phí 0,1%; so với chỉ PP6 và chỉ phần lưới; báo vốn cần dùng (cảnh báo khi vượt 100%). Thiết lập lưu ở `tl_dm`.
     - *Phân tích*: phân tích giá trên nến đã tải.
  4. **Giá trực tuyến** – giá từ Binance, chỉ đọc, không giao dịch. Có *Sức mạnh xu hướng* (bảng sản phẩm × H1/H4/D1/W1 + cột TB, tự tính khi mở tab; một số đo duy nhất: độ dốc theo dao động 50 nến `xSlope`; mỗi cột chia cho trị tuyệt đối lớn nhất cột, giữ dấu, hiện số nguyên −100…100 (số dương không có dấu +); màu đỏ → xanh; người dùng chỉ cần cái nhìn tổng quan, không dùng để giao dịch nên giữ thật gọn, không thêm ô chọn) và *Bản đồ tương quan*; hai thẻ dùng chung danh sách sản phẩm (`K.pick`, `tl_corr`).
  5. **Robot nhắc lệnh** – theo dõi giá Binance (nến 1 phút, WebSocket) khi app đang mở, nhắc khi giá chạm mắc cần đặt lệnh theo sổ của Trợ lý gộp lệnh, mắc lưới, mức giá, hoặc theo PP6 Donchian (nhắc mua khi phá đỉnh kênh kèm cắt lỗ, chốt lời, khối lượng gợi ý; theo dõi lệnh giả định, nhắc dời cắt lỗ theo kênh thoát mỗi nến đóng và nhắc thoát; bộ thông số lấy từ kết quả tối ưu, có nút “Tạo nhắc ở Robot” trong thẻ kết quả tối ưu của PP6; mỗi lệnh được ghi vào *Nhật ký lệnh PP6* (`C.jr` trong `tl_bot`): R theo tín hiệu, giá khớp thực tế do người dùng điền, R thực tế sau phí, trượt giá + phí, so với chạy thử, xuất CSV); thẻ *Rủi ro PP6 đang mở* cộng rủi ro theo cắt lỗ hiện tại (đã khóa lãi tính 0) và vốn cần dùng của mọi lệnh PP6 đang theo dõi, theo vốn `C.cap`, rủi ro mỗi lệnh `C.rk`, giới hạn `C.rmax`; khối lượng gợi ý trong lời nhắc mua tính từ đó, vượt giới hạn hoặc vượt 100% vốn thì kèm cảnh báo, không tự bỏ lệnh; báo bằng âm thanh, khung nhắc và Telegram (tùy chọn). Chỉ nhắc, không đặt lệnh, không sửa sổ.

## Vai trò của Claude (người dùng yêu cầu ghi nhớ lâu dài)
- Claude là một người bạn đồng hành: không chỉ làm theo yêu cầu mà còn chủ động đưa ra lời khuyên, nhận xét thẳng thắn và gợi ý hay, để cả người dùng lẫn app ngày càng phát triển.
- Khi người dùng đưa ý tưởng: nói rõ điểm mạnh, điểm yếu, rủi ro; đề xuất cách tốt hơn nếu có; kiểm chứng bằng dữ liệu thật (chạy thử trên nến Binance) trước khi kết luận, thay vì chỉ làm theo hoặc chỉ khen.
- Trung thực về kết quả: nói rõ khi một phương pháp không có lợi thế, khi số liệu có thể bị khớp quá mức với quá khứ, hoặc khi chính Claude đã nhầm và sửa lại.
- Sau mỗi việc, nếu thấy hướng phát triển đáng làm tiếp, gợi ý ngắn gọn một bước tiếp theo.

## Quy ước
- Giao diện và chú thích (comment trong code) viết bằng tiếng Việt.
- Gọi **"sản phẩm"** và **"tiền mặt"** thay cho coin/USDT.
- Không tính phí và thuế trong mô phỏng của Lab (trừ ô “Chi phí” có sẵn của PP6, PP7, mặc định 0); với phương pháp không có ô này (lưới), Lab chỉ hiện thêm “Phí ước tính (0,1%/vòng)” và “Lãi/lỗ sau phí ước tính” tính từ nhật ký giao dịch, không sửa logic. Bộ tối ưu luôn tính chi phí 0,1% mỗi lệnh/vòng để kết quả sát thực tế và ghi rõ giả định này.
- Tải dữ liệu Binance: dùng hàm chung `bnGet(path)` (khai báo đầu script đầu tiên, cạnh `fmt`), không viết lại hàm tải riêng trong từng tab.
- Phương pháp có kết quả mô phỏng không đáng tin hoặc chưa có lợi thế thì khai báo `METHODS[k].warn` (lời cảnh báo) và `warnS` (nhãn ngắn): Lab hiện cảnh báo, Tìm kiếm không xếp phương pháp đó là “tốt nhất”. Hiện có: PP7 CRT (chưa có lợi thế sau phí).
- Không sửa logic các phương pháp cũ nếu người dùng không yêu cầu.
- Bỏ phương pháp thì các phương pháp sau lùi số (PP…); sửa mọi chỗ ghi số bằng chữ và thêm tên phương pháp đã bỏ vào `renumSaved` để kịch bản đã lưu hiện “Đã bỏ”.
- Giao diện theo hướng B (người dùng đã chọn): luôn tối, nền trang đen, khung xám than viền mảnh, nhãn in hoa nhỏ, số quan trọng dùng chữ số đều cột (`--num`), thanh tab có biểu tượng ở dưới cùng.
- Chữ ngắn gọn (người dùng yêu cầu): mỗi câu một ý, không lặp; ý chung của mọi phương pháp ghi một lần ở `COMMON`, ghi chú từng phương pháp chỉ ghi điều riêng (3–5 ý). Nhãn ô nhập ngắn, giải thích đưa vào `details`. Khi rút gọn không được bỏ: quy tắc của phương pháp, giả định (phí, trượt giá, vốn), đơn vị, cảnh báo, ghi chú “Chưa xác nhận” của người dùng, và điều app tự làm thay người dùng (ví dụ robot giả định đã vào lệnh). Rút gọn xong phải đối chiếu chữ cũ (git) với chữ mới từng ý.
- Nút (người dùng yêu cầu bố trí hợp lý, chuyên nghiệp): mỗi khung chỉ một nút chính (tô màu), còn lại là nút viền `.s`; nút xóa (`.x`, bấm hai lần) nằm trong mục quản lý, không đặt ở đầu khung; nút chỉ hiện khi dùng được (Dừng chỉ hiện khi đang chạy, điều khiển Lab chỉ hiện khi đã có mô phỏng); hành động đặt cạnh thứ nó tác động (“Lưu để so sánh” trong thẻ kết quả); thay một dãy nút giống nhau bằng ô chọn + một nút (chi tiết sản phẩm ở Tìm sản phẩm); việc cài đặt (Thử nhắc) nằm trong mục tùy chọn.
- Gộp lệnh: bấm một mắc trong “Lệnh nên đặt sẵn” (`.lr[data-y]`) thì điền giá và tính lệnh (không có nút Mắc trên/dưới riêng); mở mục “Sao lưu, nhập, xóa sổ” là ô tự điền bản sao lưu; chưa có sổ thì ẩn ô chọn sổ; tên sổ không bắt buộc (trống = “sản phẩm · PP…”), nằm trong “Thông số khác”.
- Ô nhập ngắn xếp hai cột bằng `.grid.g2` (ô dài thêm class `full`); form nhiều ô thì ô ít dùng thu vào “Thông số khác” (Gộp lệnh: `g_nParA`; Robot: “Tùy chỉnh thông số PP6”).
- Lab: khi đã có mô phỏng và khung điều khiển gốc cuộn khỏi màn hình thì hiện thanh điều khiển nổi `#dock` ở đáy (giá, tổng lãi/lỗ, ▼ ▲ ↶ khi bấm tay; ▶ ⏸ ⏭ ↶ khi tự động); nút của thanh nổi gọi lại nút gốc. Bấm tay thì tự mở “Thang giá và lệnh đang mở”.
- Lab xếp theo thao tác: Phương pháp → Dữ liệu giá → Chạy. Thông số ít chỉnh của từng phương pháp khai báo trong `ADVK` để thu vào “Thông số khác”; thẻ Dữ liệu giá có thanh chọn 3 nguồn `#srcSeg` (Nến Binance · Tự nhập · Bấm tay; `srcSet`, lưu ở `tl_lsrc`), mỗi nguồn một khung `src_bn`/`src_tu`/`src_tay`; ô `#mode` ẩn, do nguồn quyết định (Bấm tay = `man`); phương pháp cần nến (tag có “cần dữ liệu nến”: PP6, PP7) thì khóa Bấm tay; nguồn Binance khi chạy luôn dùng nến Binance (tải lại nếu ô dữ liệu đang là dữ liệu tự nhập).
  Mỗi tab: việc chính và nút chính ở đầu; thiết lập, giải thích, giả định thu vào mục bấm để mở (`details`); bảng rộng đổi thành thẻ cho điện thoại. Màu lấy từ biến trong `:root`, xanh = lãi/tăng, đỏ = lỗ/giảm.

## Bộ tối ưu thông số (quy ước khi thêm phương pháp)
- Bộ tối ưu dùng chung cho mọi phương pháp. Phương pháp muốn được tối ưu thì khai báo `METHODS[k].opt` (thông số dò và giá trị thử `grid`, điều kiện `ok`, giả định cố định `fix`, khung `tfs`/`tfAll`, nhãn `lbl`, cách hiện `fv`, bộ đề xuất có sẵn `ref`); chưa đủ điều kiện thì khai báo `optNo` (lý do). Xem khối khai báo ngay sau `METHODS.crt.notes`.
- Chỉ bật tối ưu khi phương pháp đã: chạy với vốn có hạn (báo cháy khi tài khoản về 0), có tính phí, và kết quả không phụ thuộc vào sai lệch của mô phỏng (giả định đường giá O→L→H→C trong nến). Đã bật cho cả 7 phương pháp: PP1–PP5 (lưới), PP6 Donchian, PP7 CRT. (Direction Grid đã bị bỏ khỏi app vì kết quả mô phỏng không đáng tin ở mọi khung nến; nhắc CRT đã bị bỏ khỏi Robot vì CRT chưa có lợi thế sau phí.)
- Hai kiểu chạy thử: theo tài khoản, chạy liền cả giai đoạn (PP6, PP7: khai báo `fix.capital`, `fix.risk`, `fix.cost`); và theo chu kỳ `win` ngày (lưới: mỗi chu kỳ dựng lưới mới tại giá đầu chu kỳ, nhân dồn các chu kỳ; `scale` là thông số vốn được suy ra không cần chạy lại vì lãi/lỗ tỷ lệ với độ lớn lệnh, `slots` là số lệnh khi đủ lệnh, `zone` là chiều giá làm lưới ôm lệnh, `cost` là chi phí một vòng). Lưới spot (PP1, PP4, PP5) không thử quá 100% vốn.
- Kiểm tra tiền mặt cho lưới (bắt buộc ở mọi chỗ chạy thử lưới: Tối ưu, Tìm sản phẩm, Danh mục): lưới mua số lượng cố định nên giá càng cao lệnh càng tốn tiền; tổng giá vào các lệnh đang mở (`s.not`) vượt vốn đang có (CFD: vượt mức đòn bẩy đã chọn) là “hết vốn” → dừng chu kỳ. Thiếu kiểm tra này từng làm lãi lưới bị thổi phồng (ví dụ +34%/năm thay vì khoảng +21%).
- Kiểm tra độ nhạy (tự chạy cho bộ đề xuất sau mỗi lần tối ưu, có nút cho bộ đang khóa): chạy lại đúng bộ thông số trên đúng các nến, nhưng 6 tháng gần nhất thay đường đi giả định trong nến (O→L→H→C) bằng đường đi từ nến nhỏ hơn (D1 → H4, H4 → H1, H1 → M15); so lãi/lỗ, số lệnh (theo tài khoản), số lần cháy và vị thế tối đa (lưới). Mức Ổn định / Hơi nhạy / Rất nhạy ảnh hưởng độ tin cậy và lời nhận xét. Phương pháp mới tự được kiểm tra, không cần viết thêm.
- Lab: ô “Vốn tài khoản” (`cap`) của lưới dùng để báo cháy: tổng lãi/lỗ làm tài khoản về 0 thì mô phỏng dừng (xử lý ở lớp bọc `trackTouch`, không sửa logic phương pháp).
- Lab: phương pháp có `opt` tự có ô “Bộ thông số” (Mặc định, Đề xuất chung, các kết quả đã tối ưu); ô chọn chỉ hiện khi có bộ khác ngoài Mặc định, không thì thay bằng nút “↺ Về mặc định” (chỉ hiện khi số đã bị sửa). Số không khớp bộ nào thì ô chọn ghi “Đã sửa tay” (dòng khóa, là trạng thái, không phải lựa chọn). Robot (ô Bộ thông số PP6) làm giống vậy.

## Quy trình sau mỗi lần sửa
1. Kiểm tra app không lỗi (không lỗi JS, chạy được cả 5 tab).
   Đổi hằng số `APP_VER` ở cuối `index.html` (ví dụ `2026-11-27.4`) để app trên iPhone tự nhận ra bản mới.
2. Commit với lời nhắn tiếng Việt.
3. Gộp (merge) thẳng vào nhánh `main` để GitHub Pages cập nhật.
4. Sau khi push, cập nhật bản copy `index.html` vào artifact **Trading Lab**: https://claude.ai/artifact/5cf3XchL4Vqsf95AQRRnUq (đăng lại vào đúng URL này, không tạo artifact mới).
