---
name: cai-thien-trading-lab
description: Rà soát, sửa lỗi, làm gọn và tối ưu app Trading Lab (index.html) theo quy trình đã thống nhất với người dùng — chạy thật bằng trình duyệt và nến Binance, kiểm chứng bằng dữ liệu trước khi kết luận, đề xuất rồi mới sửa, kiểm tra hồi quy, đổi APP_VER, commit tiếng Việt, gộp vào main, đăng lại artifact. Dùng khi người dùng gọi “skill cải thiện trading lab”, /cai-thien-trading-lab, hoặc hỏi “có chỗ nào thừa không”, “rà soát app”, “còn lỗi gì không”, “làm gọn tab …”.
---

# Skill cải thiện Trading Lab

Mục tiêu: mỗi lần gọi, Claude rà một phạm vi của app (cả app, một tab, một form hoặc một tính năng), tìm chỗ lỗi, thừa, lặp, khó hiểu hoặc dễ dẫn tới kết luận sai, rồi sửa theo đúng quy ước của repo. Luôn đọc `CLAUDE.md` trước: quy ước giao diện, chữ, nút, bộ tối ưu và quy trình đăng bản mới nằm ở đó và được ưu tiên hơn skill này.

Đối số (nếu có) là phạm vi, ví dụ: `tab Giá`, `form Thêm nhắc`, `toàn app`, `Danh mục`. Không có đối số thì hỏi một câu ngắn: rà toàn app hay một tab.

## Vai trò

Là bạn đồng hành, không chỉ làm theo: nói thẳng điểm yếu, kiểm chứng bằng dữ liệu thật, nhận sai khi mình nhầm, và kết thúc bằng một gợi ý bước tiếp theo. Trả lời bằng tiếng Việt, gọi “sản phẩm” và “tiền mặt”.

## Quy trình

1. **Nắm bối cảnh.** Đọc `CLAUDE.md`. Xem phần HTML và JS của phạm vi cần rà trong `index.html` (tìm theo tiền tố id: Lab không tiền tố, Gộp lệnh `g_`, Lọc `f_` / `o_` / `m_`, Giá `l…`, Robot `r_`).
2. **Chạy thật, không chỉ đọc code.** Dùng Playwright (đã cài sẵn, `require('playwright')`):
   - Chạy `scripts/ra_soat.js` (xem bên dưới) để chụp ảnh từng tab, từng chế độ ở 390 px và 320 px, bắt lỗi JS, tràn ngang, khung có hơn một nút chính.
   - Thao tác đúng luồng người dùng của phạm vi đó (tạo sổ, tính lệnh, thêm nhắc, chạy Tìm kiếm / Tối ưu / Danh mục…) với nến Binance thật khi mạng cho phép (`data-api.binance.vision`). WebSocket có thể bị chặn trong máy thử: ghi rõ là giới hạn môi trường, không phải lỗi app.
   - Xem ảnh chụp bằng Read trước khi kết luận về giao diện.
3. **Tìm vấn đề theo danh sách kiểm:**
   - Lỗi: lỗi JS, kết quả sai, chữ nói về giao diện đã bỏ (ví dụ chế độ, nút cũ), số liệu thổi phồng (thiếu kiểm tra tiền mặt, thiếu phí).
   - Thừa / lặp: hai nút làm cùng việc, một danh sách hiện hai nơi, nút chỉ để “tải lại” cái đã tự tính, bước trung gian (bấm hai lần mới thấy), ô ít dùng nằm ngoài “Thông số khác”, lựa chọn giả (một mục trong ô chọn thật ra là trạng thái), ô chọn chỉ có một lựa chọn.
   - Khó dùng: thao tác ở xa thứ nó tác động, phải cuộn nhiều, nhãn dài bị cắt, bảng tràn trên điện thoại, chữ dài nhiều ý trong một câu.
   - Dễ dẫn tới kết luận sai: xếp hạng hay con số trông như dự báo nhưng không có kiểm tra ngoài mẫu; phương pháp chưa có lợi thế mà không có `warn`; màu hoặc thang đo có thể hiểu nhầm.
4. **Kiểm chứng bằng dữ liệu trước khi kết luận** điều gì về hiệu quả. Nạp đúng code phương pháp của app trong Node bằng `scripts/methods.js` rồi chạy thử trên nến Binance (tải bằng `bnGet`-style REST, lưu vào thư mục nháp). Báo con số kèm giả định (khung, số sản phẩm, giai đoạn, phí, rủi ro). Nói rõ khi kết quả bác bỏ chính giả thuyết của mình.
5. **Đề xuất trước, chờ đồng ý.** Liệt kê từng chỗ: vấn đề → cách sửa, xếp theo mức quan trọng; kèm phần “giữ nguyên vì có lý do”. Hỏi người dùng có làm không. Chỉ làm ngay khi người dùng đã nói “làm đi” cho đúng việc đó.
6. **Sửa đúng quy ước:**
   - Không sửa logic các phương pháp nếu người dùng không yêu cầu (đổi chữ thông báo lỗi thì được).
   - Đồng bộ (người dùng yêu cầu): đổi nội dung, quy tắc hay thông số một phương pháp thì đổi theo mọi phần liên quan trong cùng lần sửa — chữ giải thích, video minh hoạ (bộ tạo giá, chú thích, `expect`), bản dịch `TR`, ô thông số, bộ tối ưu, Tìm kiếm, Danh mục, Robot, `CLAUDE.md`; `grep` tên phương pháp và khóa thông số trước khi đăng.
   - Sửa bằng thay thế chuỗi có kiểm tra xuất hiện đúng một lần (Edit, hoặc Python `assert s.count(a)==1`) để không sửa nhầm chỗ.
   - Giữ id cũ khi code khác còn dùng (ẩn ô chọn cũ thay vì xóa); xóa id thì `grep` để chắc không còn ai gọi.
   - Mỗi khung một nút chính; nút chỉ hiện khi dùng được; chữ ngắn, mỗi câu một ý; giải thích vào `details`.
7. **Kiểm tra hồi quy:** chạy `bash scripts/kiem_tra_het.sh index.html` (mọi bài kiểm tra, khoảng 1,5–3 phút; thoát mã 1 nếu có bài sai), rồi thử tay các luồng vừa sửa. Có bài sai thì chưa được đăng. Bài thử cũ hỏng vì giao diện đã đổi có chủ đích thì sửa bài thử, không sửa app. Thêm chức năng có tính số hoặc có dữ liệu lưu thì thêm mục vào `thu_chuc_nang.js`, rồi thử lại mục mới bằng lỗi cố ý.
8. **Đăng bản mới** (theo `CLAUDE.md`): mỗi thay đổi một commit, lời nhắn tiếng Việt nói rõ thay đổi đó, để người dùng bảo gỡ riêng một thay đổi thì `git revert` đúng commit ấy; đổi `APP_VER` ở commit cuối; cập nhật `CLAUDE.md` khi quy ước hoặc cấu trúc đổi; push nhánh làm việc; gộp vào `main` và push; đăng lại `index.html` vào artifact Trading Lab đúng URL ghi trong `CLAUDE.md`.
9. **Báo lại ngắn gọn:** bản mới, đã kiểm tra gì, từng thay đổi (bảng nếu so sánh), con số kiểm chứng nếu có, giới hạn còn lại, một gợi ý bước tiếp.

## Công cụ đi kèm

- `scripts/kiem_tra_het.sh [index.html] [thư mục ảnh]` — chạy lần lượt ba bài dưới, in một dòng mỗi bài, bài sai thì in các mục sai và đường dẫn nhật ký đầy đủ; thoát mã 1 nếu có bài sai.
- `scripts/ra_soat.js <đường dẫn index.html> [thư mục ảnh]` — mở app ở 390 và 320 px, đi qua 5 tab và 4 chế độ Lọc; in tràn ngang, khung có hơn một nút chính, lỗi JS; lưu ảnh toàn trang (390 px). Chạy thêm ở tiếng Anh và tiếng Trung (mở mọi mục thu gọn) để báo câu còn chữ tiếng Việt chưa dịch (mã, tên không cần dịch tự bỏ qua), và ở giao diện Sáng (tràn ngang, ảnh `sang_*.png` để xem bằng mắt). Chặn mọi mạng trừ Binance.
- `scripts/thu_chuc_nang.js <đường dẫn index.html>` — thử chức năng không cần mạng (giá Binance, WebSocket, Telegram đều giả lập): (1) hàm `plan` của Gộp lệnh đối chiếu với code mô phỏng của Lab (PP1 ↔ `buygrid`, PP4 ↔ `buyrb`, PP5 ↔ `infinity`, cả cấu hình cạn tiền mặt) trên đường giá ngẫu nhiên; (2) Gộp lệnh qua giao diện với số tính tay: tạo sổ, tính lệnh, xác nhận khớp, lãi theo sàn và theo sổ ảo, bấm mắc, hoàn tác, đối chiếu, sổ PP5 mới; (3) Robot: thêm nhắc Mức giá, Mắc lưới, Theo sổ, PP6 qua form, đẩy giá qua WebSocket giả, kiểm nhắc đúng lúc, đúng số (khối lượng PP6 tính lại độc lập), Telegram, nhật ký lệnh PP6, “Mở sổ & tính lệnh”, không vào lại trong cùng nến; (4) Robot khi gián đoạn, tua bằng đồng hồ giả của Playwright: ẩn rồi mở lại app thì nhắc bù và không nhắc trùng, mất WebSocket vài phút rồi tự kết nối lại thì nhắc bù (lúc mất mạng báo vàng, chưa từng có giá thì báo đỏ khuyên mở bản GitHub Pages, cả tiếng Anh), Telegram báo lỗi rồi hết lỗi, nhắc lại lệnh theo sổ chưa xác nhận. (5) dữ liệu trên máy: sao lưu (tải file) → xóa toàn bộ (bấm hai lần) → khôi phục thay hẳn dữ liệu đang có → sổ, nhắc, nhật ký, cài đặt y nguyên; file không phải bản sao lưu thì không đổi gì; dữ liệu kiểu bản cũ (nhắc CRT, kịch bản theo số phương pháp cũ); mọi khóa lưu bị hỏng vẫn mở được app, báo đúng và giữ bản gốc. Đã thử cài 11 lỗi cố ý (cắt lưới, tiền mặt PP5, mức giá, khối lượng, mắc lưới, số lượng theo sổ, vào lại, lãi theo sàn, sao lưu thiếu sổ, khôi phục không xóa dữ liệu cũ, xóa chỉ một lần bấm): bắt được cả 11. Phần (4) và (5) tìm ra lỗi thật (kết nối lại không nhắc bù; dữ liệu hỏng bị báo nhầm và bị ghi đè), đã sửa. Đổi giao diện có chủ đích làm bài thử hỏng thì sửa bài thử; thêm chức năng có tính số thì thêm mục vào đây.
- `scripts/methods.js` — `loadMethods(html)` trả về `METHODS` của app để chạy thử trong Node; `feedBars(state, bars)` đưa nến vào theo đường O→L→H→C như app; `loadDemo(html)` trả thêm `DEMO`, `demoTrace`, `demoExec`, `demoSig`, `demoGSig`, `demoRes`, `demoAuto` và các bộ tạo giá (`demoGenCRT`, `demoGenGrid`, `gridAuto`, `demoGenDon`, `donAuto`) của video minh hoạ.
- `scripts/kiem_video.js <đường dẫn index.html>` — kiểm video minh hoạ khớp logic: nhật ký sự kiện khi chạy `make` trên nến dựng sẵn phải đúng `DEMO[k].expect`, kịch bản không cần lệnh mà nhật ký không có; nến ẩn `w` không tạo mẫu nào; chế độ “Thông số của tôi”: PP7 phải có đủ mọi tình huống thông số cho phép (mẫu × chiều × màu nến 1) hoặc lý do không thể xảy ra, đủ trường hợp bị loại của từng bộ lọc đang bật, thoát theo thời gian khi giữ lệnh > 0, mỗi chương đã chạy lại bằng `make` (khoảng 2.600 bộ thông số); phương pháp chỉ có bộ tạo giá (PP1–PP6): video Ví dụ = `gen(p)` phải có chữ ký đúng `expect`, và dò nhiều bộ thông số (lưới 840 bộ, PP5 180, PP6 khoảng 3.000) không chương nào dựng hỏng (không dựng được thì phải có lý do trong `G.no`), chú thích, ghi chú, tổng kết không có undefined/NaN. Chạy khoảng 25 giây. Thoát mã 1 nếu lệch.

## Bài học đã rút ra (đừng lặp lại)

- Lưới mua số lượng cố định phải có kiểm tra tiền mặt, thiếu nó lãi bị thổi phồng (+34%/năm thay vì khoảng +21%).
- Thứ hạng ở Tìm kiếm (500 nến H4) gần như không giữ được ở 500 nến kế tiếp (tương quan ≈ 0): đừng trình bày nó như dự báo.
- Bộ tối ưu “Riêng” cho một sản phẩm dễ khớp quá mức; luôn so với bộ chung ở 12 tháng kiểm tra.
- Bỏ lệnh khi chạm giới hạn tổng rủi ro làm giảm lãi gần như hạ rủi ro mỗi lệnh, sụt giảm gần như không bớt.
- Rút gọn chữ xong phải đối chiếu với bản cũ (git) từng ý: không được bỏ quy tắc, giả định, đơn vị, cảnh báo.
- Lọc theo danh sách tên (đồng ổn định…) luôn thiếu mục mới: thêm điều kiện theo dữ liệu (UUSDT, RWUSDUSDT từng lọt vào Tìm kiếm và Phân tích).
- Chạy thử với thiết lập mặc định của từng phương pháp: thông số khởi động (EMA200 vùng H4) có thể dài hơn dữ liệu mặc định, ra 0 lệnh mà không ai biết vì sao.
- Đặt class CSS mới thì `grep` trước: trùng tên class cũ (`.gh`) làm tràn ngang.
- Trần giá trị một lệnh cho Spot ở Danh mục (rủi ro 1%, 6 năm H4, phí 0,1%) không có lợi thế ổn định: trần 25% với 8 sản phẩm lớn +118%/năm so với +101%, nhưng với 8 sản phẩm khác +64% so với +66%; sụt giảm gần như không đổi. Muốn giảm sụt giảm thì hạ rủi ro mỗi lệnh ngang hoặc tốt hơn hạ trần. Luôn thử ở nhóm sản phẩm thứ hai trước khi kết luận.
- Robot có nhiều đường kết nối lại (mở lại app, máy báo có mạng, quá 45 giây không có giá, WebSocket đóng): mọi đường phải xem lại nến 1 phút đã lỡ trước khi mở WebSocket. Đường WebSocket đóng → `again()` từng bỏ bước này nên giá chạm mức lúc mất kết nối bị bỏ sót.
- Bài thử phải được thử lại bằng lỗi cố ý (sửa một dòng trong bản sao `index.html`): bài thử luôn đạt chưa chắc đã kiểm được gì. Lần đầu, lỗi bỏ giới hạn tiền mặt PP5 lọt qua vì đường giá thử không bao giờ làm cạn tiền mặt. Khi số mong đợi lệch, tính lại tay trước khi kết luận app sai (lần đầu chính bài thử nhầm giá khớp).
- Dữ liệu lưu không đọc được có hai nguyên nhân khác nhau: trình duyệt chặn lưu (`localStorage` báo lỗi) và dữ liệu hỏng (không phải JSON). Báo đúng nguyên nhân, và giữ bản gốc trước khi lần lưu kế tiếp ghi đè. Bài thử khôi phục phải có dữ liệu khác trên máy trước khi khôi phục, không thì không phân biệt được “thay hẳn” với “trộn”.
- Ý tưởng mẫu nến của người dùng (PP7 mới, 12/2026): tách kết quả theo từng mẫu và từng chiều trước khi kết luận. Quét râu (đảo chiều) không có lợi thế ở mọi bộ thông số, còn phá vỡ có lãi nhỏ khi có lọc; chiều mua/bán đổi chỗ giữa trong mẫu và 12 tháng cuối nên “cả hai chiều” mới ổn định. So sánh với PP6 ở mức tài khoản (lãi/năm, sụt giảm) chứ không chỉ R mỗi lệnh.
- Chọn bộ thông số theo R trung bình mỗi lệnh thiên về bộ lọc rất chặt (ít lệnh) và nằm ở mép vùng thử, rồi hỏng ở 12 tháng cuối (PP7: thân nến 1 ≥ 1,5 ATR, chốt 6R). Xếp theo tổng R hoặc chạy ở mức tài khoản (lãi/năm, sụt giảm) và luôn mở rộng vùng thử khi bộ tốt nhất nằm ở mép. Phương pháp cho phép lệnh chồng nhau thì phải xem sụt giảm tài khoản, không chỉ R mỗi lệnh.
