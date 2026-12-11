import React from 'react';
import { motion } from 'motion/react';
import { Clock, MapPin, UtensilsCrossed } from 'lucide-react';
import {
  CarvedCorner,
  HangingLanternDecor,
  RedSealStamp,
  SteamWispSvg,
} from './CraftIcons';
import { EASE_CRAFT, FloatingSteam, StampDrop, SwayingLantern } from './MotionPrimitives';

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

      {/* Đèn lồng Hội An treo đung đưa nhẹ ở góc trên phải (desktop) */}
      <div className="hidden lg:flex items-start gap-2 absolute top-0 right-10 z-20 pointer-events-none">
        <SwayingLantern delay={0}>
          <HangingLanternDecor className="w-10 h-20 drop-shadow-md" />
        </SwayingLantern>
        <SwayingLantern delay={1.4}>
          <HangingLanternDecor className="w-8 h-16 opacity-90 drop-shadow-md" />
        </SwayingLantern>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center relative z-10">
        {/* Cột trái: Bảng hiệu chữ chạm đồng, mộc triện đỏ & thông tin quán thực tế */}
        <div className="lg:col-span-7 space-y-6">
          <div className="flex flex-wrap items-center gap-4">
            <StampDrop>
              <RedSealStamp text="GIA TRUYỀN" year="1998" className="bg-[#FAF3E6]/95 shadow-sm" />
            </StampDrop>
            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.45, delay: 0.08, ease: EASE_CRAFT }}
              className="space-y-0.5"
            >
              <p className="text-[11px] font-mono font-bold uppercase tracking-[0.22em] text-[#E3B463]">
                Đặc sản Quảng Trị • Nấu mới mỗi sáng
              </p>
              <p className="text-xs text-[#DFCBB2]/85">
                Nước dùng xương cá hầm 8 tiếng • Sợi bánh quết tay • Củ nén phi vàng
              </p>
            </motion.div>
          </div>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.52, delay: 0.12, ease: EASE_CRAFT }}
            className="text-3xl sm:text-4xl xl:text-[46px] font-serif font-bold text-[#FAF3E6] leading-[1.18] tracking-tight"
          >
            Thưởng thức hương vị bánh canh cá lóc chuẩn vị Trung béo bùi đậm vị!
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2, ease: EASE_CRAFT }}
            className="text-sm sm:text-base text-[#E7D7C1]/90 max-w-2xl leading-relaxed border-l-2 border-[#C88A2E]/60 pl-4"
          >
            Từng sợi bánh canh tinh bột gạo sạch mộc mạc và bột lọc dai dai hòa quyện vào nước dùng ngọt lịm ngọt mát hầm liên tục 8 tiếng từ xương cá lóc nguyên chất. Đậm vị nén nướng thơm cay đặc trưng!
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.28, ease: EASE_CRAFT }}
            className="flex flex-wrap items-center gap-3.5 pt-1"
          >
            <motion.button
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              onClick={onOrderNow}
              className="inline-flex items-center gap-2.5 bg-[#A82A1D] hover:bg-[#8E2015] text-[#FAF3E6] px-6 py-3.5 rounded-lg font-bold text-sm border border-[#E3B463]/50 shadow-md transition-colors cursor-pointer"
            >
              <span>Đặt món ngay giảm 20%</span>
              <span aria-hidden="true" className="text-[#E3B463]">→</span>
            </motion.button>
            <motion.a
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              href="#about-section"
              className="inline-flex items-center justify-center bg-[#1A0D07]/50 hover:bg-[#E3B463]/15 border border-[#D4A55A]/60 text-[#F5E6CC] px-6 py-3.5 rounded-lg font-semibold text-sm transition-colors"
            >
              Tìm hiểu bí quyết truyền nghề
            </motion.a>
          </motion.div>

          {/* Thông tin vận hành thực tế của quán — thay thế hoàn toàn các con số AI vô nghĩa */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.55, delay: 0.36 }}
            className="pt-5 border-t border-[#D4A55A]/25 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs"
          >
            <div className="flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-[#E3B463] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold text-[#FAF3E6] flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" aria-hidden="true" />
                  Đang mở bếp hôm nay
                </p>
                <p className="text-[#DFCBB2]/80 mt-0.5">06:30 – 21:30 hằng ngày</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 sm:border-l sm:border-[#D4A55A]/25 sm:pl-4">
              <MapPin className="w-4 h-4 text-[#E3B463] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold text-[#FAF3E6]">Quán gỗ Thủ Đức</p>
                <p className="text-[#DFCBB2]/80 mt-0.5">01 Võ Văn Ngân, TP.HCM</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 sm:border-l sm:border-[#D4A55A]/25 sm:pl-4">
              <UtensilsCrossed className="w-4 h-4 text-[#E3B463] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold text-[#FAF3E6]">Giao nóng & Mang về</p>
                <p className="text-[#DFCBB2]/80 mt-0.5">Ship ~25p • Phục vụ tại bàn A01–VIP01</p>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Cột phải: Khung tranh ảnh tô bánh canh trên bàn gỗ thật + hơi khói bốc nhẹ */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.16, ease: EASE_CRAFT }}
          className="lg:col-span-5"
        >
          <div className="relative p-2 bg-[#1A0D07]/70 border border-[#D4A55A]/55 rounded-lg shadow-2xl">
            <div className="relative aspect-[4/3] overflow-hidden rounded-[4px] border border-[#D4A55A]/30">
              <img
                src="/assets/hero-banh-canh.jpg"
                alt="Tô Bánh Canh Cá Lóc Đặc Biệt nóng hổi trên bàn gỗ truyền thống"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#190C06]/85 via-transparent to-transparent" />

              {/* Làn khói nóng bay nhè nhẹ từ tô bánh canh */}
              <FloatingSteam className="absolute top-[18%] left-1/2 -translate-x-1/2 pointer-events-none">
                <SteamWispSvg className="w-20 h-14" />
              </FloatingSteam>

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
        </motion.div>
      </div>
    </section>
  );
}
