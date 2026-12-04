#!/usr/bin/env bash
# Chạy mọi bài kiểm tra của Trading Lab một lần (khoảng 4–5 phút), dùng ở bước kiểm tra hồi quy trước khi đăng:
#   ra_soat.js       giao diện 5 tab (390/320 px), tiếng Anh/Trung chưa dịch, giao diện Sáng, lỗi JS
#   thu_chuc_nang.js Gộp lệnh, Robot (cả khi gián đoạn), sao lưu/khôi phục, dữ liệu cũ và dữ liệu hỏng
#   thu_lab.js       tab Lab: số trên màn hình khớp code phương pháp, cháy, từng nến, bấm tay, bộ thông số, lưu so sánh, nến Binance
#   thu_gia.js       số của tab Giá (Sức mạnh xu hướng, Tương quan) và chế độ Phân tích
#   doi_chieu_so.js  số của Tối ưu, Tìm kiếm, Danh mục khớp Lab (cùng nến, cùng thông số); Danh mục và Tối ưu chạy trong app
#   kiem_video.js    video minh hoạ khớp logic của cả 7 phương pháp
#   doi_chieu_robot.js Robot nhắc PP6 (nhắc bù 3,5 ngày nến 1 phút) ra đúng chuỗi vào/thoát/dời cắt lỗ của PP6 trong Lab
# Dùng: bash kiem_tra_het.sh [index.html] [thư_mục_ảnh]   → thoát mã 1 nếu có bài nào sai
D="$(cd "$(dirname "$0")" && pwd)"
HTML="$(realpath "${1:-index.html}")"
ANH="${2:-$(mktemp -d)/ra_soat_anh}"
LOG="$(mktemp -d)"
sai=0
chay(){ # tên, lệnh…
  local ten="$1";shift
  if "$@" >"$LOG/$ten.txt" 2>&1; then echo "✓ $ten · $(tail -n 1 "$LOG/$ten.txt")"
  else sai=1;echo "✗ $ten";grep -E "^✗|CẦN XEM|^LỖI JS:|Error|lệch" "$LOG/$ten.txt" | head -20 | sed 's/^/    /';echo "    (toàn bộ: $LOG/$ten.txt)";fi
}
chay ra_soat       node "$D/ra_soat.js" "$HTML" "$ANH"
chay thu_chuc_nang node "$D/thu_chuc_nang.js" "$HTML"
chay thu_lab       node "$D/thu_lab.js" "$HTML"
chay thu_gia       node "$D/thu_gia.js" "$HTML"
chay doi_chieu_so  node "$D/doi_chieu_so.js" "$HTML"
chay kiem_video    node "$D/kiem_video.js" "$HTML"
chay doi_chieu_robot node "$D/doi_chieu_robot.js" "$HTML"
echo "Ảnh giao diện: $ANH"
if [ $sai = 0 ]; then echo "TẤT CẢ ĐẠT"; else echo "CÓ BÀI SAI: chưa được đăng"; exit 1; fi
