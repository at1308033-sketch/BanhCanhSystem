import React, { useState, useEffect, useRef } from 'react';
import { Logo } from './Logo';
import { ShoppingCart, LogIn, User, LogOut, Menu, X, Shield, Package, Sun, Moon } from 'lucide-react';
import { User as UserType } from '../types';

interface NavbarProps {
  user: UserType | null;
  onOpenAuth: () => void;
  onLogout: () => void;
  cartCount: number;
  onOpenCart: () => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isDarkMode?: boolean;
  onToggleDarkMode?: () => void;
}

export function Navbar({
  user,
  onOpenAuth,
  onLogout,
  cartCount,
  onOpenCart,
  activeTab,
  setActiveTab,
  isDarkMode = false,
  onToggleDarkMode
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setProfileOpen(false);
  }, [user?.id]);

  useEffect(() => {
    if (!profileOpen) return;
    const handleOutsidePointer = (e: MouseEvent | TouchEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileOpen(false);
    };
    document.addEventListener('mousedown', handleOutsidePointer);
    document.addEventListener('touchstart', handleOutsidePointer);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsidePointer);
      document.removeEventListener('touchstart', handleOutsidePointer);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [profileOpen]);

  const navLinks = [
    { id: 'home', label: 'Trang Chủ' },
    { id: 'menu', label: 'Thực Đơn' },
    { id: 'about', label: 'Về Chúng Tôi' },
    { id: 'tracking', label: 'Theo Dõi Đơn Hàng' },
  ];

  const handleLinkClick = (tabId: string) => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
  };

  return (
    <nav className="sticky top-0 z-40 surface-wood-bar border-b-2 border-[#C88A2E]/45 shadow-md">
      <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-14">
        <div className="flex justify-between items-center h-[68px]">
          {/* Logo Brand */}
          <button
            type="button"
            onClick={() => handleLinkClick('home')}
            className="flex-shrink-0 flex items-center cursor-pointer text-left"
          >
            <Logo size="md" onDarkWood />
          </button>

          {/* Desktop Navigation links */}
          <div className="hidden md:flex items-center overflow-x-auto whitespace-nowrap gap-1 lg:gap-4 scrollbar-hide">
            {navLinks.map((link) => (
              <button
                type="button"
                key={link.id}
                onClick={() => handleLinkClick(link.id)}
                className={`px-3 py-2 text-xs lg:text-sm font-semibold tracking-wide transition-colors border-b-2 cursor-pointer ${
                  activeTab === link.id
                    ? 'text-[#E3B463] border-[#E3B463] font-bold'
                    : 'border-transparent text-[#EFE3CE]/85 hover:text-[#FAF3E6] hover:border-[#E3B463]/40'
                }`}
              >
                {link.label}
              </button>
            ))}

            {user && (user.role === 'admin' || user.role === 'super_admin') && (
              <button
                type="button"
                onClick={() => handleLinkClick('admin')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ml-1 border cursor-pointer ${
                  activeTab === 'admin'
                    ? 'bg-[#E3B463] text-[#24130C] border-[#E3B463]'
                    : 'bg-[#1A0D07]/60 text-[#E3B463] border-[#E3B463]/40 hover:bg-[#E3B463]/15'
                }`}
              >
                <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                Quản Lý
              </button>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 sm:gap-3">
            {onToggleDarkMode && (
              <button
                type="button"
                onClick={onToggleDarkMode}
                aria-label={isDarkMode ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'}
                className="p-2 text-[#EFE3CE]/85 hover:text-[#E3B463] transition-colors rounded-lg hover:bg-white/5 cursor-pointer"
                title={isDarkMode ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'}
              >
                {isDarkMode ? (
                  <Sun className="w-5 h-5 text-[#E3B463]" />
                ) : (
                  <Moon className="w-5 h-5" />
                )}
              </button>
            )}

            {/* Shopping Cart button */}
            <button
              type="button"
              onClick={onOpenCart}
              aria-label={cartCount > 0 ? `Mở giỏ hàng (${cartCount} món)` : 'Mở giỏ hàng'}
              className="relative p-2 text-[#EFE3CE] hover:text-[#E3B463] transition-colors rounded-lg hover:bg-white/5 cursor-pointer"
            >
              <ShoppingCart className="w-5 h-5 lg:w-6 lg:h-6" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-[#B93829] text-[#FAF3E6] min-w-[18px] h-[18px] text-[10px] px-1 flex items-center justify-center font-black rounded-full border border-[#FAF3E6]/40">
                  {cartCount}
                </span>
              )}
            </button>

            {/* Auth / Profile menu */}
            {user ? (
              <div ref={profileMenuRef} className="hidden sm:flex items-center gap-2 pl-2 border-l border-[#E3B463]/25 relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((prev) => !prev)}
                  aria-expanded={profileOpen}
                  aria-haspopup="menu"
                  className="flex items-center gap-2 bg-[#1A0D07]/70 px-2.5 py-1.5 rounded-lg border border-[#E3B463]/35 text-xs font-bold text-[#FAF3E6] hover:border-[#E3B463] transition-colors cursor-pointer"
                >
                  <div className="w-6 h-6 rounded-md bg-[#A82A1D] flex items-center justify-center text-[11px] text-[#FAF3E6] font-bold shrink-0">
                    {user.fullName ? user.fullName.charAt(0).toUpperCase() : user.username.charAt(0).toUpperCase()}
                  </div>
                  <span className="max-w-[90px] truncate font-bold leading-none">{user.fullName || user.username}</span>
                  <svg className={`w-3 h-3 text-[#E3B463] transition-transform ${profileOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onLogout();
                  }}
                  title="Đăng xuất"
                  aria-label="Đăng xuất nhanh"
                  className="p-2 rounded-lg bg-[#A82A1D]/85 hover:bg-[#A82A1D] text-[#FAF3E6] border border-[#E3B463]/35 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>

                {profileOpen && (
                  <div role="menu" className="absolute top-full right-0 mt-2 w-52 bg-[#FDF8EF] dark:bg-[#1E120C] border border-[#C9A472]/60 dark:border-[#3A2419] rounded-xl shadow-xl z-50 py-1 overflow-hidden">
                    <div className="px-3.5 py-2.5 border-b border-[#E5D7BE] dark:border-[#3A2419]">
                      <p className="text-xs font-bold text-[#2B170E] dark:text-[#FAF3E6] truncate">{user.fullName || user.username}</p>
                      <p className="text-[11px] text-[#6B5440] dark:text-[#BFA88F] truncate">{user.email}</p>
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => { setActiveTab('profile'); setProfileOpen(false); }}
                      className="w-full text-left px-3.5 py-2 text-xs font-semibold text-[#2B170E] dark:text-[#FAF3E6] hover:bg-[#EFE3CE] dark:hover:bg-[#2A1810] flex items-center gap-2 cursor-pointer"
                    >
                      <User className="w-3.5 h-3.5 text-[#9A5B13]" /> Tài Khoản
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => { setActiveTab('tracking'); setProfileOpen(false); }}
                      className="w-full text-left px-3.5 py-2 text-xs font-semibold text-[#2B170E] dark:text-[#FAF3E6] hover:bg-[#EFE3CE] dark:hover:bg-[#2A1810] flex items-center gap-2 cursor-pointer"
                    >
                      <Package className="w-3.5 h-3.5 text-[#9A5B13]" /> Đơn Hàng Của Tôi
                    </button>
                    {(user.role === 'admin' || user.role === 'super_admin') && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => { setActiveTab('admin'); setProfileOpen(false); }}
                        className="w-full text-left px-3.5 py-2 text-xs font-semibold text-[#2B170E] dark:text-[#FAF3E6] hover:bg-[#EFE3CE] dark:hover:bg-[#2A1810] flex items-center gap-2 cursor-pointer"
                      >
                        <Shield className="w-3.5 h-3.5 text-[#9A5B13]" /> Quản Lý
                      </button>
                    )}
                    <div className="border-t border-[#E5D7BE] dark:border-[#3A2419] mt-1 pt-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileOpen(false);
                          onLogout();
                        }}
                        className="w-full text-left px-3.5 py-2 text-xs font-semibold text-[#A82A1D] hover:bg-[#A82A1D]/10 flex items-center gap-2 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" /> Đăng Xuất
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="hidden sm:flex items-center gap-1.5 px-4 py-2 text-xs lg:text-sm font-bold rounded-lg bg-[#A82A1D] hover:bg-[#8E2015] text-[#FAF3E6] border border-[#E3B463]/40 transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                Đăng Nhập
              </button>
            )}

            {/* Mobile menu Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
              aria-expanded={mobileMenuOpen}
              className="p-2 md:hidden text-[#FAF3E6] hover:text-[#E3B463] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-[#22120B] border-t border-[#C88A2E]/30 pb-4 px-4 shadow-xl">
          <div className="flex flex-col space-y-1.5 pt-3">
            {navLinks.map((link) => (
              <button
                type="button"
                key={link.id}
                onClick={() => handleLinkClick(link.id)}
                className={`py-2.5 px-3 text-left text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                  activeTab === link.id
                    ? 'bg-[#A82A1D] text-[#FAF3E6] font-bold'
                    : 'text-[#EFE3CE] hover:bg-white/5'
                }`}
              >
                {link.label}
              </button>
            ))}

            {user && (user.role === 'admin' || user.role === 'super_admin') && (
              <button
                type="button"
                onClick={() => handleLinkClick('admin')}
                className="flex items-center gap-2 py-2.5 px-3 text-left text-sm font-semibold rounded-lg bg-[#E3B463]/15 text-[#E3B463] border border-[#E3B463]/30 cursor-pointer"
              >
                <Shield className="w-4 h-4" />
                Quản Lý Quán
              </button>
            )}

            <div className="border-t border-[#C88A2E]/25 my-2 pt-3 flex flex-col gap-2">
              {onToggleDarkMode && (
                <div className="flex items-center justify-between px-3 py-2 bg-white/5 rounded-lg border border-[#C88A2E]/20">
                  <span className="text-xs font-semibold text-[#EFE3CE]">Chế độ ban đêm</span>
                  <button
                    type="button"
                    onClick={onToggleDarkMode}
                    className="px-3 py-1 bg-[#1A0D07] border border-[#C88A2E]/40 text-xs font-bold rounded-md flex items-center gap-1.5 text-[#E3B463] cursor-pointer"
                  >
                    {isDarkMode ? <><Sun className="w-3.5 h-3.5" /> Bật</> : <><Moon className="w-3.5 h-3.5" /> Tắt</>}
                  </button>
                </div>
              )}

              {user ? (
                <div className="flex flex-col gap-2 px-2 pt-1">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-md bg-[#A82A1D] flex items-center justify-center text-xs text-[#FAF3E6] font-bold">
                      {user.fullName ? user.fullName.charAt(0).toUpperCase() : user.username.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs font-bold text-[#FAF3E6]">{user.fullName || user.username}</span>
                      <span className="text-[11px] text-[#E3B463]/80">{user.role === 'admin' || user.role === 'super_admin' ? 'Chủ quán' : 'Khách hàng'}</span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => { setActiveTab('profile'); setMobileMenuOpen(false); }} className="flex-1 text-center text-xs font-bold text-[#FAF3E6] bg-white/10 py-2 rounded-lg cursor-pointer">Tài Khoản</button>
                    <button type="button" onClick={() => { setActiveTab('tracking'); setMobileMenuOpen(false); }} className="flex-1 text-center text-xs font-bold text-[#FAF3E6] bg-white/10 py-2 rounded-lg cursor-pointer">Đơn Hàng</button>
                    <button type="button" onClick={() => { onLogout(); setMobileMenuOpen(false); }} className="flex-1 text-center text-xs font-bold text-red-300 bg-red-950/60 py-2 rounded-lg border border-red-800/60 cursor-pointer">Thoát</button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onOpenAuth();
                    setMobileMenuOpen(false);
                  }}
                  className="flex items-center justify-center gap-1.5 w-full py-2.5 px-4 text-center text-sm font-bold bg-[#A82A1D] text-[#FAF3E6] rounded-lg border border-[#E3B463]/40 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  Đăng Nhập / Đăng Ký
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
