import React from 'react';
import {
  BambooNoodleIcon,
  CarvedCorner,
  HeritageCoinSealIcon,
  RedSealStamp,
  ShallotFlameIcon,
  SnakeheadFishIcon,
} from './CraftIcons';

export function AboutUs() {
  const highlights = [
    {
      num: '01',
      icon: <ShallotFlameIcon className="w-9 h-9 text-[#9A5B13] dark:text-[#E3B463]" />,
      title: 'Hương Vị Củ Nén Đặc Trưng',
      desc: 'Sử dụng Củ Nén (Hành tăm) - loại củ gia vị độc quyền của mảnh đất miền Trung đầy nắng gió, phi thơm vàng ruộm khử tanh tuyệt hảo cho cá lóc đồng.'
    },
    {
      num: '02',
      icon: <SnakeheadFishIcon className="w-9 h-9 text-[#9A5B13] dark:text-[#E3B463]" />,
      title: 'Cá Lóc Đồng Sạch Sẽ',
      desc: 'Cá lóc được tuyển chọn kỹ lưỡng, lóc phi lê luộc gỡ xương tỉ mỉ. Phần xương và đầu cá dùng hầm nước cốt súp thanh ngọt đậm vị thơm quyến rũ.'
    },
    {
      num: '03',
      icon: <BambooNoodleIcon className="w-9 h-9 text-[#9A5B13] dark:text-[#E3B463]" />,
      title: 'Lựa Chọn Sợi Bánh Độc Bản',
      desc: 'Khách hàng có thể linh hoạt chọn Sợi Bột Gạo mềm mại thanh tao hoặc Sợi Bột Lọc dai dai ngọt bùi tự nhiên được nhào nặn quết tay mới mỗi sáng.'
    },
    {
      num: '04',
      icon: <HeritageCoinSealIcon className="w-9 h-9 text-[#9A5B13] dark:text-[#E3B463]" />,
      title: 'Tự hào Thương hiệu Việt',
      desc: 'Giữ trọn công thức nấu gia truyền từ năm 1998, kết hợp dịch vụ giao hàng thông minh, tiện ích thanh toán điện tử thời thượng.'
    }
  ];

  const stats = [
    { value: '1998', label: 'Năm thành lập', sub: 'Khởi nghiệp tại miền Trung' },
    { value: '20+', label: 'Món ăn đặc sắc', sub: 'Bánh canh, topping & đồ uống' },
    { value: '5.000+', label: 'Khách hàng thân thiết', sub: 'Tin yêu qua nhiều thế hệ' },
    { value: '15+', label: 'Nhân viên tận tâm', sub: 'Bếp truyền thống & giao nóng' }
  ];

  return (
    <section id="about-section" className="py-10 text-[#3B2518] dark:text-[#EADBC7]">
      {/* Tiêu đề chương kiểu bia ký truyền thống */}
      <div className="text-center max-w-3xl mx-auto mb-10">
        <div className="inline-flex items-center gap-3 text-[#9A5B13] dark:text-[#E3B463] font-mono text-xs uppercase tracking-[0.25em] font-bold">
          <span className="w-8 h-px bg-[#B8925A]" aria-hidden="true" />
          <span>Bánh canh cá lóc miền trung</span>
          <span className="w-8 h-px bg-[#B8925A]" aria-hidden="true" />
        </div>
        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-bold text-[#2B170E] dark:text-[#FAF3E6] mt-3 leading-snug">
          Hành Trình Gửi Gắm Tình Quê Qua Từng Tô Bánh Canh Sóng Sánh
        </h2>
      </div>

      {/* Bố cục trang sách gia truyền: Ảnh bếp củi + Câu chuyện (trái) & 4 Tôn chỉ kẻ nét mộc (phải) */}
      <div className="bg-[#FDF8EF] dark:bg-[#1E120C] border border-[#D4BC96] dark:border-[#3A2419] rounded-xl overflow-hidden shadow-xs">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Cột trái: Ảnh bếp truyền thống + Câu chuyện */}
          <div className="lg:col-span-5 p-6 sm:p-8 lg:border-r border-b lg:border-b-0 border-[#DECBA9] dark:border-[#3A2419] flex flex-col justify-between gap-6">
            <div>
              <div className="relative p-1.5 bg-[#2A1810] rounded-lg border border-[#C88A2E]/50 mb-6">
                <div className="aspect-[16/10] overflow-hidden rounded-[4px]">
                  <img
                    src="/assets/heritage-kitchen.jpg"
                    alt="Bếp nấu nước dùng xương cá và sợi bánh canh thủ công mỗi sáng"
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              <div className="flex items-start justify-between gap-3 mb-4">
                <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#2B170E] dark:text-[#FAF3E6] leading-snug">
                  Bảo tồn cốt cách hương vị truyền thống
                </h3>
                <RedSealStamp text="BẾP MỘC" year="HUẾ" className="shrink-0" />
              </div>

              <p className="text-sm text-[#4A3224] dark:text-[#D8C5AF] mb-4 leading-relaxed">
                Chúng tôi sinh ra từ miền di sản Trung bộ đầy nắng gió, nơi bàn tay của người mẹ gom từng hạt gạo sạch thơm lừng xay nhào nặn sợi, nấu bát canh nực nồng ấm áp xoa dịu cái se lạnh chiều mưa.
              </p>
              <p className="text-sm text-[#4A3224] dark:text-[#D8C5AF] leading-relaxed">
                Thương hiệu <strong className="text-[#2B170E] dark:text-[#FAF3E6]">Bánh Canh Cá Lóc Miền Trung</strong> mang trọn tâm huyết gìn giữ nguồn nguyên liệu tinh khôi: củ nén thanh nồng, ớt bột cay cay nồng đượm, sả sấy tơi, chả cua chính thống xứ Huế cùng dĩa tóp mỡ giòn rụm bùi béo.
              </p>
            </div>

            <blockquote className="bg-[#F4EBDC] dark:bg-[#150C08] px-5 py-4 border-l-4 border-[#A82A1D] text-sm font-serif italic text-[#4A3224] dark:text-[#DFCBB2] leading-relaxed">
              "Nhìn khói bốc lên nghi ngút, húp muỗng súp nóng rực vị củ nén nồng nàn cay rát đầu lưỡi... Ấy là lúc hương vị quê hương đánh thức giác quan."
            </blockquote>
          </div>

          {/* Cột phải: Bảng khắc 4 tôn chỉ nghề — dạng sổ mục lục kẻ chỉ mảnh, KHÔNG card AI */}
          <div className="lg:col-span-7 divide-y divide-[#E2D3B7] dark:divide-[#3A2419] flex flex-col justify-center">
            {highlights.map((item) => (
              <div
                key={item.num}
                className="p-6 sm:px-8 sm:py-6 flex items-start gap-5 hover:bg-[#F7EFE0]/70 dark:hover:bg-[#26160F]/60 transition-colors"
              >
                <div className="shrink-0 flex flex-col items-center gap-1.5 pt-0.5">
                  <span className="font-mono text-[11px] font-bold tracking-widest text-[#A82A1D] dark:text-[#E3B463]">
                    {item.num}
                  </span>
                  <div className="w-12 h-12 flex items-center justify-center border border-[#C9A472]/60 dark:border-[#C88A2E]/40 rounded-lg bg-[#F5EBDA] dark:bg-[#24140D]">
                    {item.icon}
                  </div>
                </div>
                <div className="min-w-0">
                  <h3 className="font-serif font-bold text-[#2B170E] dark:text-[#FAF3E6] text-lg mb-1.5">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#5C4332] dark:text-[#C8B49D] leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bảng gỗ gụ khắc dấu ấn thời gian — 1 tấm gỗ nguyên khối thay cho 4 hộp xám */}
      <div className="mt-8 surface-wood-dark frame-wood-brass relative rounded-xl border-2 border-[#C88A2E]/45 px-6 py-8 sm:px-10">
        <CarvedCorner className="w-5 h-5 text-[#D4A55A]/65 absolute top-2.5 left-2.5 pointer-events-none" />
        <CarvedCorner className="w-5 h-5 text-[#D4A55A]/65 absolute top-2.5 right-2.5 rotate-90 pointer-events-none" />
        <CarvedCorner className="w-5 h-5 text-[#D4A55A]/65 absolute bottom-2.5 right-2.5 rotate-180 pointer-events-none" />
        <CarvedCorner className="w-5 h-5 text-[#D4A55A]/65 absolute bottom-2.5 left-2.5 -rotate-90 pointer-events-none" />

        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#D4A55A]/25">
          {stats.map((stat, idx) => (
            <div key={idx} className="py-4 lg:py-1 px-4 text-center">
              <div className="font-serif text-3xl sm:text-4xl font-bold text-[#E3B463] tracking-tight">
                {stat.value}
              </div>
              <div className="text-sm font-semibold text-[#FAF3E6] mt-1.5">{stat.label}</div>
              <div className="text-[11px] text-[#DFCBB2]/75 mt-0.5">{stat.sub}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
