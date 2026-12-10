import React from 'react';
import { CarvedCorner, RedSealStamp } from './CraftIcons';

interface HeroProps {
  onOrderNow: () => void;
}

export function Hero({ onOrderNow }: HeroProps) {
  return (
    <section
      aria-label="Giới thiệu Bánh Canh Cá Lóc Miền Trung"
      className="surface-wood-dark frame-wood-brass relative overflow-hidden rounded-xl border-2 border-[#C88A2E]/45 px-6 py-8 sm:px-10 sm:py-11 lg:px-14 lg:py-12 my-2 text-[#FAF3E6]"
    >
      {/* Hoa văn góc khung gỗ chạm khắc 4 góc */}
      <CarvedCorner className="w-6 h-6 text-[#D4A55A]/70 absolute top-3 left-3 pointer-events-none" />
      <CarvedCorner className="w-6 h-6 text-[#D4A55A]/70 absolute top-3 right-3 rotate-90 pointer-events-none" />
      <CarvedCorner className="w-6 h-6 text-[#D4A55A]/70 absolute bottom-3 right-3 rotate-180 pointer-events-none" />
      <CarvedCorner className="w-6 h-6 text-[#D4A55A]/70 absolute bottom-3 left-3 -rotate-90 pointer-events-none" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center relative z-10">
        {/* Cột trái: Bảng hiệu chữ chạm đồng & mộc triện đỏ */}
        <div className="lg:col-span-7 space-y-6">
          <div className="flex flex-wrap items-center gap-4">
            <RedSealStamp text="GIA TRUYỀN" year="1998" className="bg-[#FAF3E6]/95 shadow-sm" />
            <div className="space-y-0.5">
              <p className="text-[11px] font-mono font-bold uppercase tracking-[0.22em] text-[#E3B463]">
                Đặc sản Quảng Trị • Nấu mới mỗi sáng
              </p>
              <p className="text-xs text-[#DFCBB2]/85">
                Đặt món online giao nóng • Tự đến quán lấy • Ăn tại bàn gỗ A01–VIP01
              </p>
            </div>
          </div>

          <h1 className="text-3xl sm:text-4xl xl:text-[46px] font-serif font-bold text-[#FAF3E6] leading-[1.18] tracking-tight">
            Thưởng thức hương vị bánh canh cá lóc chuẩn vị Trung béo bùi đậm vị!
          </h1>

          <p className="text-sm sm:text-base text-[#E7D7C1]/90 max-w-2xl leading-relaxed border-l-2 border-[#C88A2E]/60 pl-4">
            Từng sợi bánh canh tinh bột gạo sạch mộc mạc và bột lọc dai dai hòa quyện vào nước dùng ngọt lịm ngọt mát hầm liên tục 8 tiếng từ xương cá lóc nguyên chất. Đậm vị nén nướng thơm cay đặc trưng!
          </p>

          <div className="flex flex-wrap items-center gap-3.5 pt-1">
            <button
              type="button"
              onClick={onOrderNow}
              className="inline-flex items-center gap-2.5 bg-[#A82A1D] hover:bg-[#8E2015] text-[#FAF3E6] px-6 py-3.5 rounded-lg font-bold text-sm border border-[#E3B463]/50 shadow-md transition-colors cursor-pointer"
            >
              <span>Đặt món ngay giảm 20%</span>
              <span aria-hidden="true" className="text-[#E3B463]">→</span>
            </button>
            <a
              href="#about-section"
              className="inline-flex items-center justify-center bg-[#1A0D07]/50 hover:bg-[#E3B463]/15 border border-[#D4A55A]/60 text-[#F5E6CC] px-6 py-3.5 rounded-lg font-semibold text-sm transition-colors"
            >
              Tìm hiểu bí quyết truyền nghề
            </a>
          </div>

          {/* Dải số liệu khắc nét mảnh kiểu bảng hiệu quán — KHÔNG hộp card AI */}
          <div className="pt-5 border-t border-[#D4A55A]/25 grid grid-cols-3 gap-4 max-w-xl">
            <div className="pr-3">
              <strong className="block font-serif text-2xl sm:text-3xl font-bold text-[#E3B463] leading-none">
                20+
              </strong>
              <span className="text-xs text-[#DFCBB2]/85 mt-1.5 block tracking-wide">Món ngon</span>
            </div>
            <div className="border-l border-[#D4A55A]/30 pl-4 pr-3">
              <strong className="block font-serif text-2xl sm:text-3xl font-bold text-[#E3B463] leading-none">
                5.000+
              </strong>
              <span className="text-xs text-[#DFCBB2]/85 mt-1.5 block tracking-wide">Khách hàng</span>
            </div>
            <div className="border-l border-[#D4A55A]/30 pl-4">
              <strong className="block font-serif text-2xl sm:text-3xl font-bold text-[#E3B463] leading-none">
                25 Năm
              </strong>
              <span className="text-xs text-[#DFCBB2]/85 mt-1.5 block tracking-wide">Kinh nghiệm</span>
            </div>
          </div>
        </div>

        {/* Cột phải: Khung tranh ảnh tô bánh canh trên bàn gỗ thật */}
        <div className="lg:col-span-5">
          <div className="relative p-2 bg-[#1A0D07]/70 border border-[#D4A55A]/55 rounded-lg shadow-2xl">
            <div className="relative aspect-[4/3] overflow-hidden rounded-[4px] border border-[#D4A55A]/30">
              <img
                src="/assets/hero-banh-canh.jpg"
                alt="Tô Bánh Canh Cá Lóc Đặc Biệt nóng hổi trên bàn gỗ truyền thống"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#190C06]/85 via-transparent to-transparent" />

              {/* Dải ruy-băng đỏ mộc góc trên */}
              <div className="absolute top-3 left-3 bg-[#A82A1D] text-[#FAF3E6] text-[11px] font-bold tracking-wider uppercase px-3 py-1 rounded-[3px] border border-[#E3B463]/60 shadow">
                Miễn phí giao hàng
              </div>

              {/* Biển tên món ăn dưới chân ảnh */}
              <div className="absolute bottom-0 inset-x-0 px-4 py-3.5 flex items-end justify-between gap-3">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#E3B463] block">
                    Tô Đặc Biệt Nổi Tiếng
                  </span>
                  <p className="font-serif font-bold text-lg text-[#FAF3E6] leading-snug">
                    Bánh Canh Cá Lóc Củ Nén
                  </p>
                </div>
                <span className="text-xs font-mono text-[#F5E6CC] bg-[#1A0D07]/80 border border-[#D4A55A]/45 px-2.5 py-1 rounded-[4px] shrink-0">
                  Từ 45.000đ
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
