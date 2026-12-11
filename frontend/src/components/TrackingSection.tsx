import React, { useState, useEffect, useRef } from 'react';
import { Order, OrderStatus, ProductReview, User, Driver } from '../types';
import {
  Clock,
  Phone,
  MapPin,
  Navigation,
  MessageCircle,
  Send,
  Check,
  Star,
  Store,
  UtensilsCrossed,
  Truck,
  Copy,
  Search,
  Receipt,
  User as UserIcon,
  ShieldAlert,
  ChefHat,
  PackageCheck,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { MapComponent } from './MapComponent';
import { formatOrderCode, formatUserCode, matchesOrderIdentifier } from '../utils/codes';

interface TrackingSectionProps {
  activeOrders: Order[];
  onSendMessage: (orderId: string, text: string) => void;
  chatHistory: Record<string, { sender: string; text: string; timestamp: string }[]>;
  reviews: ProductReview[];
  onAddReview: (review: Omit<ProductReview, 'id' | 'createdAt'>) => void;
  currentUser: User | null;
  onCancelOrder?: (orderId: string) => void;
  onConfirmReceived?: (orderId: string) => void;
  drivers?: Driver[];
  selectedOrderId?: string | null;
  onSelectOrder?: (orderId: string | null) => void;
  ordersLoaded?: boolean;
}

export function TrackingSection({
  activeOrders,
  onSendMessage,
  chatHistory,
  reviews,
  onAddReview,
  currentUser,
  onCancelOrder,
  onConfirmReceived,
  drivers = [],
  selectedOrderId = null,
  onSelectOrder,
  ordersLoaded = true,
}: TrackingSectionProps) {
  const [searchId, setSearchId] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [listFilter, setListFilter] = useState<'all' | 'active' | 'history'>('all');
  const [copiedOrderCode, setCopiedOrderCode] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // States for reviews submission of each dish
  const [ratingInputs, setRatingInputs] = useState<Record<string, number>>({});
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});

  const prevOrderIdsRef = useRef<string[]>([]);

  const selectOrderAndSyncUrl = (order: Order | null) => {
    setSelectedOrder(order);
    onSelectOrder?.(order ? order.id : null);
  };

  // Smoothly manage order selection, URL deep-link ownership guard, and account-switch cleanup
  useEffect(() => {
    const currentIds = activeOrders.map(o => o.id);
    const prevIds = prevOrderIdsRef.current;

    // 1. If user has no orders, immediately clear any stale selected order (prevents cross-user leakage)
    if (activeOrders.length === 0) {
      if (selectedOrder !== null) {
        setSelectedOrder(null);
      }
      if (ordersLoaded && selectedOrderId) {
        setErrorMsg(`Không tìm thấy đơn hàng #${selectedOrderId} hoặc đơn này không thuộc tài khoản của bạn.`);
        onSelectOrder?.(null);
      }
      prevOrderIdsRef.current = currentIds;
      return;
    }

    // 2. Respect explicit URL ?orderId=... ONLY if it belongs to current user's activeOrders
    if (selectedOrderId) {
      const requested = activeOrders.find(o => matchesOrderIdentifier(o, selectedOrderId));
      if (requested) {
        if (
          !selectedOrder ||
          selectedOrder.id !== requested.id ||
          selectedOrder.status !== requested.status ||
          selectedOrder.deliveryProgress !== requested.deliveryProgress ||
          selectedOrder.deliveryStage !== requested.deliveryStage ||
          selectedOrder.paymentStatus !== requested.paymentStatus ||
          selectedOrder.driverId !== requested.driverId
        ) {
          setSelectedOrder(requested);
        }
        setErrorMsg('');
        prevOrderIdsRef.current = currentIds;
        return;
      } else if (ordersLoaded) {
        setErrorMsg(`Đơn hàng #${selectedOrderId} không tồn tại hoặc không thuộc tài khoản của bạn.`);
        const fallback = activeOrders.find(o => o.status !== 'completed' && o.status !== 'cancelled') || activeOrders[0];
        setSelectedOrder(fallback);
        onSelectOrder?.(fallback ? fallback.id : null);
        prevOrderIdsRef.current = currentIds;
        return;
      }
    }

    // 3. Auto-focus brand-new order just placed by this user
    const newOrderId = currentIds.find(id => !prevIds.includes(id));
    if (newOrderId && prevIds.length > 0) {
      const newOrder = activeOrders.find(o => o.id === newOrderId);
      if (newOrder) {
        selectOrderAndSyncUrl(newOrder);
        prevOrderIdsRef.current = currentIds;
        return;
      }
    }

    // 4. Sync existing selection — or clear/re-pick if previous selectedOrder no longer belongs to this user
    if (selectedOrder) {
      const synced = activeOrders.find(o => o.id === selectedOrder.id);
      if (!synced) {
        const fallback = activeOrders.find(o => o.status !== 'completed' && o.status !== 'cancelled') || activeOrders[0];
        selectOrderAndSyncUrl(fallback || null);
      } else if (
        synced.status !== selectedOrder.status ||
        synced.deliveryProgress !== selectedOrder.deliveryProgress ||
        synced.deliveryStage !== selectedOrder.deliveryStage ||
        synced.paymentStatus !== selectedOrder.paymentStatus ||
        synced.driverId !== selectedOrder.driverId
      ) {
        setSelectedOrder(synced);
      }
    } else {
      const activeOrder = activeOrders.find(o => o.status !== 'completed' && o.status !== 'cancelled');
      selectOrderAndSyncUrl(activeOrder || activeOrders[0]);
    }

    prevOrderIdsRef.current = currentIds;
  }, [activeOrders, selectedOrder, selectedOrderId, ordersLoaded]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchId.trim()) return;
    const found = activeOrders.find(o => matchesOrderIdentifier(o, searchId));
    if (found) {
      selectOrderAndSyncUrl(found);
      setErrorMsg('');
    } else {
      setErrorMsg('Không tìm thấy đơn hàng nào với mã này trong tài khoản của bạn!');
    }
  };

  const getStepStatus = (current: OrderStatus, step: OrderStatus) => {
    const sequence: OrderStatus[] = ['pending', 'preparing', 'shipping', 'completed'];
    const currentIndex = sequence.indexOf(current);
    const stepIndex = sequence.indexOf(step);

    if (current === 'cancelled') {
      return 'cancelled';
    }

    if (currentIndex >= stepIndex) {
      return 'completed';
    } else if (currentIndex + 1 === stepIndex) {
      return 'active';
    } else {
      return 'pending';
    }
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !selectedOrder) return;
    onSendMessage(selectedOrder.id, chatInput.trim());
    setChatInput('');
  };

  const getStatusText = (status: OrderStatus, orderType?: Order['orderType']) => {
    switch (status) {
      case 'pending': return 'Chờ Xác Nhận';
      case 'preparing': return 'Đang Chế Biến';
      case 'shipping': return 'Đang Giao Hàng';
      case 'completed': return orderType === 'pickup' ? 'Đã Nhận Tại Quán' : 'Giao Hàng Thành Công';
      case 'cancelled': return 'Đã Hủy';
      default: return status;
    }
  };

  const getStatusBadgeClasses = (status: OrderStatus) => {
    switch (status) {
      case 'shipping':
        return 'bg-sky-50 dark:bg-sky-950/35 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800/60';
      case 'completed':
        return 'bg-emerald-50 dark:bg-emerald-950/35 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60';
      case 'preparing':
        return 'bg-amber-50 dark:bg-amber-950/35 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800/60';
      case 'cancelled':
        return 'bg-red-50 dark:bg-red-950/35 text-red-700 dark:text-red-300 border-red-200 dark:border-red-900/60';
      default:
        return 'bg-[#F3E7D3] dark:bg-[#2C1B12] text-[#6B4423] dark:text-[#E3B463] border-[#D4BC96] dark:border-[#4A2E1E]';
    }
  };

  const ongoingOrders = activeOrders.filter(o => o.status !== 'completed' && o.status !== 'cancelled');
  const historyOrders = activeOrders.filter(o => o.status === 'completed' || o.status === 'cancelled');
  const customerDisplayCode = currentUser ? formatUserCode(currentUser.id, currentUser.userCode) : '';
  const selectedOrderCode = selectedOrder ? formatOrderCode(selectedOrder.id, selectedOrder.orderCode) : '';

  const effectiveProgress = selectedOrder
    ? selectedOrder.status === 'completed'
      ? 100
      : selectedOrder.status === 'cancelled'
        ? 0
        : selectedOrder.deliveryProgress && selectedOrder.deliveryProgress > 0
          ? selectedOrder.deliveryProgress
          : selectedOrder.status === 'shipping'
            ? 70
            : selectedOrder.status === 'preparing'
              ? 40
              : 15
    : 0;

  const isPickupOrder = selectedOrder?.orderType === 'pickup' || selectedOrder?.orderType === 'takeaway';

  return (
    <div className="w-full text-[#3E2F26] dark:text-[#EAE3D2] space-y-6">
      {/* WOOD-CRAFT COMMAND HEADER */}
      <div className="surface-wood-dark rounded-2xl border border-[#C88A2E]/45 px-5 sm:px-7 py-5 text-[#FAF3E6] shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[#E3B463] font-mono text-[10px] uppercase tracking-[0.2em] font-black">
                Theo dõi thời gian thực
              </span>
              {customerDisplayCode && (
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#1A0D07]/70 border border-[#C88A2E]/45 text-[#E3B463]">
                  Mã KH: {customerDisplayCode}
                </span>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#FAF3E6]">
              Hệ Thống Theo Dõi Đơn Hàng &amp; Tài Xế Luân Chuyển
            </h2>
            <p className="text-xs text-[#DFCBB2]/85">
              Tra cứu theo mã chuẩn <span className="font-mono text-[#E3B463]">BCHxxxxxx</span> để xem tiến độ nấu và vị trí shipper.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs shrink-0">
            <div className="px-3.5 py-2 rounded-xl bg-[#1A0D07]/65 border border-[#C88A2E]/35 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              <span className="text-[#DFCBB2]">Đang xử lý:</span>
              <span className="font-mono font-black text-[#E3B463]">{ongoingOrders.length}</span>
            </div>
            <div className="px-3.5 py-2 rounded-xl bg-[#1A0D07]/65 border border-[#C88A2E]/35 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span className="text-[#DFCBB2]">Lịch sử:</span>
              <span className="font-mono font-black text-[#FAF3E6]">{historyOrders.length}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Search & Order selection */}
        <div className="lg:col-span-4 space-y-5">
          {/* Quick Lookup Box */}
          <div className="bg-[#FDF8EF] dark:bg-[#1A100B] p-4 rounded-2xl border border-[#D4BC96] dark:border-[#3D2518] shadow-xs">
            <h3 className="font-bold text-xs uppercase tracking-wider text-[#6B503B] dark:text-[#E3B463] mb-2.5 flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5" /> Tra Cứu Đơn Hàng Nhanh
            </h3>
            <form onSubmit={handleSearch} className="flex gap-2">
              <input
                type="text"
                placeholder="Ví dụ: BCH000001"
                value={searchId}
                onChange={(e) => setSearchId(e.target.value)}
                className="flex-1 text-xs font-mono p-2.5 rounded-xl border border-[#D4BC96] dark:border-[#4A2E1E] bg-white dark:bg-[#120A07] text-[#2B170E] dark:text-[#FAF3E6] focus:outline-none focus:border-[#9A5B13]"
              />
              <button
                type="submit"
                className="bg-[#2B170E] dark:bg-[#C88A2E] hover:bg-[#A82A1D] dark:hover:bg-[#B47A24] text-[#FAF3E6] text-xs px-4 rounded-xl font-bold transition-colors cursor-pointer"
              >
                Tìm
              </button>
            </form>
            {errorMsg && (
              <p role="alert" className="text-red-600 dark:text-red-400 text-[11px] mt-2 font-medium flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span>{errorMsg}</span>
              </p>
            )}
          </div>

          {/* Order List Panel */}
          <div className="bg-[#FDF8EF] dark:bg-[#1A100B] p-4 rounded-2xl border border-[#D4BC96] dark:border-[#3D2518] shadow-xs space-y-5">
            {/* Compact Filter Switch */}
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#EFE3CE]/70 dark:bg-[#120A07] border border-[#E2CFAF] dark:border-[#332016]">
              {[
                { key: 'all' as const, label: `Tất cả (${activeOrders.length})` },
                { key: 'active' as const, label: `Đang chạy (${ongoingOrders.length})` },
                { key: 'history' as const, label: `Lịch sử (${historyOrders.length})` },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setListFilter(tab.key)}
                  className={`py-1.5 px-2 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                    listFilter === tab.key
                      ? 'bg-[#2B170E] text-[#FAF3E6] shadow-2xs'
                      : 'text-[#6B503B] dark:text-[#CDBB9E] hover:text-[#2B170E]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Active section */}
            {listFilter !== 'history' && (
              <div>
                <h3 className="font-bold text-[11px] uppercase tracking-wider text-[#9A5B13] dark:text-[#E3B463] mb-2.5 flex items-center justify-between">
                  <span>Đơn Đang Hoạt Động</span>
                  <span className="font-mono text-[10px] opacity-80">{ongoingOrders.length}</span>
                </h3>
                {ongoingOrders.length === 0 ? (
                  <p className="text-[11px] text-[#8B7E74] dark:text-[#B2A496] italic py-2">
                    Không có đơn hàng nào đang nấu hoặc đang giao.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {ongoingOrders.map((o) => {
                      const code = formatOrderCode(o.id, o.orderCode);
                      const qty = o.items.reduce((s, it) => s + it.quantity, 0);
                      const isSelected = selectedOrder?.id === o.id;
                      return (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() => selectOrderAndSyncUrl(o)}
                          className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
                            isSelected
                              ? 'bg-white dark:bg-[#261710] border-[#C88A2E] ring-2 ring-[#C88A2E]/25 shadow-xs'
                              : 'bg-white/75 dark:bg-[#140C08] border-[#E2CFAF] dark:border-[#332016] hover:border-[#C88A2E]/60'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-mono font-black text-[#2B170E] dark:text-[#FAF3E6]">
                              {code}
                            </span>
                            <span
                              className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${getStatusBadgeClasses(o.status)}`}
                            >
                              {getStatusText(o.status, o.orderType)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-[#6B503B] dark:text-[#B2A496]">
                            <span className="inline-flex items-center gap-1">
                              {o.orderType === 'pickup' ? (
                                <Store className="w-3 h-3 text-[#9A5B13]" />
                              ) : (
                                <Truck className="w-3 h-3 text-[#9A5B13]" />
                              )}
                              {o.orderType === 'pickup' ? 'Tự lấy' : 'Giao tận nơi'} · {qty} món
                            </span>
                            <span className="font-bold text-[#A82A1D] dark:text-[#E3B463]">
                              {o.totalAmount.toLocaleString('vi-VN')}₫
                            </span>
                          </div>
                          <p className="text-[10px] text-[#8B7E74] dark:text-[#A59484]">
                            {o.createdAt
                              ? new Date(o.createdAt).toLocaleString('vi-VN', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                  day: '2-digit',
                                  month: '2-digit',
                                })
                              : ''}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* History section */}
            {listFilter !== 'active' && (
              <div className={listFilter === 'all' ? 'pt-4 border-t border-[#E2CFAF] dark:border-[#332016]' : ''}>
                <h3 className="font-bold text-[11px] uppercase tracking-wider text-[#2B170E] dark:text-[#FAF3E6] mb-2.5">
                  Lịch Sử Mua Hàng ({historyOrders.length})
                </h3>
                {historyOrders.length === 0 ? (
                  <p className="text-[11px] text-[#8B7E74] dark:text-[#B2A496] italic py-2">
                    Chưa có đơn hàng nào hoàn thành trước đó.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {historyOrders.map((o) => {
                      const code = formatOrderCode(o.id, o.orderCode);
                      const isSelected = selectedOrder?.id === o.id;
                      return (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() => selectOrderAndSyncUrl(o)}
                          className={`w-full text-left p-2.5 rounded-xl border text-xs transition-all cursor-pointer flex justify-between items-center gap-2 ${
                            isSelected
                              ? 'bg-white dark:bg-[#261710] border-[#C88A2E] ring-2 ring-[#C88A2E]/25'
                              : 'bg-white/75 dark:bg-[#140C08] border-[#E2CFAF] dark:border-[#332016] hover:border-[#C88A2E]/60'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="text-[11px] font-mono font-black text-[#2B170E] dark:text-[#FAF3E6] block">
                              {code}
                            </span>
                            <p className="text-[10px] text-[#8B7E74] dark:text-[#B2A496] mt-0.5">
                              {o.createdAt ? new Date(o.createdAt).toLocaleDateString('vi-VN') : ''} ·{' '}
                              <span className="font-semibold text-[#5C4332] dark:text-[#E3B463]">
                                {o.totalAmount.toLocaleString('vi-VN')}₫
                              </span>
                            </p>
                          </div>
                          <span
                            className={`text-[9px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${getStatusBadgeClasses(o.status)}`}
                          >
                            {o.status === 'completed' ? 'Thành Công' : 'Đã Hủy'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Order Detail, Live Stepper, Map, Invoice, Review & Chat */}
        <div className="lg:col-span-8">
          {selectedOrder ? (
            <div className="space-y-5">
              {/* ORDER DETAILS & STEPPER CARD */}
              <div className="bg-white dark:bg-[#160E0A] p-5 sm:p-6 rounded-2xl border border-[#D4BC96] dark:border-[#3D2518] shadow-sm space-y-5">
                {/* Order Summary Header */}
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFE3CE] dark:border-[#2E1C13] pb-4">
                  <div className="space-y-1.5">
                    <span className="text-[11px] text-[#8B7E74] dark:text-[#B2A496] font-medium block">
                      Theo dõi mã đơn:
                    </span>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-xl font-mono font-black text-[#2B170E] dark:text-[#FAF3E6] tracking-tight">
                        {selectedOrderCode}
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(selectedOrderCode).catch(() => {});
                          setCopiedOrderCode(true);
                          setTimeout(() => setCopiedOrderCode(false), 1800);
                        }}
                        className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-lg bg-[#FDF8EF] dark:bg-[#261710] border border-[#D4BC96] dark:border-[#4A2E1E] text-[#6B503B] dark:text-[#E3B463] hover:border-[#9A5B13] cursor-pointer transition-colors"
                        title="Sao chép mã đơn hàng"
                      >
                        {copiedOrderCode ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedOrderCode ? 'Đã chép' : 'Sao chép'}</span>
                      </button>

                      {selectedOrder.orderType === 'pickup' && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/40 text-[#9A5B13] dark:text-amber-300 border border-amber-300 dark:border-amber-800/60">
                          <Store className="w-3 h-3" /> Tự đến quán lấy
                        </span>
                      )}
                      {selectedOrder.orderType === 'dine-in' && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800/60">
                          <UtensilsCrossed className="w-3 h-3" /> Ăn tại quán
                          {selectedOrder.tableNumber ? ` · Bàn ${selectedOrder.tableNumber}` : ''}
                        </span>
                      )}
                      {(!selectedOrder.orderType || selectedOrder.orderType === 'delivery') && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800/60">
                          <Truck className="w-3 h-3" /> Giao tận nơi
                        </span>
                      )}
                    </div>
                    {selectedOrder.createdAt && (
                      <p className="text-[11px] text-[#8B7E74] dark:text-[#B2A496] flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        Đặt lúc {new Date(selectedOrder.createdAt).toLocaleString('vi-VN')}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col items-start sm:items-end gap-1">
                    <span className="text-[11px] text-[#8B7E74] dark:text-[#B2A496]">Tổng thanh toán</span>
                    <p className="text-xl font-black text-[#A82A1D] dark:text-[#E3B463]">
                      {selectedOrder.totalAmount.toLocaleString('vi-VN')}₫
                    </p>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-bold text-[#5C4332] dark:text-[#DFCBB2]">
                        {selectedOrder.paymentMethod === 'cod'
                          ? 'Tiền mặt (COD)'
                          : selectedOrder.paymentMethod === 'momo'
                            ? 'Ví MoMo'
                            : selectedOrder.paymentMethod}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          selectedOrder.paymentStatus === 'paid'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                            : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                        }`}
                      >
                        {selectedOrder.paymentStatus === 'paid' ? 'Đã thanh toán' : 'Chờ thanh toán'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* LIVE DELIVERY STAGE BANNER + PROGRESS BAR */}
                {selectedOrder.status === 'cancelled' ? (
                  <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/25 border border-red-200 dark:border-red-900/50 flex items-center gap-3 text-xs">
                    <XCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0" />
                    <div>
                      <p className="font-bold text-red-800 dark:text-red-300">Đơn hàng {selectedOrderCode} đã bị hủy</p>
                      <p className="text-[11px] text-red-700/80 dark:text-red-300/80 mt-0.5">
                        {selectedOrder.deliveryStage || 'Đơn hàng đã ngừng xử lý. Nếu có áp dụng mã khuyến mãi/voucher, hệ thống đã hoàn lại.'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-[#FDF8EF] dark:bg-[#1E120C] border border-[#E2CFAF] dark:border-[#3D2518] space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <Navigation className="w-4 h-4 text-[#9A5B13] dark:text-[#E3B463] shrink-0" />
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A5B13] dark:text-[#E3B463] block">
                            Cập nhật hành trình
                          </span>
                          <p className="font-semibold text-[#2B170E] dark:text-[#FAF3E6] mt-0.5">
                            {selectedOrder.deliveryStage || getStatusText(selectedOrder.status, selectedOrder.orderType)}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-mono font-black text-[#A82A1D] dark:text-[#E3B463] shrink-0">
                        {effectiveProgress}%
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#EFE3CE] dark:bg-[#2C1B12] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          selectedOrder.status === 'completed' ? 'bg-emerald-600' : 'bg-[#C88A2E]'
                        }`}
                        style={{ width: `${effectiveProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* CANCEL ORDER INLINE CONTROL FOR CURRENT CUSTOMER */}
                {selectedOrder.status === 'pending' && selectedOrder.orderType !== 'dine-in' && (
                  <div className="p-4 rounded-xl bg-red-50/80 dark:bg-red-950/20 border border-red-200 dark:border-red-900/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="space-y-0.5">
                      <p className="text-xs font-bold text-red-800 dark:text-red-300">Bạn muốn hủy đơn hàng này?</p>
                      <p className="text-[11px] text-red-700/80 dark:text-red-400/80 leading-normal">
                        Bếp chưa bắt đầu chế biến — bạn có thể hủy đơn ngay lúc này. Sau khi bếp nhận món sẽ không thể tự hủy.
                      </p>
                    </div>
                    {confirmCancelId === selectedOrder.id ? (
                      <div className="flex gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            if (onCancelOrder) {
                              onCancelOrder(selectedOrder.id);
                            }
                            setConfirmCancelId(null);
                          }}
                          className="bg-red-600 hover:bg-red-700 text-white font-bold text-[11px] py-2 px-3.5 rounded-xl shadow-xs transition-colors cursor-pointer"
                        >
                          Xác nhận hủy
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(null)}
                          className="bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700 font-bold text-[11px] py-2 px-3.5 rounded-xl transition-colors cursor-pointer"
                        >
                          Quay lại
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmCancelId(selectedOrder.id)}
                        className="bg-white dark:bg-red-950/40 hover:bg-red-600 text-red-600 dark:text-red-300 hover:text-white font-bold text-xs py-2 px-4 rounded-xl transition-colors shrink-0 border border-red-300 dark:border-red-800 cursor-pointer"
                      >
                        Hủy đơn hàng
                      </button>
                    )}
                  </div>
                )}

                {/* CONFIRM RECEIVED CONTROL FOR SHIPPING DELIVERY ORDERS */}
                {selectedOrder.status === 'shipping' &&
                  selectedOrder.orderType !== 'pickup' &&
                  selectedOrder.orderType !== 'dine-in' &&
                  onConfirmReceived && (
                    <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                      <div className="space-y-0.5">
                        <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">Đã nhận được món ăn?</p>
                        <p className="text-[11px] text-emerald-700 dark:text-emerald-400/80 leading-normal">
                          Xác nhận khi shipper đã giao đơn hàng tận tay để hoàn tất đơn và mở đánh giá món ăn.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onConfirmReceived(selectedOrder.id)}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-2 px-4 rounded-xl shadow-xs transition-colors shrink-0 cursor-pointer"
                      >
                        Đã nhận hàng
                      </button>
                    </div>
                  )}

                {/* ADAPTIVE GRAPHIC STEPPER */}
                {selectedOrder.status !== 'cancelled' && (
                  <div className={`grid ${isPickupOrder ? 'grid-cols-3' : 'grid-cols-4'} gap-2 relative py-2`}>
                    <div className="absolute top-7 left-[14%] right-[14%] h-0.5 bg-[#E2CFAF] dark:bg-[#3A2419] z-0" />

                    {/* Step 1: Pending */}
                    <div className="flex flex-col items-center text-center relative z-10">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center border-2 font-bold text-xs transition-all ${
                          getStepStatus(selectedOrder.status, 'pending') === 'completed'
                            ? 'bg-[#2B170E] dark:bg-[#E3B463] text-[#FAF3E6] dark:text-[#2B170E] border-[#2B170E] dark:border-[#E3B463]'
                            : 'bg-white dark:bg-[#1C1311] text-[#8B7E74] border-[#D4BC96] animate-pulse'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                      </div>
                      <span className="text-[11px] font-bold text-[#2B170E] dark:text-[#FAF3E6] mt-2 block">
                        Xác nhận
                      </span>
                      <span className="text-[9px] text-[#8B7E74] dark:text-[#B2A496]">Đã nhận đơn</span>
                    </div>

                    {/* Step 2: Preparing */}
                    <div className="flex flex-col items-center text-center relative z-10">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center border-2 font-bold text-xs transition-all ${
                          getStepStatus(selectedOrder.status, 'preparing') === 'completed'
                            ? 'bg-[#2B170E] dark:bg-[#E3B463] text-[#FAF3E6] dark:text-[#2B170E] border-[#2B170E] dark:border-[#E3B463]'
                            : getStepStatus(selectedOrder.status, 'preparing') === 'active'
                              ? 'bg-[#C88A2E] text-white border-[#C88A2E] animate-pulse'
                              : 'bg-white dark:bg-[#1C1311] text-[#8B7E74] border-[#D4BC96] dark:border-[#3D2518]'
                        }`}
                      >
                        <ChefHat className="w-4 h-4" />
                      </div>
                      <span className="text-[11px] font-bold text-[#2B170E] dark:text-[#FAF3E6] mt-2 block">
                        Làm Bánh
                      </span>
                      <span className="text-[9px] text-[#8B7E74] dark:text-[#B2A496]">Hầm súp củ nén</span>
                    </div>

                    {/* Step 3: Shipping (Delivery only) */}
                    {!isPickupOrder && (
                      <div className="flex flex-col items-center text-center relative z-10">
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center border-2 font-bold text-xs transition-all ${
                            getStepStatus(selectedOrder.status, 'shipping') === 'completed'
                              ? 'bg-[#2B170E] dark:bg-[#E3B463] text-[#FAF3E6] dark:text-[#2B170E] border-[#2B170E] dark:border-[#E3B463]'
                              : getStepStatus(selectedOrder.status, 'shipping') === 'active'
                                ? 'bg-[#C88A2E] text-white border-[#C88A2E] animate-pulse'
                                : 'bg-white dark:bg-[#1C1311] text-[#8B7E74] border-[#D4BC96] dark:border-[#3D2518]'
                          }`}
                        >
                          <Truck className="w-4 h-4" />
                        </div>
                        <span className="text-[11px] font-bold text-[#2B170E] dark:text-[#FAF3E6] mt-2 block">
                          Đang Giao
                        </span>
                        <span className="text-[9px] text-[#8B7E74] dark:text-[#B2A496]">Tài xế đang giao</span>
                      </div>
                    )}

                    {/* Final Step: Completed */}
                    <div className="flex flex-col items-center text-center relative z-10">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center border-2 font-bold text-xs transition-all ${
                          getStepStatus(selectedOrder.status, 'completed') === 'completed'
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white dark:bg-[#1C1311] text-[#8B7E74] border-[#D4BC96] dark:border-[#3D2518]'
                        }`}
                      >
                        <PackageCheck className="w-4 h-4" />
                      </div>
                      <span className="text-[11px] font-bold text-[#2B170E] dark:text-[#FAF3E6] mt-2 block">
                        Hoàn tất
                      </span>
                      <span className="text-[9px] text-[#8B7E74] dark:text-[#B2A496]">
                        {isPickupOrder ? 'Đã nhận tại quán' : 'Ăn ngon miệng'}
                      </span>
                    </div>
                  </div>
                )}

                {/* RECIPIENT & DELIVERY SUMMARY */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-[#FDF8EF] dark:bg-[#1E120C] border border-[#E2CFAF] dark:border-[#3D2518] text-xs">
                  <div className="flex items-start gap-2.5">
                    <UserIcon className="w-4 h-4 text-[#9A5B13] dark:text-[#E3B463] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#8B7E74] block">
                        Người nhận
                      </span>
                      <p className="font-bold text-[#2B170E] dark:text-[#FAF3E6]">{selectedOrder.customerName}</p>
                      {selectedOrder.phone && (
                        <p className="text-[11px] text-[#6B503B] dark:text-[#CDBB9E] font-mono">{selectedOrder.phone}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 text-[#9A5B13] dark:text-[#E3B463] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#8B7E74] block">
                        {isPickupOrder ? 'Điểm nhận món' : 'Địa chỉ giao hàng'}
                      </span>
                      <p className="font-semibold text-[#2B170E] dark:text-[#FAF3E6] leading-snug">
                        {selectedOrder.address || (isPickupOrder ? 'Quán Bánh Canh Cá Lóc Miền Trung' : '—')}
                      </p>
                    </div>
                  </div>
                </div>

                {/* INVOICE / BILL SECTION */}
                <div className="p-4 sm:p-5 bg-[#FAF8F5] dark:bg-[#1C1311] rounded-xl border border-[#E2CFAF] dark:border-[#332016] text-xs">
                  <h4 className="font-bold text-sm text-[#2B170E] dark:text-[#FAF3E6] mb-3 flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-[#9A5B13] dark:text-[#E3B463]" />
                    Chi Tiết Hóa Đơn
                  </h4>
                  <div className="divide-y divide-[#E5E1D8] dark:divide-[#2D2321]">
                    {selectedOrder.items.map((it, idx) => (
                      <div key={idx} className="py-2.5 flex justify-between items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <span className="font-bold text-[#2B170E] dark:text-[#FAF3E6] truncate block">
                            {it.productName}
                          </span>
                          {it.noodleType && <span className="text-[10px] text-[#8B7E74]">Sợi: {it.noodleType}</span>}
                          {it.notes && <span className="text-[10px] text-[#8B7E74] italic block">{it.notes}</span>}
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-bold text-[#2B170E] dark:text-[#FAF3E6]">x{it.quantity}</span>
                          <span className="block text-[#A82A1D] dark:text-[#E3B463] font-extrabold">
                            {(it.price * it.quantity).toLocaleString('vi-VN')}₫
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 pt-3 border-t border-[#E2CFAF] dark:border-[#332016] space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-[#8B7E74]">Tạm tính:</span>
                      <span className="font-bold">{(selectedOrder.subtotal || selectedOrder.totalAmount).toLocaleString('vi-VN')}₫</span>
                    </div>
                    {selectedOrder.shippingFee ? (
                      <div className="flex justify-between">
                        <span className="text-[#8B7E74]">Phí giao hàng:</span>
                        <span className="font-bold">{selectedOrder.shippingFee.toLocaleString('vi-VN')}₫</span>
                      </div>
                    ) : null}
                    {selectedOrder.discountAmount ? (
                      <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                        <span>Giảm giá:</span>
                        <span className="font-bold">-{selectedOrder.discountAmount.toLocaleString('vi-VN')}₫</span>
                      </div>
                    ) : null}
                    {selectedOrder.membershipDiscount ? (
                      <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                        <span>Ưu đãi thành viên:</span>
                        <span className="font-bold">-{selectedOrder.membershipDiscount.toLocaleString('vi-VN')}₫</span>
                      </div>
                    ) : null}
                    <div className="flex justify-between text-sm pt-2 border-t border-[#E2CFAF] dark:border-[#332016]">
                      <span className="font-bold text-[#2B170E] dark:text-[#FAF3E6]">Tổng cộng:</span>
                      <span className="font-black text-[#A82A1D] dark:text-[#E3B463]">
                        {selectedOrder.totalAmount.toLocaleString('vi-VN')}₫
                      </span>
                    </div>
                    {selectedOrder.notes && (
                      <div className="pt-2 mt-2 border-t border-[#E2CFAF] dark:border-[#332016]">
                        <span className="text-[#8B7E74] block text-[10px] font-semibold">Ghi chú đơn hàng:</span>
                        <p className="text-[#2B170E] dark:text-[#FAF3E6] italic mt-0.5">{selectedOrder.notes}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* LEAFLET MAP — hidden after completed/cancelled or for dine-in/pickup */}
                {selectedOrder.status !== 'completed' &&
                  selectedOrder.status !== 'cancelled' &&
                  selectedOrder.orderType !== 'dine-in' &&
                  selectedOrder.orderType !== 'pickup' &&
                  (() => {
                    const assignedDriver = selectedOrder.driverId
                      ? drivers.find(d => String(d.id) === String(selectedOrder.driverId))
                      : undefined;
                    const hasDriverGps =
                      assignedDriver?.currentLat != null && assignedDriver?.currentLng != null;
                    const mapLat = hasDriverGps ? assignedDriver!.currentLat! : 10.85;
                    const mapLng = hasDriverGps ? assignedDriver!.currentLng! : 106.7719;
                    return (
                      <div className="rounded-xl h-56 border border-[#D4BC96] dark:border-[#3D2518] relative overflow-hidden">
                        <MapComponent lat={mapLat} lng={mapLng} zoom={15} />

                        {/* Shop Pin Point */}
                        <div className="absolute left-[30%] top-[45%] flex flex-col items-center z-[999] pointer-events-none">
                          <span className="bg-[#2B170E] text-[#FAF3E6] text-[9px] font-extrabold px-2 py-0.5 rounded shadow-xs mb-1">
                            Quán Bánh Canh Miền Trung
                          </span>
                          <div className="w-4 h-4 rounded-full bg-[#A82A1D] flex items-center justify-center border-2 border-white shadow-md animate-pulse">
                            <div className="w-1.5 h-1.5 bg-white rounded-full" />
                          </div>
                        </div>

                        {/* Customer Pin Point */}
                        <div className="absolute right-[20%] top-[25%] flex flex-col items-center z-[999] pointer-events-none">
                          <span className="bg-white dark:bg-[#150F0D] text-[#2B170E] dark:text-[#FAF3E6] text-[9px] font-extrabold px-2 py-0.5 rounded shadow-xs mb-1 border border-[#D4BC96]">
                            Điểm giao hàng
                          </span>
                          <div className="w-4 h-4 rounded-full bg-[#C88A2E] flex items-center justify-center border-2 border-white shadow-md">
                            <div className="w-1.5 h-1.5 bg-white rounded-full" />
                          </div>
                        </div>

                        {/* Shipper live marker */}
                        {selectedOrder.status === 'shipping' && (() => {
                          const progress = selectedOrder.deliveryProgress || 0;
                          const bikeLeft = 30 + (progress / 100) * (80 - 30);
                          const bikeTop = 45 - (progress / 100) * (45 - 25);
                          return (
                            <div
                              className="absolute flex flex-col items-center animate-bounce transition-all duration-500 ease-out z-[999] pointer-events-none"
                              style={{ left: `${bikeLeft}%`, top: `${bikeTop}%` }}
                            >
                              <span className="bg-sky-600 text-white text-[9px] px-2 py-0.5 rounded font-black shadow-lg">
                                Shipper ({progress}%)
                              </span>
                            </div>
                          );
                        })()}

                        {/* MAP OVERLAY STATS */}
                        <div className="absolute bottom-3 left-3 bg-white/95 dark:bg-[#150F0D]/95 backdrop-blur px-3 py-2 rounded-xl text-[10px] font-mono border border-[#D4BC96] dark:border-[#3D2518] shadow-xs z-[999]">
                          <p className="font-bold flex items-center gap-1.5 uppercase tracking-wider text-[#2B170E] dark:text-[#FAF3E6]">
                            <Clock className="w-3 h-3 text-[#C88A2E]" /> Trạng thái giao nhận
                          </p>
                          <p className="mt-0.5 font-bold text-[#9A5B13] dark:text-[#E3B463] font-sans">
                            {selectedOrder.status === 'shipping'
                              ? 'Tài xế đang giao hàng'
                              : selectedOrder.status === 'preparing'
                                ? 'Đang được chế biến'
                                : 'Chờ xác nhận'}
                          </p>
                        </div>
                      </div>
                    );
                  })()}

                {/* Driver information */}
                {selectedOrder.orderType !== 'pickup' &&
                selectedOrder.orderType !== 'dine-in' &&
                selectedOrder.driverId &&
                selectedOrder.status !== 'cancelled' ? (
                  <div className="p-4 bg-[#FDF8EF] dark:bg-[#1E120C] rounded-xl border border-[#D4BC96] dark:border-[#3D2518] flex justify-between items-center text-xs gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-[#2B170E] text-[#E3B463] flex items-center justify-center shrink-0">
                        <Truck className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        {(() => {
                          const driver = drivers.find(d => String(d.id) === String(selectedOrder.driverId));
                          const driverStatusLabel =
                            driver?.status === 'busy'
                              ? 'Đang giao hàng'
                              : driver?.status === 'available'
                                ? 'Sẵn sàng'
                                : 'Ngoại tuyến';
                          return driver ? (
                            <>
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="font-bold text-[#2B170E] dark:text-[#FAF3E6]">{driver.name}</p>
                                <span
                                  className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                                    driver.status === 'busy'
                                      ? 'bg-sky-100 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300'
                                      : driver.status === 'available'
                                        ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                                        : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300'
                                  }`}
                                >
                                  {driverStatusLabel}
                                </span>
                              </div>
                              <p className="text-[11px] text-[#6B503B] dark:text-[#B2A496] mt-0.5">
                                {driver.phone} &nbsp;|&nbsp; {driver.vehicle}
                                {driver.vehiclePlate ? ` • ${driver.vehiclePlate}` : ''}
                              </p>
                            </>
                          ) : (
                            <>
                              <p className="font-bold text-[#2B170E] dark:text-[#FAF3E6]">
                                Tài xế (ID: {selectedOrder.driverId})
                              </p>
                              <p className="text-[10px] text-[#8B7E74]">Đang tải thông tin tài xế...</p>
                            </>
                          );
                        })()}
                        <p className="text-[10px] text-[#8B7E74] dark:text-[#B2A496] mt-1">
                          {selectedOrder.deliveryStage || 'Tài xế đang nhận bánh canh chuẩn bị xuất phát.'}
                        </p>
                      </div>
                    </div>
                    {(() => {
                      const driver = drivers.find(d => String(d.id) === String(selectedOrder.driverId));
                      return driver ? (
                        <a
                          href={`tel:${driver.phone}`}
                          aria-label={`Gọi tài xế ${driver.name}`}
                          className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#2B170E] hover:bg-[#A82A1D] text-[#FAF3E6] rounded-xl text-[11px] font-bold transition-colors shrink-0"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Gọi shipper</span>
                        </a>
                      ) : null;
                    })()}
                  </div>
                ) : (
                  <div className="p-3 bg-[#FAF8F5] dark:bg-[#1C1311] rounded-xl border border-[#E2CFAF] dark:border-[#332016] text-center text-xs text-[#6B503B] dark:text-[#B2A496]">
                    {selectedOrder.status === 'cancelled'
                      ? 'Đơn hàng này đã bị hủy bỏ.'
                      : selectedOrder.orderType === 'dine-in'
                        ? `Đơn ăn tại quán${selectedOrder.tableNumber ? ` (Bàn ${selectedOrder.tableNumber})` : ''} — Món được phục vụ trực tiếp tại bàn.`
                        : selectedOrder.orderType === 'pickup'
                          ? 'Đơn tự đến quán lấy — Quán sẽ chuẩn bị nóng hổi sẵn sàng cho bạn tại quầy.'
                          : 'Chưa phân tài xế. Quán đang xác nhận và chuẩn bị nguyên liệu.'}
                  </div>
                )}
              </div>

              {/* INTERACTIVE RATING & REVIEW CARD (AFTER COMPLETED ORDER ONLY) */}
              {selectedOrder.status === 'completed' && (
                <div className="bg-white dark:bg-[#160E0A] p-5 sm:p-6 rounded-2xl border-2 border-[#C88A2E]/35 shadow-sm space-y-4">
                  <div className="border-b border-[#EFE3CE] dark:border-[#2E1C13] pb-3">
                    <span className="text-[10px] font-mono font-black text-[#9A5B13] dark:text-[#E3B463] uppercase tracking-wider block">
                      Ý kiến khách hàng · {selectedOrderCode}
                    </span>
                    <h4 className="font-serif text-lg font-bold text-[#2B170E] dark:text-[#FAF3E6]">
                      Đánh Giá &amp; Nhận Xét Món Ăn Đã Thưởng Thức
                    </h4>
                    <p className="text-[11px] text-[#6B503B] dark:text-[#B2A496]">
                      Mỗi món trong đơn hoàn tất được đánh giá 1 lần và hiển thị sau khi quán duyệt.
                    </p>
                  </div>

                  <div className="space-y-4">
                    {selectedOrder.items
                      .filter(item => !item.optionsText)
                      .map((item, idx) => {
                        const isReviewed = reviews.some(
                          r => r.orderId === selectedOrder.id && r.productName === item.productName
                        );
                        const itemReview = reviews.find(
                          r => r.orderId === selectedOrder.id && r.productName === item.productName
                        );
                        const currentRating = ratingInputs[item.productName] || 5;
                        const currentComment = commentInputs[item.productName] || '';

                        return (
                          <div
                            key={idx}
                            className="p-4 bg-[#FDF8EF] dark:bg-[#1E120C] rounded-xl border border-[#E2CFAF] dark:border-[#3D2518]"
                          >
                            <div className="flex justify-between items-start flex-wrap gap-2">
                              <div>
                                <span className="text-xs font-bold text-[#2B170E] dark:text-[#FAF3E6] block">
                                  {item.productName}
                                </span>
                                {item.noodleType && (
                                  <span className="text-[10px] bg-[#EFE3CE] dark:bg-[#2C1B12] text-[#2B170E] dark:text-[#E3B463] px-2 py-0.5 rounded font-bold mr-2 mt-1 inline-block">
                                    {item.noodleType}
                                  </span>
                                )}
                                {item.notes && (
                                  <span className="text-[10px] text-[#8B7E74] italic">
                                    Yêu cầu: "{item.notes}"
                                  </span>
                                )}
                              </div>

                              {isReviewed && itemReview && (
                                <div className="flex items-center text-amber-500 gap-1 text-xs font-bold bg-white dark:bg-[#160E0A] px-2.5 py-1 rounded-lg border border-[#E2CFAF] dark:border-[#3D2518]">
                                  <span>Đã gửi: {itemReview.rating}</span>
                                  <Star className="w-3.5 h-3.5 fill-current" />
                                </div>
                              )}
                            </div>

                            {isReviewed && itemReview ? (
                              <div className="mt-2.5 pt-2 border-t border-[#E2CFAF]/60 dark:border-[#332016] text-[11px]">
                                <p className="text-[#3E2F26] dark:text-[#EAE3D2] italic">
                                  "{itemReview.comment || 'Không có nhận xét văn bản.'}"
                                </p>
                                <span className="text-[10px] text-emerald-700 dark:text-emerald-400 block mt-1">
                                  ✓ Đã ghi nhận hệ thống
                                </span>
                              </div>
                            ) : (
                              <div className="mt-3.5 pt-3.5 border-t border-[#E2CFAF]/70 dark:border-[#332016]">
                                <div className="flex items-center gap-3 mb-3">
                                  <span className="text-[10px] font-bold text-[#3E2F26] dark:text-[#EAE3D2] uppercase">
                                    Đánh giá sao:
                                  </span>
                                  <div className="flex gap-1.5">
                                    {[1, 2, 3, 4, 5].map((star) => (
                                      <button
                                        key={star}
                                        type="button"
                                        onClick={() => setRatingInputs(prev => ({ ...prev, [item.productName]: star }))}
                                        className="transition-transform duration-100 active:scale-95 text-amber-500 hover:scale-110 cursor-pointer"
                                        title={`${star} sao`}
                                      >
                                        <Star
                                          className={`w-5 h-5 ${star <= currentRating ? 'fill-current' : 'text-gray-300 dark:text-gray-700'}`}
                                        />
                                      </button>
                                    ))}
                                  </div>
                                  <span className="text-[11px] font-bold text-[#9A5B13] dark:text-[#E3B463]">
                                    {currentRating} / 5 Điểm
                                  </span>
                                </div>

                                <div className="space-y-2">
                                  <textarea
                                    placeholder="Nhập lời nhận xét chân thực (Ví dụ: Bột lọc dẻo sần sật, cá béo ngọt thanh, không tanh...)"
                                    value={currentComment}
                                    onChange={(e) => setCommentInputs(prev => ({ ...prev, [item.productName]: e.target.value }))}
                                    className="w-full text-xs p-3 rounded-xl border border-[#D4BC96] dark:border-[#4A2E1E] bg-white dark:bg-[#120A07] text-[#2B170E] dark:text-[#FAF3E6] focus:outline-none focus:border-[#9A5B13]"
                                    rows={2}
                                  />
                                  <div className="text-right">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onAddReview({
                                          orderId: selectedOrder.id,
                                          productName: item.productName,
                                          customerName:
                                            currentUser?.username || selectedOrder.customerName || 'Khách Hàng Thân Thiết',
                                          rating: currentRating,
                                          comment: currentComment,
                                        });
                                      }}
                                      className="bg-[#2B170E] dark:bg-[#C88A2E] hover:bg-[#A82A1D] text-[#FAF3E6] text-[10px] uppercase font-black px-4 py-2 rounded-xl transition-colors shadow-xs cursor-pointer"
                                    >
                                      Lưu Nhận Xét Món Này ✓
                                    </button>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}

              {/* LIVE CHAT WITH THE KITCHEN / DRIVER */}
              <div className="bg-white dark:bg-[#160E0A] p-5 rounded-2xl border border-[#D4BC96] dark:border-[#3D2518] shadow-sm">
                <h4 className="font-bold text-sm text-[#2B170E] dark:text-[#FAF3E6] mb-3 flex items-center gap-2">
                  <MessageCircle className="w-4 h-4 text-[#9A5B13] dark:text-[#E3B463]" />
                  Chat trực tuyến với Shop &amp; Shipper
                </h4>

                {/* Chat window panel */}
                <div className="h-44 overflow-y-auto border border-[#E2CFAF] dark:border-[#332016] bg-[#FDF8EF] dark:bg-[#120A07] rounded-xl p-3 space-y-2 mb-3">
                  <div className="bg-amber-100/60 dark:bg-amber-950/25 p-2.5 rounded-lg text-[11px] text-[#3E2F26] dark:text-[#EAE3D2]">
                    <strong>Trợ lý Bánh Canh:</strong> Quý khách có thể nhắn trực tiếp cho bếp hoặc tài xế trong khi đơn{' '}
                    <span className="font-mono font-bold">{selectedOrderCode}</span> đang xử lý.
                  </div>

                  {(chatHistory[selectedOrder.id] || []).map((msg, i) => (
                    <div
                      key={i}
                      className={`flex flex-col text-[11px] max-w-[80%] rounded-xl p-2.5 ${
                        msg.sender === 'Customer'
                          ? 'bg-[#2B170E] dark:bg-[#C88A2E] text-[#FAF3E6] self-end ml-auto'
                          : 'bg-white dark:bg-[#1E120C] border border-[#E2CFAF] dark:border-[#3D2518] text-[#2B170E] dark:text-[#EAE3D2]'
                      }`}
                    >
                      <span className="font-bold mb-0.5 text-[9px] opacity-75">
                        {msg.sender === 'Customer' ? 'Bạn' : 'Nhà bếp / Shipper'}
                      </span>
                      <p>{msg.text}</p>
                      <span className="text-[9px] opacity-65 text-right mt-1">{msg.timestamp}</span>
                    </div>
                  ))}
                </div>

                {/* Input box (locked once order is completed or cancelled) */}
                {selectedOrder.status === 'completed' || selectedOrder.status === 'cancelled' ? (
                  <div className="p-2.5 rounded-xl bg-[#FDF8EF] dark:bg-[#1E120C] border border-[#E2CFAF] dark:border-[#332016] text-[11px] text-[#8B7E74] dark:text-[#B2A496] text-center">
                    Đơn hàng đã kết thúc — lịch sử trò chuyện ở chế độ chỉ xem.
                  </div>
                ) : (
                  <form onSubmit={handleSendChat} className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Nhập nội dung tin nhắn gửi tiệm bánh canh..."
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      className="flex-1 text-xs p-2.5 rounded-xl border border-[#D4BC96] dark:border-[#4A2E1E] bg-[#FDF8EF] dark:bg-[#120A07] text-[#2B170E] dark:text-[#FAF3E6] focus:outline-none focus:border-[#9A5B13]"
                    />
                    <button
                      type="submit"
                      aria-label="Gửi tin nhắn"
                      className="bg-[#A82A1D] hover:bg-[#8E2217] text-white px-3.5 py-2.5 rounded-xl transition-colors cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-[#FDF8EF] dark:bg-[#1A100B] p-12 text-center rounded-2xl border border-[#D4BC96] dark:border-[#3D2518] shadow-xs">
              <h3 className="font-serif font-bold text-lg text-[#2B170E] dark:text-[#FAF3E6]">
                Vui lòng chọn hoặc đặt một đơn
              </h3>
              <p className="text-xs text-[#6B503B] dark:text-[#B2A496] max-w-lg mx-auto mt-1.5">
                Đơn bánh canh cá lóc sau khi đặt sẽ được cấp mã tuần tự <span className="font-mono font-bold">BCHxxxxxx</span> và xuất hiện ngay bên cột trái!
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
