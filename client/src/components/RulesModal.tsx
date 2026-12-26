import { X } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';

export function RulesModal() {
  const open = useGameStore((s) => s.rulesOpen);
  const setOpen = useGameStore((s) => s.setRulesOpen);
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3"
      onClick={() => setOpen(false)}
    >
      <div
        className="animate-zw-pop flex max-h-[88vh] w-full max-w-2xl flex-col rounded-3xl border-2 border-wood-300 bg-wood-50 shadow-card-lift"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-wood-200 px-5 py-3">
          <h2 className="font-display text-xl font-extrabold text-wood-900">
            Luật Chơi Zoowood 1v1 & Phím Tắt
          </h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg p-1 text-wood-600 hover:bg-wood-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="zw-scroll space-y-3 overflow-y-auto px-5 py-4 text-xs leading-relaxed text-wood-800">
          <section className="rounded-2xl border border-wood-200 bg-white p-3">
            <h3 className="mb-1 font-display text-sm font-extrabold text-emerald-700">
              1. Mỗi lượt chọn 1 trong 2 hành động
            </h3>
            <ul className="list-disc space-y-1 pl-4">
              <li>
                <b>Rút bài (Reload):</b> Rút 1 lá Chăm Sóc. Giới hạn tay mặc định <b>9 lá</b> (11 nếu có Lều Khám Phá). Rút trúng <b>Bánh Thưởng May Mắn</b> sẽ tự bỏ và rút ngay 2 lá mới!
              </li>
              <li>
                <b>Tương tác Sở Thú (Capture):</b> Chọn 1–6 lá hợp lệ và 1 lá mục tiêu trên sân. Đánh bao nhiêu lá thì tung bấy nhiêu xúc xắc đặc biệt <b>[1, 2, 2, 3, 3, 4]</b>.
              </li>
            </ul>
          </section>

          <section className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="rounded-2xl border border-orange-200 bg-orange-50 p-2.5">
              <div className="font-extrabold text-orange-800">Cho Ăn (Sảnh)</div>
              <p className="mt-0.5 text-[11px]">Số liên tiếp, không cần cùng màu. VD: 4-5-6.</p>
            </div>
            <div className="rounded-2xl border border-sky-200 bg-sky-50 p-2.5">
              <div className="font-extrabold text-sky-800">Chơi Đùa (Bộ)</div>
              <p className="mt-0.5 text-[11px]">Cùng một con số, không cần cùng màu. VD: 7-7-7.</p>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-2.5">
              <div className="font-extrabold text-emerald-800">Huấn Luyện (Đồng chất)</div>
              <p className="mt-0.5 text-[11px]">Cùng màu sắc, không cần số liên tiếp.</p>
            </div>
          </section>

          <section className="rounded-2xl border border-wood-200 bg-white p-3">
            <h3 className="mb-1 font-display text-sm font-extrabold text-amber-700">
              2. Thành công / Thất bại & Trang Bị 1 lần
            </h3>
            <ul className="list-disc space-y-1 pl-4">
              <li><b>Thành công (Tổng ≥ Ngưỡng):</b> Bỏ toàn bộ bài đã đánh, thu phục thú/trang bị, lật lá mới bù vào sân.</li>
              <li><b>Thất bại (Tổng &lt; Ngưỡng):</b> Chỉ phải bỏ <b>1 lá</b> trong số bài đã đánh, thu hồi các lá còn lại (hoặc dùng <b>Xuồng Cứu Hộ</b> để giữ hết bài và rút bù 1 lá).</li>
              <li>Trước khi chốt kết quả có thể dùng <b>Bí Ngô May Mắn</b> (tung lại tối đa 2 viên) hoặc <b>Chậu Mật Hoa</b> (+2 điểm). <b>Dưa Hấu Giải Nhiệt</b> dùng trong lượt chính để rút 2 lá không mất lượt.</li>
            </ul>
          </section>

          <section className="rounded-2xl border border-wood-200 bg-white p-3">
            <h3 className="mb-1 font-display text-sm font-extrabold text-purple-700">
              3. Kết thúc & Tính điểm
            </h3>
            <p>
              Ván đấu kết thúc ngay khi <b>cả 2 Linh Vật Huyền Thoại</b> (Kỳ Lân Ánh Sáng 6 VP & Rồng Ngọc 7 VP) bị thu phục, hoặc khi Bộ bài Chăm Sóc cạn lần thứ 2.
              Người nhiều Động Vật (gồm Linh Vật) nhất được <b>+3 VP</b> (bằng nhau thì cả 2 được <b>+2 VP</b>).
            </p>
          </section>

          <section className="rounded-2xl border border-wood-200 bg-wood-100 p-3">
            <h3 className="mb-1.5 font-display text-sm font-extrabold text-wood-900">
              4. Phím tắt thao tác nhanh
            </h3>
            <div className="grid grid-cols-2 gap-1.5 text-[11px] font-bold">
              <div><kbd className="rounded bg-white px-1.5 py-0.5 shadow-sm">Space</kbd> Tung / Xác nhận / Rút bài</div>
              <div><kbd className="rounded bg-white px-1.5 py-0.5 shadow-sm">Esc</kbd> Đóng cửa sổ / Bỏ chọn bài</div>
              <div><kbd className="rounded bg-white px-1.5 py-0.5 shadow-sm">S</kbd> Đổi xếp bài (Màu / Số)</div>
              <div><kbd className="rounded bg-white px-1.5 py-0.5 shadow-sm">M</kbd> Bật / Tắt nhạc nền</div>
              <div><kbd className="rounded bg-white px-1.5 py-0.5 shadow-sm">N</kbd> Chuyển bài Nhạc Tết kế</div>
              <div><kbd className="rounded bg-white px-1.5 py-0.5 shadow-sm">F</kbd> Toàn màn hình</div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
