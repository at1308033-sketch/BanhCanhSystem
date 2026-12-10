import React from 'react';
import { ArrowRight, Award, Clock, Flame, MapPin, Truck, Users, UtensilsCrossed } from 'lucide-react';

interface HeroProps {
  onOrderNow: () => void;
}

const HERO_DISH_IMAGE =
  'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&q=85&w=1200';

export function Hero({ onOrderNow }: HeroProps) {
  return (
    <section
      aria-label="Giới thiệu Bánh Canh Cá Lóc Miền Trung"
      className="bg-[#F3EFE6] dark:bg-[#231917] rounded-3xl p-6 sm:p-8 lg:p-10 relative overflow-hidden shrink-0 border border-[#E5E1D8] dark:border-[#2D2321] my-4 transition-colors duration-300"
    >
      {/* Top-right delivery tag */}
      <div className="inline-flex sm:absolute sm:top-0 sm:right-0 items-center gap-1.5 bg-[#D97706] text-white text-xs font-bold px-4 py-1.5 rounded-full sm:rounded-none sm:rounded-bl-2xl sm:rounded-tr-3xl mb-4 sm:mb-0 z-20">
        <Truck className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Miễn phí giao hàng</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center relative z-10">
        {/* Left editorial copy */}
        <div className="lg:col-span-7 space-y-5">
          <div className="inline-flex items-center gap-2 bg-white dark:bg-[#1C1311] px-3.5 py-1.5 rounded-full text-xs font-bold text-[#B45309] dark:text-[#F59E0B] tracking-wide border border-[#E5E1D8] dark:border-[#332522]">
            <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>ĐẶC SẢN MIỀN TRUNG - ĐĂNG KÝ MỚI NHẬN QUÀ TO</span>
          </div>

          <h1 className="text-3xl sm:text-4xl xl:text-5xl font-serif font-black text-[#2D241E] dark:text-[#FAF8F5] leading-[1.15] tracking-tight">
            Thưởng thức hương vị bánh canh cá lóc chuẩn vị Trung béo bùi đậm vị!
          </h1>

          <p className="text-sm sm:text-base text-[#52453C] dark:text-[#D5C9BC] max-w-2xl leading-relaxed">
            Từng sợi bánh canh tinh bột gạo sạch mộc mạc và bột lọc dai dai hòa quyện vào nước dùng ngọt lịm ngọt mát hầm liên tục 8 tiếng từ xương cá lóc nguyên chất. Đậm vị nén nướng thơm cay đặc trưng!
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onOrderNow}
              className="inline-flex items-center gap-2 bg-[#2D241E] dark:bg-[#FAF8F5] text-white dark:text-[#2D241E] px-6 py-3.5 rounded-xl font-bold text-sm hover:bg-[#3E2F26] dark:hover:bg-[#EAE3D2] transition-colors cursor-pointer"
            >
              <span>Đặt món ngay giảm 20%</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <a
              href="#about-section"
              className="inline-flex items-center justify-center bg-white dark:bg-[#1C1311] border border-[#DDD5C8] dark:border-[#332522] text-[#2D241E] dark:text-[#FAF8F5] px-6 py-3.5 rounded-xl font-bold text-sm hover:border-[#D97706] hover:text-[#B45309] dark:hover:text-[#F59E0B] transition-colors"
            >
              Tìm hiểu bí quyết truyền nghề
            </a>
          </div>

          {/* Grounded trust metrics */}
          <div className="grid grid-cols-3 gap-3 pt-2 max-w-xl">
            <div className="flex items-center gap-2.5 bg-white/85 dark:bg-[#1C1311]/90 px-3.5 py-2.5 rounded-xl border border-[#E5E1D8] dark:border-[#2D2321]">
              <div className="w-8 h-8 rounded-lg bg-[#FEF3C7] dark:bg-amber-950/50 text-[#B45309] dark:text-amber-400 flex items-center justify-center shrink-0">
                <UtensilsCrossed className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <strong className="block text-sm font-extrabold text-[#2D241E] dark:text-[#FAF8F5] leading-tight">20+</strong>
                <span className="text-[11px] text-[#6B5E54] dark:text-[#B2A496] truncate block">Món ngon</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 bg-white/85 dark:bg-[#1C1311]/90 px-3.5 py-2.5 rounded-xl border border-[#E5E1D8] dark:border-[#2D2321]">
              <div className="w-8 h-8 rounded-lg bg-[#FEF3C7] dark:bg-amber-950/50 text-[#B45309] dark:text-amber-400 flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <strong className="block text-sm font-extrabold text-[#2D241E] dark:text-[#FAF8F5] leading-tight">5.000+</strong>
                <span className="text-[11px] text-[#6B5E54] dark:text-[#B2A496] truncate block">Khách hàng</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 bg-white/85 dark:bg-[#1C1311]/90 px-3.5 py-2.5 rounded-xl border border-[#E5E1D8] dark:border-[#2D2321]">
              <div className="w-8 h-8 rounded-lg bg-[#FEF3C7] dark:bg-amber-950/50 text-[#B45309] dark:text-amber-400 flex items-center justify-center shrink-0">
                <Award className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <strong className="block text-sm font-extrabold text-[#2D241E] dark:text-[#FAF8F5] leading-tight">25 Năm</strong>
                <span className="text-[11px] text-[#6B5E54] dark:text-[#B2A496] truncate block">Kinh nghiệm</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right real photography showcase */}
        <div className="lg:col-span-5">
          <div className="relative rounded-2xl overflow-hidden border border-[#E5E1D8] dark:border-[#332522] bg-[#2D241E] aspect-[4/3] shadow-sm">
            <img
              src={HERO_DISH_IMAGE}
              alt="Tô Bánh Canh Cá Lóc Đặc Biệt nóng hổi chuẩn vị miền Trung"
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1C1311]/85 via-[#1C1311]/20 to-transparent" />
            <div className="absolute bottom-0 inset-x-0 p-5 text-white">
              <span className="inline-block text-[10px] font-mono font-bold uppercase tracking-widest text-amber-300 mb-1">
                Since 1998 • Nấu mới mỗi sáng
              </span>
              <p className="font-serif font-bold text-lg leading-snug">
                Bánh Canh Cá Lóc Đặc Biệt
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-white/85">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                  Giao nóng ~25 phút
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                  Ăn tại bàn A01–VIP01
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
