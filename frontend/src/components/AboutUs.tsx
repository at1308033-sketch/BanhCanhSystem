import React from 'react';
import { ShieldCheck, Heart, Award, Flame, Calendar, UtensilsCrossed, Users, Sparkles } from 'lucide-react';

export function AboutUs() {
  const highlights = [
    {
      icon: <Flame className="w-5 h-5 text-[#B45309] dark:text-amber-400" aria-hidden="true" />,
      title: 'Hương Vị Củ Nén Đặc Trưng',
      desc: 'Sử dụng Củ Nén (Hành tăm) - loại củ gia vị độc quyền của mảnh đất miền Trung đầy nắng gió, phi thơm vàng ruộm khử tanh tuyệt hảo cho cá lóc đồng.'
    },
    {
      icon: <ShieldCheck className="w-5 h-5 text-[#B45309] dark:text-amber-400" aria-hidden="true" />,
      title: 'Cá Lóc Đồng Sạch Sẽ',
      desc: 'Cá lóc được tuyển chọn kỹ lưỡng, lóc phi lê luộc gỡ xương tỉ mỉ. Phần xương và đầu cá dùng hầm nước cốt súp thanh ngọt đậm vị thơm quyến rũ.'
    },
    {
      icon: <Award className="w-5 h-5 text-[#B45309] dark:text-amber-400" aria-hidden="true" />,
      title: 'Lựa Chọn Sợi Bánh Độc Bản',
      desc: 'Khách hàng có thể linh hoạt chọn Sợi Bột Gạo mềm mại thanh tao hoặc Sợi Bột Lọc dai dai ngọt bùi tự nhiên được nhào nặn quết tay mới mỗi sáng.'
    },
    {
      icon: <Heart className="w-5 h-5 text-[#B45309] dark:text-amber-400" aria-hidden="true" />,
      title: 'Tự hào Thương hiệu Việt',
      desc: 'Giữ trọn công thức nấu gia truyền từ năm 1998, kết hợp dịch vụ giao hàng thông minh, tiện ích thanh toán điện tử thời thượng.'
    }
  ];

  const stats = [
    { icon: <Calendar className="w-5 h-5 text-[#B45309] dark:text-amber-400" aria-hidden="true" />, value: '1998', label: 'Năm thành lập' },
    { icon: <UtensilsCrossed className="w-5 h-5 text-[#B45309] dark:text-amber-400" aria-hidden="true" />, value: '20+', label: 'Món ăn đặc sắc' },
    { icon: <Users className="w-5 h-5 text-[#B45309] dark:text-amber-400" aria-hidden="true" />, value: '5.000+', label: 'Khách hàng thân thiết' },
    { icon: <Sparkles className="w-5 h-5 text-[#B45309] dark:text-amber-400" aria-hidden="true" />, value: '15+', label: 'Nhân viên tận tâm' }
  ];

  return (
    <section id="about-section" className="py-10 text-[#3E2F26] dark:text-[#EAE3D2]">
      <div className="text-center max-w-2xl mx-auto mb-10">
        <span className="text-[#B45309] dark:text-amber-400 font-mono text-xs uppercase tracking-widest font-bold">
          Bánh canh cá lóc miền trung
        </span>
        <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#2D241E] dark:text-[#FAF8F5] mt-2 mb-3">
          Hành Trình Gửi Gắm Tình Quê Qua Từng Tô Bánh Canh Sóng Sánh
        </h2>
        <div className="h-1 w-14 bg-[#D97706] mx-auto rounded-full" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Story Intro */}
        <div className="lg:col-span-5 bg-white dark:bg-[#1C1311] p-6 sm:p-8 rounded-2xl border border-[#E5E1D8] dark:border-[#2D2321] flex flex-col justify-between">
          <div>
            <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#2D241E] dark:text-[#FAF8F5] mb-4">
              Bảo tồn cốt cách hương vị truyền thống
            </h3>
            <p className="text-sm text-[#4A3D34] dark:text-[#D5C9BC] mb-4 leading-relaxed">
              Chúng tôi sinh ra từ miền di sản Trung bộ đầy nắng gió, nơi bàn tay của người mẹ gom từng hạt gạo sạch thơm lừng xay nhào nặn sợi, nấu bát canh nực nồng ấm áp xoa dịu cái se lạnh chiều mưa.
            </p>
            <p className="text-sm text-[#4A3D34] dark:text-[#D5C9BC] mb-6 leading-relaxed">
              Thương hiệu <strong className="text-[#2D241E] dark:text-[#FAF8F5]">Bánh Canh Cá Lóc Miền Trung</strong> mang trọn tâm huyết gìn giữ nguồn nguyên liệu tinh khôi: củ nén thanh nồng, ớt bột cay cay nồng đượm, sả sấy tơi, chả cua chính thống xứ Huế cùng dĩa tóp mỡ giòn rụm bùi béo.
            </p>
          </div>

          <blockquote className="bg-[#FAF8F5] dark:bg-[#150F0D] p-4 rounded-xl border-l-4 border-[#D97706] text-xs font-mono text-[#6B5E54] dark:text-[#B2A496] leading-relaxed">
            "Nhìn khói bốc lên nghi ngút, húp muỗng súp nóng rực vị củ nén nồng nàn cay rát đầu lưỡi... Ấy là lúc hương vị quê hương đánh thức giác quan."
          </blockquote>
        </div>

        {/* Highlight Grid */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {highlights.map((item, idx) => (
            <div
              key={idx}
              className="bg-white dark:bg-[#1C1311] p-5 rounded-2xl border border-[#E5E1D8] dark:border-[#2D2321] hover:border-[#D97706]/50 transition-colors"
            >
              <div className="w-10 h-10 rounded-xl bg-[#FEF3C7]/70 dark:bg-amber-950/40 flex items-center justify-center mb-3.5 border border-[#FDE68A] dark:border-amber-900/40">
                {item.icon}
              </div>
              <h3 className="font-bold text-[#2D241E] dark:text-[#FAF8F5] text-base mb-1.5">{item.title}</h3>
              <p className="text-xs text-[#6B5E54] dark:text-[#B2A496] leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Stats Section */}
      <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, idx) => (
          <div
            key={idx}
            className="bg-[#F3EFE6] dark:bg-[#1C1311] p-5 rounded-2xl border border-[#E5E1D8] dark:border-[#2D2321] flex items-center gap-4"
          >
            <div className="w-11 h-11 rounded-xl bg-white dark:bg-[#251A18] border border-[#E5E1D8] dark:border-[#332522] flex items-center justify-center shrink-0">
              {stat.icon}
            </div>
            <div>
              <div className="text-2xl font-black text-[#B45309] dark:text-amber-400 leading-tight">{stat.value}</div>
              <div className="text-xs text-[#6B5E54] dark:text-[#B2A496] mt-0.5 font-semibold">{stat.label}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
