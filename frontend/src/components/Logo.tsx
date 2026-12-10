import React from 'react';
import { BowlSteamEmblem } from './CraftIcons';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  onDarkWood?: boolean;
}

export function Logo({ className = '', size = 'md', onDarkWood = false }: LogoProps) {
  const iconSize = size === 'lg' ? 'w-10 h-10' : size === 'xl' ? 'w-12 h-12' : 'w-8 h-8';
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <span
        className={`inline-flex items-center justify-center rounded-lg border p-1 shrink-0 ${
          onDarkWood
            ? 'border-[#D4A55A]/50 bg-[#1A0D07]/60 text-[#E3B463]'
            : 'border-[#B8925A]/60 bg-[#F3E6CE] dark:bg-[#2A1810] text-[#8C4A17] dark:text-[#E3B463]'
        }`}
      >
        <BowlSteamEmblem className={iconSize} />
      </span>
      <div className="flex flex-col">
        <span
          className={`font-serif tracking-tight leading-tight font-extrabold ${
            onDarkWood
              ? 'text-[#FAF3E6]'
              : 'text-[#2B170E] dark:text-[#FAF3E6]'
          } ${size === 'lg' ? 'text-2xl' : size === 'xl' ? 'text-4xl' : 'text-base sm:text-lg'}`}
        >
          Bánh Canh Cá Lóc
        </span>
        <span
          className={`font-mono text-[10px] tracking-[0.22em] font-bold uppercase leading-none mt-0.5 ${
            onDarkWood ? 'text-[#E3B463]' : 'text-[#A82A1D] dark:text-[#E3B463]'
          }`}
        >
          Miền Trung
        </span>
      </div>
    </div>
  );
}
