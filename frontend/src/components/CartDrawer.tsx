import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { CartItem, User } from '../types';
import { getUserTier, calculateAutoDiscount } from '../services/membership';
import { ImageService } from '../services/api';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBowlFood } from '@fortawesome/free-solid-svg-icons';
import { X, Trash2, ShoppingBag, Award, AlertTriangle, Truck, CheckCircle2 } from 'lucide-react';
import { SPRING_MODAL } from './MotionPrimitives';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cartItems: CartItem[];
  onUpdateQuantity: (index: number, quantity: number) => void;
  onRemoveItem: (index: number) => void;
  user: User | null;
  onOpenConfirmation: () => void;
}

const FREE_SHIP_THRESHOLD = 150000;

export function CartDrawer({
  isOpen,
  onClose,
  cartItems,
  onUpdateQuantity,
  onRemoveItem,
  user,
  onOpenConfirmation
}: CartDrawerProps) {
  const [itemIndexToConfirmRemove, setItemIndexToConfirmRemove] = useState<number | null>(null);
  const [signedImageUrls, setSignedImageUrls] = useState<Map<string, string>>(new Map());

  useEffect(() => {
    const urls = cartItems
      .map(item => item.product.imageUrl)
      .filter(
        (u): u is string =>
          !!u &&
          (u.includes('storageapi.dev') ||
            u.includes('storage.supabase.co') ||
            !!u.match(/^(product|avatar|review|category)_Image\//))
      );
    if (urls.length === 0) return;
    ImageService.getPresignedUrlsBatch(urls).then(setSignedImageUrls);
  }, [cartItems]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (itemIndexToConfirmRemove !== null) {
          setItemIndexToConfirmRemove(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, itemIndexToConfirmRemove, onClose]);

  if (!isOpen) return null;

  const totalAmount = cartItems.reduce(
    (sum, item) =>
      sum +
      (item.product.price +
        (item.toppings || []).reduce((s, t) => s + t.price, 0) +
        (item.selectedOptions || []).reduce((s, o) => s + o.price, 0)) *
        item.quantity,
    0
  );

  const membershipDiscount = user
    ? calculateAutoDiscount(getUserTier(user.total_spent || 0, user.total_orders || 0), totalAmount)
    : 0;

  const finalTotal = Math.max(0, totalAmount - membershipDiscount);
  const remainingForFreeShip = Math.max(0, FREE_SHIP_THRESHOLD - totalAmount);
  const freeShipPercent = Math.min(100, Math.round((totalAmount / FREE_SHIP_THRESHOLD) * 100));

  const handleStartCheckout = () => {
    if (cartItems.length === 0) return;
    onOpenConfirmation();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden font-sans" role="dialog" aria-modal="true" aria-label="Giỏ hàng của bạn">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="absolute inset-0 bg-[#140A05]/60 backdrop-blur-xs"
        onClick={onClose}
      />

      <div className="absolute inset-y-0 right-0 max-w-full flex">
        <motion.div
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          transition={SPRING_MODAL}
          className="w-screen max-w-md bg-[#F6EFE2] dark:bg-[#150C08] text-[#3B2518] dark:text-[#EADBC7] flex flex-col shadow-2xl border-l-2 border-[#C88A2E]/45"
        >
          {/* Header gỗ gụ đồng bộ */}
          <div className="surface-wood-bar px-6 py-4 border-b border-[#C88A2E]/45 flex items-center justify-between text-[#FAF3E6]">
            <h2 className="text-base font-serif font-bold flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-[#E3B463]" aria-hidden="true" />
              <span>Giỏ Hàng Của Bạn</span>
              {cartItems.length > 0 && (
                <span className="text-xs font-mono font-bold bg-[#A82A1D] text-[#FAF3E6] px-2 py-0.5 rounded-full border border-[#E3B463]/40">
                  {cartItems.reduce((s, i) => s + i.quantity, 0)} món
                </span>
              )}
            </h2>
            <button
              type="button"
              aria-label="Đóng giỏ hàng"
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-white/10 text-[#DFCBB2] hover:text-[#FAF3E6] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Free-ship Progress Bar */}
          {cartItems.length > 0 && (
            <div className="px-6 py-3 bg-[#F3EFE6] dark:bg-[#1C1311] border-b border-[#E5E1D8] dark:border-[#2D2321]">
              <div className="flex items-center gap-2 text-xs font-semibold mb-1.5">
                {remainingForFreeShip === 0 ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                    <span className="text-emerald-700 dark:text-emerald-400">
                      Bạn đã đủ điều kiện Miễn phí giao hàng!
                    </span>
                  </>
                ) : (
                  <>
                    <Truck className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />
                    <span className="text-[#3E2F26] dark:text-[#EAE3D2]">
                      Thêm <strong className="text-[#B45309] dark:text-amber-400">{remainingForFreeShip.toLocaleString('vi-VN')}đ</strong> để được Miễn phí giao hàng
                    </span>
                  </>
                )}
              </div>
              <div className="h-1.5 w-full bg-[#E5E1D8] dark:bg-[#2D2321] rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    remainingForFreeShip === 0 ? 'bg-emerald-600' : 'bg-[#D97706]'
                  }`}
                  style={{ width: `${freeShipPercent}%` }}
                />
              </div>
            </div>
          )}

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            {cartItems.length === 0 ? (
              <div className="text-center py-16 flex flex-col items-center justify-center">
                <div className="w-16 h-16 rounded-2xl bg-[#F3EFE6] dark:bg-[#251A18] border border-[#E5E1D8] dark:border-[#332522] flex items-center justify-center mb-4 text-3xl text-[#D97706]">
                  <FontAwesomeIcon icon={faBowlFood} />
                </div>
                <p className="font-bold text-base text-[#2D241E] dark:text-[#FAF8F5]">Giỏ hàng của bạn đang trống</p>
                <p className="text-xs text-[#6B5E54] dark:text-[#B2A496] max-w-xs mt-1.5 leading-relaxed">
                  Đừng bỏ lỡ tô bánh canh cá lóc nóng hổi chuẩn vị miền Trung hôm nay nhé!
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-6 px-5 py-2.5 bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
                >
                  Khám phá thực đơn
                </button>
              </div>
            ) : (
              <div className="space-y-3.5">
                {cartItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="bg-white dark:bg-[#1C1311] p-4 rounded-xl border border-[#E5E1D8] dark:border-[#2D2321] flex gap-3.5 relative"
                  >
                    <div className="w-14 h-14 rounded-xl bg-[#F3EFE6] dark:bg-[#251A18] flex items-center justify-center text-2xl border border-[#E5E1D8] dark:border-[#2D2321] overflow-hidden shrink-0">
                      {item.product.imageUrl ? (
                        <img
                          src={signedImageUrls.get(item.product.imageUrl) || item.product.imageUrl}
                          alt={item.product.name}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                          onError={e => {
                            (e.target as HTMLImageElement).style.display = 'none';
                            const p = (e.currentTarget as HTMLElement).parentElement;
                            if (p) p.innerText = '🍲';
                          }}
                        />
                      ) : (
                        '🍲'
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-sm text-[#2D241E] dark:text-[#FAF8F5] pr-7 leading-snug">
                        {item.product.name}
                      </h3>
                      {((item.selectedOptions && item.selectedOptions.length > 0) ||
                        (item.toppings && item.toppings.length > 0)) && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {(item.selectedOptions || []).map((opt, oIdx) => (
                            <span
                              key={`opt-${oIdx}`}
                              className="inline-block text-[10px] bg-[#F3EFE6] dark:bg-[#251A18] text-[#3E2F26] dark:text-[#EAE3D2] font-semibold px-2 py-0.5 rounded-md border border-[#E5E1D8] dark:border-[#332522]"
                            >
                              {opt.name}
                              {opt.price > 0 ? ` (+${opt.price.toLocaleString('vi-VN')}đ)` : ''}
                            </span>
                          ))}
                          {(item.toppings || []).map((t, tIdx) => (
                            <span
                              key={`side-${tIdx}`}
                              className="inline-block text-[10px] bg-amber-50 dark:bg-amber-950/30 text-[#9A5B13] dark:text-amber-300 font-semibold px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-900/50"
                            >
                              + {t.name} (+{t.price.toLocaleString('vi-VN')}đ)
                            </span>
                          ))}
                        </div>
                      )}
                      {item.notes && (
                        <p className="text-[11px] text-[#6B5E54] dark:text-[#B2A496] mt-1.5 bg-[#FAF8F5] dark:bg-[#211715] px-2.5 py-1 rounded-lg border border-[#E5E1D8]/70 dark:border-[#2D2321]">
                          Ghi chú: {item.notes}
                        </p>
                      )}
                      <div className="flex justify-between items-center mt-3">
                        <span className="text-sm font-extrabold text-[#B45309] dark:text-amber-400">
                          {(
                            (item.product.price +
                              (item.toppings || []).reduce((s, t) => s + t.price, 0) +
                              (item.selectedOptions || []).reduce((s, o) => s + o.price, 0)) *
                            item.quantity
                          ).toLocaleString('vi-VN')}{' '}
                          đ
                        </span>
                        <div className="flex items-center border border-[#E5E1D8] dark:border-[#2D2321] rounded-lg overflow-hidden bg-[#FAF8F5] dark:bg-[#211715]">
                          <button
                            type="button"
                            aria-label={`Giảm số lượng ${item.product.name}`}
                            onClick={() => {
                              if (item.quantity > 1) onUpdateQuantity(idx, item.quantity - 1);
                              else setItemIndexToConfirmRemove(idx);
                            }}
                            className="px-2.5 py-1 text-xs font-bold text-[#3E2F26] dark:text-[#EAE3D2] hover:bg-[#F3EFE6] dark:hover:bg-[#2D2321] cursor-pointer"
                          >
                            -
                          </button>
                          <span className="px-3 py-1 text-xs font-bold text-[#2D241E] dark:text-[#FAF8F5] bg-white dark:bg-[#1C1311] border-x border-[#E5E1D8] dark:border-[#2D2321]">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`Tăng số lượng ${item.product.name}`}
                            onClick={() => onUpdateQuantity(idx, item.quantity + 1)}
                            className="px-2.5 py-1 text-xs font-bold text-[#3E2F26] dark:text-[#EAE3D2] hover:bg-[#F3EFE6] dark:hover:bg-[#2D2321] cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Xóa ${item.product.name}`}
                      onClick={() => setItemIndexToConfirmRemove(idx)}
                      className="absolute top-3.5 right-3.5 p-1 text-[#6B5E54] hover:text-red-600 transition-colors cursor-pointer"
                      title="Xóa"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}

                {/* Summary Block */}
                <div className="bg-white dark:bg-[#1C1311] border border-[#E5E1D8] dark:border-[#2D2321] rounded-xl p-4 space-y-2 mt-4">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#6B5E54] dark:text-[#B2A496]">Tạm tính:</span>
                    <span className="font-bold text-[#2D241E] dark:text-[#FAF8F5]">
                      {totalAmount.toLocaleString('vi-VN')} đ
                    </span>
                  </div>
                  {membershipDiscount > 0 && (
                    <div className="flex justify-between text-xs text-[#B45309] dark:text-amber-400 font-bold">
                      <span className="flex items-center gap-1">
                        <Award className="w-3.5 h-3.5" aria-hidden="true" /> Giảm hạng thành viên:
                      </span>
                      <span>-{membershipDiscount.toLocaleString('vi-VN')} đ</span>
                    </div>
                  )}
                  <p className="text-[11px] text-[#6B5E54] dark:text-[#B2A496]">
                    Phí giao hàng, mã ưu đãi & chọn bàn ăn sẽ hiển thị tại bước xác nhận.
                  </p>
                  <div className="h-px bg-[#E5E1D8] dark:border-[#2D2321] my-1" />
                  <div className="flex justify-between text-sm items-baseline">
                    <span className="font-bold text-[#2D241E] dark:text-[#FAF8F5]">Tổng thanh toán:</span>
                    <span className="font-black text-lg text-[#B45309] dark:text-amber-400">
                      {finalTotal.toLocaleString('vi-VN')} đ
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer controls */}
          <div className="p-5 bg-[#FDF8EF] dark:bg-[#1E120C] border-t border-[#D9C6A5] dark:border-[#3A2419]">
            <button
              type="button"
              onClick={handleStartCheckout}
              disabled={cartItems.length === 0}
              className="w-full bg-[#A82A1D] hover:bg-[#8E2015] disabled:bg-[#8B7E74]/35 disabled:cursor-not-allowed text-[#FAF3E6] text-center py-3.5 rounded-lg font-bold text-sm border border-[#E3B463]/45 flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              Tiến Hành Đặt Hàng • {finalTotal.toLocaleString('vi-VN')} đ
            </button>
          </div>
        </motion.div>
      </div>

      {/* Confirmation Dialog for Item Removal */}
      {itemIndexToConfirmRemove !== null && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#1C1311]/60 backdrop-blur-xs">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-label="Xác nhận xóa món ăn"
            className="bg-white dark:bg-[#1C1311] rounded-2xl max-w-sm w-full p-6 border border-[#E5E1D8] dark:border-[#2D2321] shadow-2xl space-y-4 text-[#3E2F26] dark:text-[#EAE3D2]"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-50 dark:bg-amber-950/40 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-amber-600" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-[#2D241E] dark:text-[#FAF8F5]">Xác nhận xóa món ăn?</h3>
                <p className="text-xs text-[#6B5E54] dark:text-[#B2A496]">Hành động này sẽ gỡ món khỏi giỏ hàng.</p>
              </div>
            </div>
            <p className="text-xs text-[#3E2F26] dark:text-[#EAE3D2] leading-relaxed">
              Bạn có chắc chắn muốn xóa món{' '}
              <strong className="text-[#2D241E] dark:text-[#FAF8F5]">
                "{cartItems[itemIndexToConfirmRemove]?.product.name}"
              </strong>{' '}
              khỏi giỏ hàng của mình không?
            </p>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setItemIndexToConfirmRemove(null)}
                className="flex-1 bg-white dark:bg-[#1C1311] border border-[#E5E1D8] dark:border-[#2D2321] hover:bg-[#F3EFE6] dark:hover:bg-[#251A18] text-[#3E2F26] dark:text-[#EAE3D2] py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={() => {
                  onRemoveItem(itemIndexToConfirmRemove);
                  setItemIndexToConfirmRemove(null);
                }}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
