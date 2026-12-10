import React from 'react';

interface IconProps {
  className?: string;
}

/**
 * Biểu trưng Tô Bánh Canh gốm Bát Tràng & đũa tre + khói thơm (custom SVG)
 */
export function BowlSteamEmblem({ className = 'w-9 h-9' }: IconProps) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      {/* Làn khói nóng */}
      <path d="M18 14c-1.5-2.2-1.5-4.4 0-6.5M24 12.5c-1.5-2.4-1.5-4.8 0-7M30 14c-1.5-2.2-1.5-4.4 0-6.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" opacity="0.85" />
      {/* Đôi đũa tre gác miệng tô */}
      <path d="M27 21L41 11.5M30 22.5L42.5 16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      {/* Thân tô gốm cổ */}
      <path d="M8 22h32c0 9.5-6.5 16-16 16S8 31.5 8 22Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      {/* Hoa văn sóng nước trên thân tô */}
      <path d="M11.5 26.5c2.5 1.6 4.5 1.6 6.2 0 1.8-1.6 4.2-1.6 6.3 0 2 1.6 4.4 1.6 6.3 0 1.8-1.6 3.7-1.6 6.2 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
      {/* Chân đế tô */}
      <path d="M17.5 38h13l1.5 3.5H16l1.5-3.5Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Củ nén (hành tăm) & lửa bếp củi miền Trung — nét khắc gỗ thủ công
 */
export function ShallotFlameIcon({ className = 'w-8 h-8' }: IconProps) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      {/* Ngọn lửa bếp củi phía sau */}
      <path d="M20 5c2.5 4.2 7 7.8 7 13.5 0 4.5-3.1 8-7 8s-7-3.5-7-8c0-2.6 1.1-4.8 2.5-6.7.3 2 1.4 3.2 2.5 3.7-.6-3.4.3-7.2 2-10.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      {/* Củ nén tròn có mầm */}
      <path d="M14 29.5c0-3.2 2.6-5.5 6-5.5s6 2.3 6 5.5c0 2.7-2.6 4.5-6 4.5s-6-1.8-6-4.5Z" stroke="currentColor" strokeWidth="1.8" />
      <path d="M20 24v-4M17.5 29.5c.8-1.8 1.6-2.5 2.5-2.5s1.7.7 2.5 2.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      {/* Đường vân đáy */}
      <path d="M11 35.5h18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}

/**
 * Cá lóc đồng truyền thống vẽ nét khắc gỗ
 */
export function SnakeheadFishIcon({ className = 'w-8 h-8' }: IconProps) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      {/* Thân cá lóc uốn lượn */}
      <path d="M6 20c5-7 13-9.5 21-6.5 2.2.8 4.2 2.2 6.5 4.5-2.3 2.3-4.3 3.7-6.5 4.5-8 3-16 .5-21-2.5Z" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
      {/* Đuôi cá */}
      <path d="M33.5 18l4-4.5-1.2 4.5 1.2 4.5-4-4.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      {/* Vây lưng & vây bụng */}
      <path d="M14 13.5c2.8-2.5 6.8-2.5 9.5-.5M16 25.5c2 2.2 4.8 2.2 6.8.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      {/* Mang cá & mắt */}
      <path d="M13.5 16.5c1.5 2 1.5 5 0 7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="10.2" cy="19" r="1.2" fill="currentColor" />
      {/* Sóng nước bên dưới */}
      <path d="M7 31c3.2-1.8 6.4 1.8 9.6 0s6.4 1.8 9.6 0 6.4 1.8 9.6 0" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.65" />
    </svg>
  );
}

/**
 * Sợi bánh canh nặn tay & rổ tre đan
 */
export function BambooNoodleIcon({ className = 'w-8 h-8' }: IconProps) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      {/* Đũa gắp sợi bánh */}
      <path d="M9 11h23M9 15h23" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      {/* Bó sợi bánh canh buông xuống */}
      <path d="M14 11v17M18 11v19M22 11v18M26 11v16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      {/* Rổ tre / miệng tô bên dưới */}
      <path d="M8 26h24c-.8 5.2-5.6 8.5-12 8.5S8.8 31.2 8 26Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M13 30h14" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" opacity="0.65" />
    </svg>
  );
}

/**
 * Cà mên / Hộp giữ nhiệt giao nóng hổi
 */
export function ThermalDeliveryIcon({ className = 'w-8 h-8' }: IconProps) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      {/* Quai xách cà mên */}
      <path d="M15 11V8.5a5 5 0 0 1 10 0V11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      {/* 2 tầng cà mên giữ nhiệt */}
      <rect x="11" y="11" width="18" height="21" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M11 18h18M11 25h18" stroke="currentColor" strokeWidth="1.6" />
      {/* Khóa gài 2 bên */}
      <path d="M9 14v14M31 14v14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
      {/* Vệt chuyển động giao nhanh */}
      <path d="M4 17h3M3 22h4M5 27h2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
}

/**
 * Bàn gỗ & ghế đẩu quán truyền thống (ăn tại quán A01–VIP01)
 */
export function WoodenTableIcon({ className = 'w-8 h-8' }: IconProps) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      {/* Đèn lồng nhỏ treo trên bàn */}
      <path d="M20 5v3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <ellipse cx="20" cy="11" rx="4.5" ry="3" stroke="currentColor" strokeWidth="1.6" />
      {/* Mặt bàn gỗ & chân bàn */}
      <path d="M7 22h26v3H7v-3Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M11 25v10M29 25v10M11 30h18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      {/* 2 ghế đẩu nhỏ hai bên */}
      <path d="M4 29h4.5M5 29v6M31.5 29H36M35 29v6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity="0.75" />
    </svg>
  );
}

/**
 * Con dấu triện & đồng xu cổ (Thanh toán & tích điểm thành viên)
 */
export function HeritageCoinSealIcon({ className = 'w-8 h-8' }: IconProps) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <circle cx="20" cy="20" r="13" stroke="currentColor" strokeWidth="1.9" />
      <circle cx="20" cy="20" r="9.5" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2.5 2" opacity="0.75" />
      {/* Lỗ vuông đồng tiền cổ */}
      <rect x="16.2" y="16.2" width="7.6" height="7.6" stroke="currentColor" strokeWidth="1.8" />
      {/* 4 vạch chữ khắc */}
      <path d="M20 11.5v2.2M20 26.3v2.2M11.5 20h2.2M26.3 20h2.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Con dấu triện đỏ gia truyền ("GIA TRUYỀN 1998")
 */
export function RedSealStamp({ text = 'GIA TRUYỀN', year = '1998', className = '' }: { text?: string; year?: string; className?: string }) {
  return (
    <div
      className={`inline-flex flex-col items-center justify-center border-2 border-[#B93829] text-[#B93829] bg-[#B93829]/8 px-2.5 py-1.5 rounded-[4px] select-none leading-none font-serif ${className}`}
      style={{ boxShadow: 'inset 0 0 0 1px rgba(185, 56, 41, 0.35)' }}
    >
      <span className="text-[9px] font-bold tracking-[0.18em] uppercase">{text}</span>
      <span className="w-full h-px bg-[#B93829]/50 my-1" />
      <span className="text-xs font-black tracking-[0.14em]">{year}</span>
    </div>
  );
}

/**
 * Hoa văn hồi văn góc khung gỗ cổ Huế (Corner Ornament)
 */
export function CarvedCorner({ className = 'w-6 h-6' }: IconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path d="M2 26V2h24" stroke="currentColor" strokeWidth="2" />
      <path d="M7 22V7h15" stroke="currentColor" strokeWidth="1.2" opacity="0.65" />
      <path d="M7 13h6V7" stroke="currentColor" strokeWidth="1.2" opacity="0.65" />
    </svg>
  );
}

/**
 * Đèn lồng lụa Hội An treo trang trí góc bảng hiệu gỗ
 */
export function HangingLanternDecor({ className = 'w-11 h-20' }: IconProps) {
  return (
    <svg viewBox="0 0 48 88" fill="none" className={className} aria-hidden="true">
      {/* Dây treo */}
      <line x1="24" y1="0" x2="24" y2="14" stroke="#D4A55A" strokeWidth="1.8" />
      {/* Nắp gỗ trên */}
      <rect x="17" y="13" width="14" height="4" rx="1" fill="#2A1810" stroke="#D4A55A" strokeWidth="1.2" />
      {/* Bầu đèn lụa son đỏ phát sáng ấm */}
      <ellipse cx="24" cy="36" rx="16" ry="20" fill="url(#lanternGlow)" stroke="#E3B463" strokeWidth="1.4" />
      {/* Nan tre uốn cong trên bầu đèn */}
      <path d="M24 16v40M17 17.5c-4.5 12-4.5 25 0 37M31 17.5c4.5 12 4.5 25 0 37" stroke="#E3B463" strokeWidth="0.9" opacity="0.65" />
      {/* Đế gỗ dưới */}
      <rect x="18" y="55" width="12" height="4" rx="1" fill="#2A1810" stroke="#D4A55A" strokeWidth="1.2" />
      {/* Tua rua vàng đồng */}
      <path d="M24 59v19M21.5 60l-1.5 14M26.5 60l1.5 14" stroke="#E3B463" strokeWidth="1.3" strokeLinecap="round" opacity="0.85" />
      <circle cx="24" cy="63" r="2" fill="#A82A1D" stroke="#E3B463" strokeWidth="1" />
      <defs>
        <radialGradient id="lanternGlow" cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#F5B84E" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#B83222" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#6D180F" stopOpacity="0.98" />
        </radialGradient>
      </defs>
    </svg>
  );
}

/**
 * Hoa văn mây lành & chỉ đồng ngăn cách chương (thay đường gạch ngang đơn điệu)
 */
export function CloudDividerDecor({ label, className = '' }: { label?: string; className?: string }) {
  return (
    <div className={`flex items-center justify-center gap-3 select-none ${className}`} aria-hidden="true">
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#B8925A]/60 to-[#B8925A]" />
      <svg viewBox="0 0 64 18" fill="none" className="w-14 h-4 text-[#9A5B13] dark:text-[#E3B463] shrink-0">
        <path
          d="M4 9h12c2-4 6-6 10-4 2-3 10-3 12 0 4-2 8 0 10 4h12"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <circle cx="32" cy="9" r="2.2" fill="currentColor" />
      </svg>
      {label && (
        <span className="font-mono text-[11px] uppercase tracking-[0.24em] font-bold text-[#9A5B13] dark:text-[#E3B463] shrink-0">
          {label}
        </span>
      )}
      <svg viewBox="0 0 64 18" fill="none" className="w-14 h-4 text-[#9A5B13] dark:text-[#E3B463] shrink-0 -scale-x-100">
        <path
          d="M4 9h12c2-4 6-6 10-4 2-3 10-3 12 0 4-2 8 0 10 4h12"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <circle cx="32" cy="9" r="2.2" fill="currentColor" />
      </svg>
      <div className="h-px flex-1 bg-gradient-to-l from-transparent via-[#B8925A]/60 to-[#B8925A]" />
    </div>
  );
}

/**
 * Nhánh trúc thủy mặc trang trí góc nền giấy dó
 */
export function BambooSprigDecor({ className = 'w-28 h-28' }: IconProps) {
  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
      <path d="M104 116C96 86 88 54 78 14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M84 42l10-3M91 70l10-3M98 96l9-3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      {/* Lá trúc */}
      <path d="M84 40C68 32 52 34 38 42c15 3 31 2 46-2Z" fill="currentColor" opacity="0.65" />
      <path d="M80 28C66 18 52 14 38 14c12 8 26 14 42 14Z" fill="currentColor" opacity="0.5" />
      <path d="M90 66C72 60 56 64 42 74c16 1 32-1 48-8Z" fill="currentColor" opacity="0.55" />
      <path d="M88 52c10-10 20-16 30-18-8 10-18 16-30 18Z" fill="currentColor" opacity="0.45" />
    </svg>
  );
}

/**
 * Làn khói nóng bốc lên trên tô bánh canh
 */
export function SteamWispSvg({ className = 'w-16 h-12' }: IconProps) {
  return (
    <svg viewBox="0 0 80 56" fill="none" className={className} aria-hidden="true">
      <path d="M22 50c-6-10 6-20 0-32-2-4-4-8-2-12" stroke="white" strokeWidth="2.2" strokeLinecap="round" opacity="0.55" />
      <path d="M40 52c-7-12 7-22 0-36-2-4-3-8-1-12" stroke="white" strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
      <path d="M58 50c-5-10 5-18 0-30-2-4-3-8-1-11" stroke="white" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
    </svg>
  );
}
