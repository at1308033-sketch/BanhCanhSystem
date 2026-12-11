import React from 'react';
import { Clock, MapPin, Phone, UtensilsCrossed } from 'lucide-react';
import {
  BambooNoodleIcon,
  BambooSprigDecor,
  CarvedCorner,
  CloudDividerDecor,
  HeritageCoinSealIcon,
  RedSealStamp,
  ShallotFlameIcon,
  SnakeheadFishIcon,
} from './CraftIcons';
import { WoodReveal } from './MotionPrimitives';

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

  const diningSpaces = [
    {
      zone: 'Khu A · Trong Nhà',
      tables: 'Bàn A01 – A04',
      desc: 'Bàn gỗ gụ mộc mát mẻ, gần gian bếp thơm mùi củ nén phi nóng.'
    },
    {
      zone: 'Khu B · Sân Vườn',
      tables: 'Bàn B01 – B04',
      desc: 'Thoáng gió trời, thích hợp đi nhóm bạn hoặc gia đình 4–6 người.'
    },
    {
      zone: 'Phòng VIP · Máy Lạnh',
      tables: 'Phòng VIP01 (8 chỗ)',
      desc: 'Không gian riêng tư yên tĩnh tiếp khách, đặt trước trực tuyến.'
    }
  ];

  return (
    <section id="about-section" className="py-10 text-[#3B2518] dark:text-[#EADBC7] relative">
      {/* Tiêu đề chương kèm hoa văn mây lành */}
      <WoodReveal className="text-center max-w-4xl mx-auto mb-10">
        <CloudDividerDecor label="Bánh canh cá lóc miền trung" className="mb-3" />
        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-bold text-[#2B170E] dark:text-[#FAF3E6] leading-snug">
          Hành Trình Gửi Gắm Tình Quê Qua Từng Tô Bánh Canh Sóng Sánh
        </h2>
      </WoodReveal>

      {/* Bố cục trang sách gia truyền: Ảnh bếp củi + Câu chuyện (trái) & 4 Tôn chỉ kẻ nét mộc (phải) */}
      <WoodReveal delay={0.08}>
        <div className="relative bg-[#FDF8EF] dark:bg-[#1E120C] border border-[#D4BC96] dark:border-[#3A2419] rounded-xl overflow-hidden shadow-xs">
          {/* Nhánh trúc thủy mặc trang trí góc phải dưới */}
          <BambooSprigDecor className="w-32 h-32 text-[#8C5A32]/12 dark:text-[#E3B463]/10 absolute bottom-0 right-0 pointer-events-none" />

          <div className="grid grid-cols-1 lg:grid-cols-12 relative z-10">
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

            {/* Cột phải: Sổ mục lục 4 tôn chỉ bếp (kẻ chỉ mảnh, không card AI) */}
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
      </WoodReveal>

      {/* Bảng gỗ gụ mời ghé quán & không gian bàn ăn thực tế — THAY HẲN dải số liệu AI cũ */}
      <WoodReveal delay={0.14}>
        <div className="mt-8 surface-wood-dark frame-wood-brass relative rounded-xl border-2 border-[#C88A2E]/45 px-6 py-7 sm:px-10 sm:py-8 text-[#FAF3E6]">
          <CarvedCorner className="w-5 h-5 text-[#D4A55A]/65 absolute top-2.5 left-2.5 pointer-events-none" />
          <CarvedCorner className="w-5 h-5 text-[#D4A55A]/65 absolute top-2.5 right-2.5 rotate-90 pointer-events-none" />
          <CarvedCorner className="w-5 h-5 text-[#D4A55A]/65 absolute bottom-2.5 right-2.5 rotate-180 pointer-events-none" />
          <CarvedCorner className="w-5 h-5 text-[#D4A55A]/65 absolute bottom-2.5 left-2.5 -rotate-90 pointer-events-none" />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-4 space-y-2 lg:border-r lg:border-[#D4A55A]/25 lg:pr-6">
              <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#E3B463] font-bold block">
                Mời bạn ghé dùng nóng
              </span>
              <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#FAF3E6]">
                Không Gian Quán Gỗ Thủ Đức
              </h3>
              <div className="space-y-1.5 pt-1 text-xs text-[#DFCBB2]/90">
                <p className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-[#E3B463] shrink-0" aria-hidden="true" />
                  01 Võ Văn Ngân, TP. Thủ Đức
                </p>
                <p className="flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-[#E3B463] shrink-0" aria-hidden="true" />
                  Phục vụ 06:30 – 21:30 hằng ngày
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-[#E3B463] shrink-0" aria-hidden="true" />
                  Đặt bàn nhanh: 0905 112 233
                </p>
              </div>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#D4A55A]/25">
              {diningSpaces.map((space) => (
                <div key={space.zone} className="py-3 sm:py-0 sm:px-5 first:sm:pl-0 last:sm:pr-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[#E3B463] font-bold">
                    <UtensilsCrossed className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{space.zone}</span>
                  </div>
                  <p className="font-sans text-base font-bold tracking-tight text-[#FAF3E6] mt-1">{space.tables}</p>
                  <p className="text-xs text-[#DFCBB2]/80 mt-1 leading-relaxed">{space.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </WoodReveal>
    </section>
  );
}
