import React, { useState, useEffect, useMemo } from 'react';
import { CartItem, User, DeliveryArea, Promotion, MembershipVoucher } from '../types';
import { getUserTier, calculateAutoDiscount } from '../services/membership';
import { ApiService } from '../services/api';
import { X, MapPin, Phone, User as UserIcon, Tag, Ticket, Award, ShieldAlert, Check, AlertTriangle, Search, Clock, Store, Truck, MessageSquare } from 'lucide-react';

interface OrderConfirmationProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (details: {
    customerName: string;
    phone: string;
    address: string;
    orderType?: 'delivery' | 'pickup';
    notes?: string;
    paymentMethod: 'cod' | 'momo';
    finalTotalAmount: number;
    shippingFee: number;
    deliveryAreaId?: number;
    appliedPromo?: Promotion;
    appliedVoucherId?: string;
    membershipDiscount: number;
    voucherDiscount: number;
    discountAmount: number;
  }) => void;
  cartItems: CartItem[];
  user: User | null;
  totalAmount: number;
}

const FREE_SHIP_THRESHOLD = 150000;

export function OrderConfirmation({
  isOpen,
  onClose,
  onConfirm,
  cartItems,
  user,
  totalAmount
}: OrderConfirmationProps) {
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [orderType, setOrderType] = useState<'delivery' | 'pickup'>('delivery');
  const [orderNotes, setOrderNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'momo'>('cod');
  const [errorMsg, setErrorMsg] = useState('');

  const [deliveryAreas, setDeliveryAreas] = useState<DeliveryArea[]>([]);
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<Promotion | null>(null);
  const [promoError, setPromoError] = useState('');
  const [promoValidating, setPromoValidating] = useState(false);
  const [addressVerified, setAddressVerified] = useState(false);

  const [loadingAreas, setLoadingAreas] = useState(true);

  const [vouchers, setVouchers] = useState<MembershipVoucher[]>([]);
  const [selectedVoucher, setSelectedVoucher] = useState<MembershipVoucher | null>(null);
  const [loadingVouchers, setLoadingVouchers] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setCustomerName(user?.fullName || user?.username || '');
    setPhone(user?.phone || '');
    setAddress(user?.address || '');
    setOrderType('delivery');
    setOrderNotes('');
    setPaymentMethod('cod');
    setErrorMsg('');
    setAppliedPromo(null);
    setPromoInput('');
    setPromoError('');
    setSelectedVoucher(null);
    setAddressVerified(false);

    setLoadingAreas(true);
    ApiService.getDeliveryAreas()
      .then(setDeliveryAreas)
      .catch(() => setDeliveryAreas([]))
      .finally(() => setLoadingAreas(false));

    if (user) {
      const uid = Number(user.id);
      if (!isNaN(uid)) {
        setLoadingVouchers(true);
        ApiService.getVouchers(uid)
          .then(setVouchers)
          .catch(() => setVouchers([]))
          .finally(() => setLoadingVouchers(false));
      }
    }
  }, [isOpen, user]);

  const matchedArea = useMemo(() => {
    if (!address.trim()) return null;
    const a = address.toLowerCase();
    for (const area of deliveryAreas) {
      if (area.isActive === false) continue;
      const kw = area.name.toLowerCase();
      if (a.includes(kw)) return area;
    }
    return null;
  }, [address, deliveryAreas]);

  let shippingFee = 0;
  if (orderType === 'delivery' && address.trim()) {
    if (matchedArea) {
      shippingFee = totalAmount >= FREE_SHIP_THRESHOLD ? 0 : matchedArea.baseFee;
    } else {
      shippingFee = totalAmount >= FREE_SHIP_THRESHOLD ? 0 : 15000;
    }
  }

  const prepTimeMinutes = useMemo(() => {
    if (cartItems.length === 0) return 10;
    return Math.max(...cartItems.map(i => i.product.preparationTime || 10));
  }, [cartItems]);

  const etaMinutes = orderType === 'delivery' ? prepTimeMinutes + 15 : prepTimeMinutes;

  const membershipDiscount = user ? calculateAutoDiscount(getUserTier(user.total_spent || 0, user.total_orders || 0), totalAmount) : 0;

  let promoDiscount = 0;

  let voucherDiscount = 0;
  if (selectedVoucher && selectedVoucher.status === 'available' && new Date(selectedVoucher.expiresAt) > new Date()) {
    if (totalAmount >= selectedVoucher.minOrderAmount) {
      voucherDiscount = Math.round(totalAmount * selectedVoucher.discountPercent / 100);
      if (voucherDiscount > selectedVoucher.maxDiscount) {
        voucherDiscount = selectedVoucher.maxDiscount;
      }
    }
  }

  if (appliedPromo) {
    if (appliedPromo.code === 'FREESHIP') {
      promoDiscount = shippingFee;
    } else if (appliedPromo.discountType === 'percentage') {
      promoDiscount = Math.round(totalAmount * appliedPromo.discountValue / 100);
      if (appliedPromo.maxDiscount && promoDiscount > appliedPromo.maxDiscount) {
        promoDiscount = appliedPromo.maxDiscount;
      }
    } else if (appliedPromo.discountType === 'fixed_amount') {
      promoDiscount = appliedPromo.discountValue;
    }
  }

  const finalTotal = Math.max(0, totalAmount + shippingFee - membershipDiscount - voucherDiscount - promoDiscount);

  const totalItemCount = cartItems.reduce((s, i) => s + i.quantity, 0);

  const handleValidatePromo = async () => {
    const trimmed = promoInput.trim().toUpperCase();
    if (!trimmed) {
      setPromoError('Vui lòng nhập mã giảm giá');
      return;
    }
    setPromoValidating(true);
    setPromoError('');
    try {
      const result = await ApiService.validatePromotion(trimmed, totalAmount);
      if (result.valid && result.promo) {
        setAppliedPromo(result.promo);
        setPromoInput('');
      } else {
        setPromoError(result.error || 'Mã không hợp lệ');
      }
    } catch {
      setPromoError('Không thể kiểm tra mã, vui lòng thử lại');
    }
    setPromoValidating(false);
  };

  const handleRemovePromo = () => {
    setAppliedPromo(null);
    setPromoError('');
  };

  const phonePattern = /^(0[35789])[0-9]{8}$/;

  const nameWarning = customerName.trim().length > 0 && customerName.trim().length < 2;
  const phoneWarning = phone.trim().length > 0 && !phonePattern.test(phone.trim());
  const addressWarning = orderType === 'delivery' && address.trim().length > 0 && address.trim().length < 5;
  const isFormValid =
    customerName.trim().length >= 2 &&
    phonePattern.test(phone.trim()) &&
    (orderType === 'pickup' ||
      (orderType === 'delivery' && address.trim().length >= 5 && addressVerified));

  const handleConfirm = () => {
    if (!customerName.trim() || !phone.trim()) {
      setErrorMsg('Vui lòng điền đầy đủ thông tin!');
      return;
    }
    if (!phonePattern.test(phone.trim())) {
      setErrorMsg('Số điện thoại không hợp lệ!');
      return;
    }
    if (orderType === 'delivery') {
      if (!address.trim()) {
        setErrorMsg('Vui lòng nhập địa chỉ giao hàng!');
        return;
      }
      if (!addressVerified) {
        setErrorMsg('Vui lòng xác nhận địa chỉ nằm trong khu vực giao hàng!');
        return;
      }
    }
    setErrorMsg('');

    onConfirm({
      customerName: customerName.trim(),
      phone: phone.trim(),
      address: orderType === 'pickup' ? 'Tự đến quán lấy' : address.trim(),
      orderType,
      notes: orderNotes.trim() || undefined,
      paymentMethod,
      finalTotalAmount: finalTotal,
      shippingFee,
      deliveryAreaId: orderType === 'delivery' ? matchedArea?.id : undefined,
      appliedPromo: appliedPromo || undefined,
      appliedVoucherId: selectedVoucher ? String(selectedVoucher.id) : undefined,
      membershipDiscount,
      voucherDiscount,
      discountAmount: promoDiscount,
    });
  };

  if (!isOpen) return null;

  return (
    <div className="w-full">
      
      {/* Header */}
      <div className="flex items-center justify-between mb-6 pb-4 border-b border-[#E5E1D8] dark:border-[#2D2321]">
        <div>
          <h1 className="text-2xl font-serif font-bold text-[#2D241E] dark:text-[#FAF8F5]">Xác Nhận Đơn Hàng</h1>
          <p className="text-xs text-[#6B5E54] dark:text-[#B2A496] mt-0.5">Kiểm tra thông tin giao nhận, ưu đãi và thanh toán trước khi đặt</p>
        </div>
        <button type="button" onClick={onClose} className="text-xs font-bold text-[#B45309] dark:text-amber-400 hover:underline cursor-pointer">
          ← Quay lại
        </button>
      </div>

      {errorMsg && (
        <div role="alert" className="mb-4 p-3.5 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-300 text-xs font-semibold rounded-xl flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Fulfillment, Delivery/Table Info, Promo, Voucher, Payment */}
        <div className="lg:col-span-7 space-y-4">
            {/* Fulfillment Mode Selector (Online customer supports Delivery & Pickup only; Dine-In is POS-managed) */}
            <div className="bg-white dark:bg-[#1C1311] border border-[#E5E1D8] dark:border-[#2D2321] rounded-xl p-3 space-y-2">
              <h4 className="text-[10px] font-bold text-[#8B7E74] uppercase tracking-wider">Hình thức nhận món trực tuyến</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setOrderType('delivery')}
                  className={`flex items-center gap-2 p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    orderType === 'delivery'
                      ? 'bg-amber-50 dark:bg-amber-950/30 border-[#D97706] text-[#2D241E] dark:text-[#FAF8F5]'
                      : 'bg-[#FAF8F5] dark:bg-[#150F0D] border-[#E5E1D8] dark:border-[#2D2321] text-[#8B7E74] hover:border-[#D97706]/50'
                  }`}
                >
                  <Truck className={`w-4 h-4 shrink-0 ${orderType === 'delivery' ? 'text-[#D97706]' : 'text-[#8B7E74]'}`} />
                  <div className="min-w-0">
                    <p className="text-xs font-bold leading-tight">Giao tận nơi</p>
                    <p className="text-[9px] text-[#8B7E74] mt-0.5">Shipper giao nóng • ~{prepTimeMinutes + 15} phút</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setOrderType('pickup')}
                  className={`flex items-center gap-2 p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    orderType === 'pickup'
                      ? 'bg-amber-50 dark:bg-amber-950/30 border-[#D97706] text-[#2D241E] dark:text-[#FAF8F5]'
                      : 'bg-[#FAF8F5] dark:bg-[#150F0D] border-[#E5E1D8] dark:border-[#2D2321] text-[#8B7E74] hover:border-[#D97706]/50'
                  }`}
                >
                  <Store className={`w-4 h-4 shrink-0 ${orderType === 'pickup' ? 'text-[#D97706]' : 'text-[#8B7E74]'}`} />
                  <div className="min-w-0">
                    <p className="text-xs font-bold leading-tight">Tự đến quán lấy</p>
                    <p className="text-[9px] text-emerald-600 font-semibold mt-0.5">Miễn phí ship • ~{prepTimeMinutes} phút</p>
                  </div>
                </button>
              </div>
              <p className="text-[10px] text-[#8B7E74] dark:text-[#B2A496] leading-relaxed pt-0.5">
                Dùng bữa trực tiếp tại quán? Quý khách vui lòng gọi món với nhân viên tại bàn — quản lý quán sẽ xác nhận món ra bàn và thanh toán trực tiếp tại quầy.
              </p>
            </div>

            {/* Delivery Information */}
            <div className="bg-white dark:bg-[#1C1311] border border-[#E5E1D8] dark:border-[#2D2321] rounded-xl p-3 space-y-3">
              <h4 className="text-[10px] font-bold text-[#8B7E74] uppercase tracking-wider flex items-center gap-1">
                <MapPin className="w-3 h-3" /> Thông Tin Giao Hàng
              </h4>

              {user && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomerName(user.fullName || user.username);
                    setPhone(user.phone || '');
                    setAddress(user.address || '');
                    setAddressVerified(false);
                  }}
                  className="flex items-center gap-1.5 text-[10px] text-[#D97706] font-bold hover:underline"
                >
                  <UserIcon className="w-3 h-3" /> Sử dụng thông tin từ tài khoản
                </button>
              )}

              <div>
                <label className="block text-[10px] font-semibold text-[#3E2F26] dark:text-[#EAE3D2] mb-0.5">Tên người nhận</label>
                <input
                  type="text"
                  value={customerName}
                  onChange={e => setCustomerName(e.target.value)}
                  className="w-full text-xs p-2 rounded-lg border border-[#E5E1D8] dark:border-[#2D2321] bg-[#FAF8F5] dark:bg-[#150F0D] text-[#2D241E] dark:text-[#FAF8F5] focus:outline-[#D97706]"
                  placeholder="Nhập tên người nhận"
                />
                {nameWarning && <p className="text-xs text-red-500 italic mt-0.5">Tên phải có ít nhất 2 ký tự</p>}
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-[#3E2F26] dark:text-[#EAE3D2] mb-0.5">
                  <Phone className="w-3 h-3 inline mr-0.5" /> Số điện thoại
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  className="w-full text-xs p-2 rounded-lg border border-[#E5E1D8] dark:border-[#2D2321] bg-[#FAF8F5] dark:bg-[#150F0D] text-[#2D241E] dark:text-[#FAF8F5] focus:outline-[#D97706]"
                  placeholder="Nhập số điện thoại"
                />
                {phoneWarning && <p className="text-xs text-red-500 italic mt-0.5">SĐT phải là 10 số Việt Nam (bắt đầu 03, 05, 07, 08, 09)</p>}
              </div>
              {orderType === 'delivery' ? (
                <div>
                  <label className="block text-[10px] font-semibold text-[#3E2F26] dark:text-[#EAE3D2] mb-0.5">
                    <MapPin className="w-3 h-3 inline mr-0.5" /> Địa chỉ giao hàng
                  </label>
                  <textarea
                    value={address}
                    onChange={e => setAddress(e.target.value)}
                    rows={2}
                    className="w-full text-xs p-2 rounded-lg border border-[#E5E1D8] dark:border-[#2D2321] bg-[#FAF8F5] dark:bg-[#150F0D] text-[#2D241E] dark:text-[#FAF8F5] focus:outline-[#D97706]"
                    placeholder="Số nhà, tên đường, phường/xã, quận/huyện"
                  />
                  {addressWarning && <p className="text-xs text-red-500 italic mt-0.5">Địa chỉ phải có ít nhất 5 ký tự</p>}
                  {matchedArea && (
                    <p className="text-[10px] text-emerald-600 font-medium mt-1 flex items-center gap-1">
                      <Check className="w-3 h-3" /> Khu vực: {matchedArea.name}
                    </p>
                  )}
                  {address.trim() && !matchedArea && deliveryAreas.length > 0 && (
                    <p className="text-[10px] text-red-600 font-medium mt-1 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" /> Địa chỉ ngoài khu vực giao hàng hỗ trợ
                    </p>
                  )}
                  {address.trim() && (
                    <label className="flex items-center gap-2 mt-2 p-2 rounded-lg border border-[#E5E1D8] dark:border-[#2D2321] cursor-pointer hover:bg-[#FAF8F5] dark:hover:bg-[#211715] text-xs">
                      <input
                        type="checkbox"
                        checked={addressVerified}
                        onChange={e => setAddressVerified(e.target.checked)}
                        className="text-[#D97706]"
                      />
                      <span className="font-medium">Địa chỉ nằm trong khu vực giao hàng</span>
                    </label>
                  )}
                  {address.trim() && !addressVerified && (
                    <p className="text-[10px] text-red-600 font-medium mt-1 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" /> Vui lòng xác nhận địa chỉ nằm trong khu vực giao hàng
                    </p>
                  )}
                </div>
              ) : (
                <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/40 text-[11px] text-emerald-800 dark:text-emerald-300 flex items-start gap-2">
                  <Store className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                  <span>Nhận món trực tiếp tại Quán Bánh Canh Cá Lóc Miền Trung. Phí giao hàng 0đ, món sẵn sàng sau khoảng {prepTimeMinutes} phút.</span>
                </div>
              )}

              <div>
                <label className="block text-[10px] font-semibold text-[#3E2F26] dark:text-[#EAE3D2] mb-0.5">
                  <MessageSquare className="w-3 h-3 inline mr-0.5" /> Ghi chú cho bếp & tài xế
                </label>
                <textarea
                  value={orderNotes}
                  onChange={e => setOrderNotes(e.target.value)}
                  rows={2}
                  className="w-full text-xs p-2 rounded-lg border border-[#E5E1D8] dark:border-[#2D2321] bg-[#FAF8F5] dark:bg-[#150F0D] text-[#2D241E] dark:text-[#FAF8F5] focus:outline-[#D97706]"
                  placeholder="Ví dụ: Để nước dùng riêng, gọi trước khi giao..."
                />
              </div>
            </div>

            {/* Promo Code */}
            <div className="bg-white dark:bg-[#1C1311] border border-[#E5E1D8] dark:border-[#2D2321] rounded-xl p-3 space-y-2">
              <h4 className="text-[10px] font-bold text-[#8B7E74] uppercase tracking-wider flex items-center gap-1">
                <Tag className="w-3 h-3" /> Mã Giảm Giá
              </h4>
              {!appliedPromo ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={promoInput}
                    onChange={e => { setPromoInput(e.target.value); setPromoError(''); }}
                    placeholder="Nhập mã (VD: HUEMON)"
                    className="flex-1 text-xs p-2 rounded-lg border border-[#E5E1D8] dark:border-[#2D2321] bg-[#FAF8F5] dark:bg-[#150F0D] text-[#2D241E] dark:text-[#FAF8F5] uppercase focus:outline-[#D97706]"
                  />
                  <button
                    type="button"
                    onClick={handleValidatePromo}
                    disabled={promoValidating}
                    className="bg-[#2D241E] hover:bg-[#D97706] disabled:bg-[#8B7E74]/50 text-white font-bold text-xs px-3 py-2 rounded-lg transition-all"
                  >
                    {promoValidating ? (
                      <span className="w-3 h-3 border-2 border-white/40 border-t-white rounded-full animate-spin inline-block" />
                    ) : 'Áp dụng'}
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between p-2 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/30 rounded-lg text-xs">
                  <div className="flex items-center gap-1.5">
                    <Check className="w-3 h-3 text-emerald-600" />
                    <span className="font-bold">{appliedPromo.code}</span>
                    <span className="text-[#8B7E74] text-[10px]">({appliedPromo.name})</span>
                  </div>
                  <button type="button" onClick={handleRemovePromo} className="text-[#8B7E74] hover:text-red-600 font-bold text-[10px]">Xóa</button>
                </div>
              )}
              {promoError && <p className="text-[10px] text-red-600 font-medium">{promoError}</p>}
            </div>

            {/* Member Voucher */}
            {user && (
              <div className="bg-white dark:bg-[#1C1311] border border-[#E5E1D8] dark:border-[#2D2321] rounded-xl p-3 space-y-2">
                <h4 className="text-[10px] font-bold text-[#8B7E74] uppercase tracking-wider flex items-center gap-1">
                  <Ticket className="w-3 h-3" /> Voucher Thành Viên
                </h4>
                {loadingVouchers ? (
                  <div className="flex items-center gap-2 text-xs text-[#8B7E74]">
                    <span className="w-3 h-3 border-2 border-[#D97706]/40 border-t-[#D97706] rounded-full animate-spin inline-block" />
                    Đang tải voucher...
                  </div>
                ) : vouchers.filter(v => v.status === 'available' && new Date(v.expiresAt) > new Date()).length === 0 ? (
                  <p className="text-[10px] text-[#8B7E74]">Không có voucher khả dụng</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {vouchers.filter(v => v.status === 'available' && new Date(v.expiresAt) > new Date()).map(v => {
                      const isSelected = selectedVoucher?.id === v.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setSelectedVoucher(isSelected ? null : v)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[10px] font-bold transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-[#D97706] text-white border-[#D97706]'
                              : 'bg-white dark:bg-[#1C1311] border-[#E5E1D8] dark:border-[#2D2321] text-[#2D241E] dark:text-[#FAF8F5] hover:border-[#D97706]'
                          }`}
                        >
                          <span>{v.discountPercent}%</span>
                          <span className="font-mono truncate max-w-[80px]">{v.code}</span>
                          {v.maxDiscount > 0 && <span className="opacity-70">(tối đa {v.maxDiscount.toLocaleString('vi-VN')}đ)</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Payment Method */}
            <div className="bg-white dark:bg-[#1C1311] border border-[#E5E1D8] dark:border-[#2D2321] rounded-2xl p-4 space-y-2">
              <h3 className="text-xs font-bold text-[#6B5E54] dark:text-[#B2A496] uppercase tracking-wider">Phương Thức Thanh Toán</h3>
              <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-[#E5E1D8] dark:border-[#2D2321] cursor-pointer hover:bg-[#FAF8F5] dark:hover:bg-[#211715] text-xs">
                <input type="radio" name="pay" checked={paymentMethod === 'cod'} onChange={() => setPaymentMethod('cod')} className="text-[#D97706]" />
                <span className="font-semibold">Tiền mặt khi nhận hàng (COD)</span>
              </label>
              <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-[#E5E1D8] dark:border-[#2D2321] cursor-pointer hover:bg-[#FAF8F5] dark:hover:bg-[#211715] text-xs">
                <input type="radio" name="pay" checked={paymentMethod === 'momo'} onChange={() => setPaymentMethod('momo')} className="text-[#D97706]" />
                <span className="font-semibold">Ví MoMo (Quét QR)</span>
              </label>
            </div>
        </div>

        {/* RIGHT COLUMN: Sticky Order Items Summary + Invoice Breakdown + Confirm CTA */}
        <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-20">
            {/* Order Items Summary */}
            <div className="bg-white dark:bg-[#1C1311] border border-[#E5E1D8] dark:border-[#2D2321] rounded-2xl p-4">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-xs font-bold text-[#6B5E54] dark:text-[#B2A496] uppercase tracking-wider">
                  Đơn hàng ({totalItemCount} món)
                </h3>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#B45309] dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 px-2.5 py-0.5 rounded-full">
                  <Clock className="w-3 h-3" aria-hidden="true" /> Thời gian dự kiến: ~{etaMinutes} phút
                </span>
              </div>
              <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                {cartItems.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-2.5 text-xs border-b border-[#F3F0E9] dark:border-[#2D2321] pb-2.5 last:border-0">
                    <span className="font-mono font-bold text-[#B45309] dark:text-amber-400 shrink-0 w-5">{item.quantity}x</span>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-[#2D241E] dark:text-[#FAF8F5] truncate">{item.product.name}</p>
                      {item.selectedOptions && item.selectedOptions.length > 0 && (
                        <p className="text-[11px] text-[#6B5E54] dark:text-[#B2A496] truncate">
                          {item.selectedOptions.map(o => o.name).join(', ')}
                        </p>
                      )}
                      {item.toppings && item.toppings.length > 0 && (
                        <p className="text-[11px] text-[#9A5B13] dark:text-amber-400 truncate">
                          Ăn kèm: {item.toppings.map(t => t.name).join(', ')}
                        </p>
                      )}
                      {item.notes && (
                        <p className="text-[11px] text-[#6B5E54] dark:text-[#B2A496] italic truncate">Ghi chú: {item.notes}</p>
                      )}
                    </div>
                    <span className="font-bold text-[#2D241E] dark:text-[#FAF8F5] shrink-0">
                      {((item.product.price + (item.toppings || []).reduce((s, t) => s + t.price, 0) + (item.selectedOptions || []).reduce((s, o) => s + o.price, 0)) * item.quantity).toLocaleString('vi-VN')}đ
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Invoice Breakdown */}
            <div className="bg-white dark:bg-[#1C1311] border border-[#E5E1D8] dark:border-[#2D2321] rounded-2xl p-4 space-y-2">
              <h3 className="text-xs font-bold text-[#6B5E54] dark:text-[#B2A496] uppercase tracking-wider mb-2">Chi Tiết Hóa Đơn</h3>
              <div className="flex justify-between text-xs">
                <span className="text-[#6B5E54] dark:text-[#B2A496]">Tạm tính ({totalItemCount} món):</span>
                <span className="font-bold">{totalAmount.toLocaleString('vi-VN')}đ</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-[#6B5E54] dark:text-[#B2A496]">Phí giao hàng:</span>
                <span className="font-bold">{shippingFee > 0 ? `${shippingFee.toLocaleString('vi-VN')}đ` : <span className="text-emerald-600 text-xs">Miễn phí</span>}</span>
              </div>
              {membershipDiscount > 0 && (
                <div className="flex justify-between text-xs text-[#B45309] dark:text-amber-400 font-bold">
                  <span className="flex items-center gap-1"><Award className="w-3.5 h-3.5" /> Giảm hạng thành viên:</span>
                  <span>-{membershipDiscount.toLocaleString('vi-VN')}đ</span>
                </div>
              )}
              {appliedPromo && (
                <div className="flex justify-between text-xs text-emerald-700 dark:text-emerald-400 font-bold">
                  <span>Giảm giá ({appliedPromo.code}):</span>
                  <span>-{promoDiscount.toLocaleString('vi-VN')}đ</span>
                </div>
              )}
              {selectedVoucher && voucherDiscount > 0 && (
                <div className="flex justify-between text-xs text-[#B45309] dark:text-amber-400 font-bold">
                  <span className="flex items-center gap-1"><Ticket className="w-3.5 h-3.5" /> Voucher ({selectedVoucher.discountPercent}%):</span>
                  <span>-{voucherDiscount.toLocaleString('vi-VN')}đ</span>
                </div>
              )}
              <div className="h-px bg-[#E5E1D8] dark:bg-[#2D2321] my-1" />
              <div className="flex justify-between text-sm items-baseline">
                <span className="font-bold">Tổng thanh toán:</span>
                <span className="font-black text-lg text-[#B45309] dark:text-amber-400">{finalTotal.toLocaleString('vi-VN')}đ</span>
              </div>
            </div>

            {/* Footer CTA */}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={onClose}
                className="w-1/3 bg-white dark:bg-[#1C1311] border border-[#E5E1D8] dark:border-[#2D2321] hover:bg-[#F3EFE6] dark:hover:bg-[#251A18] text-[#3E2F26] dark:text-[#EAE3D2] py-3.5 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                Chỉnh sửa
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={!isFormValid}
                className="w-2/3 bg-[#D97706] hover:bg-[#B45309] disabled:bg-[#8B7E74]/50 text-white py-3.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                Xác Nhận & Đặt Hàng • {finalTotal.toLocaleString('vi-VN')}đ
              </button>
            </div>
        </div>
      </div>

    </div>
  );
}
