import { X } from 'lucide-react';

export function RulesModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
      <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl bg-white border border-emerald-200 shadow-2xl p-5 text-slate-800">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-black text-emerald-800">Luật Chơi ZOOWOOD 3D (1v1)</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3 text-xs leading-relaxed">
          <section className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
            <h3 className="font-extrabold text-emerald-900 mb-1">1. Bộ Xúc Xắc & Bài Chăm Sóc</h3>
            <ul className="list-disc pl-4 space-y-0.5">
              <li>6 xúc xắc đặc biệt với các mặt: <strong>[1, 2, 2, 3, 3, 4]</strong> (trung bình 2.5).</li>
              <li>Bộ Chăm Sóc gồm 60 lá số (5 màu × 1–12) và 4 lá <strong>Bánh Thưởng May Mắn</strong> (rút trúng tự bỏ và rút ngay 2 lá mới).</li>
              <li>Giới hạn tay bài: <strong>9 lá</strong> (tăng lên <strong>11 lá</strong> nếu có Lều Khám Phá).</li>
            </ul>
          </section>

          <section className="rounded-xl bg-amber-50 border border-amber-200 p-3">
            <h3 className="font-extrabold text-amber-900 mb-1">2. Mỗi Lượt Chọn 1 Trong 2 Hành Động</h3>
            <ul className="list-disc pl-4 space-y-0.5">
              <li><strong>Rút Bài:</strong> Rút 1 lá Chăm Sóc từ bộ bài (nếu đầy tay thì bỏ 1 lá trước).</li>
              <li><strong>Tương Tác Sở Thú:</strong> Chọn 1–6 lá hợp lệ và 1 trong 5 lá mở giữa sân để tung số xúc xắc tương ứng:</li>
              <li className="ml-3">🥕 <strong>Cho Ăn (Sảnh):</strong> Các số liên tiếp (không phân biệt màu).</li>
              <li className="ml-3">🎈 <strong>Chơi Đùa (Cùng Số):</strong> Các lá có cùng con số.</li>
              <li className="ml-3">✨ <strong>Huấn Luyện (Đồng Chất):</strong> Các lá cùng một màu.</li>
              <li className="ml-3">Đánh <strong>1 lá lẻ</strong> luôn hợp lệ cho cả 3 cách tiếp cận.</li>
            </ul>
          </section>

          <section className="rounded-xl bg-sky-50 border border-sky-200 p-3">
            <h3 className="font-extrabold text-sky-900 mb-1">3. Kết Quả, Trang Bị & Kết Thúc</h3>
            <ul className="list-disc pl-4 space-y-0.5">
              <li><strong>Thành công (Tổng ≥ Ngưỡng):</strong> Bỏ toàn bộ lá vừa đánh, thu phục thú vào chuồng (hoặc trang bị).</li>
              <li><strong>Trượt (Tổng &lt; Ngưỡng):</strong> Bỏ 1 lá tuỳ chọn, thu hồi các lá còn lại (hoặc dùng Xuồng Cứu Hộ để không mất bài &amp; rút bù 1 lá).</li>
              <li>Ván đấu kết thúc khi <strong>cả 2 Linh Vật Huyền Thoại</strong> (Kỳ Lân &amp; Rồng Ngọc) bị thu phục, hoặc Bộ Chăm Sóc cạn <strong>lần thứ 2</strong>.</li>
              <li><strong>Thưởng Chăm Thú Xuất Sắc:</strong> Nhiều thú nhất +3 VP (hòa số thú thì cả 2 +2 VP).</li>
            </ul>
          </section>

          <section className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <h3 className="font-extrabold text-slate-900 mb-1">4. Phím Tắt Nhanh</h3>
            <div className="grid grid-cols-2 gap-1.5 font-semibold text-slate-700">
              <span><kbd className="px-1.5 py-0.5 bg-white border rounded">Space</kbd> Hành động chính</span>
              <span><kbd className="px-1.5 py-0.5 bg-white border rounded">Esc</kbd> Đóng / Bỏ chọn bài</span>
              <span><kbd className="px-1.5 py-0.5 bg-white border rounded">M</kbd> Bật/Tắt nhạc nền</span>
              <span><kbd className="px-1.5 py-0.5 bg-white border rounded">N</kbd> Bài Nhạc Tết khác</span>
              <span><kbd className="px-1.5 py-0.5 bg-white border rounded">S</kbd> Sắp xếp bài (Màu/Số)</span>
              <span><kbd className="px-1.5 py-0.5 bg-white border rounded">C</kbd> Đổi góc Camera 3D</span>
              <span><kbd className="px-1.5 py-0.5 bg-white border rounded">F</kbd> Toàn màn hình</span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
