import React, { useState, useEffect, useRef } from 'react';
import { Order, OrderStatus, ProductReview, User, Driver } from '../types';
import { Clock, Phone, MapPin, Navigation, MessageCircle, Send, Check, Star, Store, UtensilsCrossed } from 'lucide-react';
import { MapComponent } from './MapComponent';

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
      const requested = activeOrders.find(o => o.id.toLowerCase() === selectedOrderId.toLowerCase());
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
    const found = activeOrders.find(o => o.id.toLowerCase() === searchId.trim().toLowerCase());
    if (found) {
      selectOrderAndSyncUrl(found);
      setErrorMsg('');
    } else {
      setErrorMsg('Không tìm thấy đơn hàng nào với mã này trong tài khoản của bạn!');
    }
  };

  const [errorMsg, setErrorMsg] = useState('');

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

  const getStatusText = (status: OrderStatus) => {
    switch (status) {
      case 'pending': return 'Chờ Xác Nhận';
      case 'preparing': return 'Đang Chế Biến';
      case 'shipping': return 'Đang Giao Hàng';
      case 'completed': return 'Giao Hàng Thành Công';
      case 'cancelled': return 'Đã Hủy';
      default: return status;
    }
  };

  return (
    <div className="w-full text-[#3E2F26] dark:text-[#EAE3D2]">
      {/* Header design pattern */}
      <div className="text-center max-w-4xl mx-auto mb-8">
        <span className="text-[#D97706] font-mono text-xs uppercase tracking-widest font-black">Chức năng thời gian thực</span>
        <h2 className="text-2xl font-serif font-bold text-[#2D241E] dark:text-[#FAF8F5] mt-1 mb-2">
          Hệ Thống Theo Dõi Đơn Hàng & Tài Xế Luân Chuyển
        </h2>
        <p className="text-xs text-[#8B7E74] dark:text-[#B2A496]">Nhập mã đơn để xem tiến độ nấu và vị trí của shipper</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* LEFT COLUMN: Search & Order selection */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white dark:bg-[#150F0D] p-5 rounded-2xl border border-[#E5E1D8] dark:border-[#2D2321] shadow-xs">
            <h3 className="font-bold text-sm text-[#2D241E] dark:text-[#FAF8F5] mb-3">Tra Cứu Đơn Hàng Nhanh</h3>
            <form onSubmit={handleSearch} className="flex gap-2">
              <input
                type="text"
                placeholder="Ví dụ: DH-1002"
                value={searchId}
                onChange={(e) => setSearchId(e.target.value)}
                className="flex-1 text-xs p-3 rounded-xl border border-[#E5E1D8] dark:border-[#2D2321] bg-[#FAF8F5] dark:bg-[#1C1311] text-[#2D241E] dark:text-[#FAF8F5] focus:outline-[#D97706]"
              />
              <button
                type="submit"
                className="bg-[#2D241E] dark:bg-[#FAF8F5] hover:bg-[#3E2F26] dark:hover:bg-[#EAE3D2] text-white dark:text-[#2D241E] text-xs px-4 rounded-xl font-bold transition-all"
              >
                Tìm
              </button>
            </form>
            {errorMsg && <p className="text-red-600 text-[10px] mt-2 font-medium">{errorMsg}</p>}
          </div>

          <div className="bg-white dark:bg-[#150F0D] p-5 rounded-2xl border border-[#E5E1D8] dark:border-[#2D2321] shadow-xs space-y-6">
            {/* Active section */}
            <div>
              <h3 className="font-bold text-xs uppercase tracking-wider text-[#D97706] mb-3">Đơn Đang Hoạt Động</h3>
              {activeOrders.filter(o => o.status !== 'completed' && o.status !== 'cancelled').length === 0 ? (
                <p className="text-[10px] text-[#8B7E74] dark:text-[#B2A496] italic">Không có đơn hàng nào đang nấu hoặc đang giao.</p>
              ) : (
                <div className="space-y-2">
                  {activeOrders.filter(o => o.status !== 'completed' && o.status !== 'cancelled').map((o) => (
                    <button
                      key={o.id}
                      onClick={() => selectOrderAndSyncUrl(o)}
                      className={`w-full text-left p-2.5 rounded-xl border text-xs transition-all flex justify-between items-center ${
                        selectedOrder?.id === o.id
                          ? 'bg-[#F3F0E9] dark:bg-[#251A18] border-[#D97706]'
                          : 'bg-white dark:bg-[#1C1311] border-[#E5E1D8] dark:border-[#2D2321] hover:bg-[#FAF8F5] dark:hover:bg-[#251917]'
                      }`}
                    >
                      <div>
                        <span className="text-[11px] font-mono font-black text-[#2D241E] dark:text-[#FAF8F5]">{o.id}</span>
                        <p className="text-[9px] text-[#8B7E74] dark:text-[#B2A496] mt-0.5">{o.createdAt ? new Date(o.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : ''}</p>
                      </div>
                      <span className={`text-[8px] font-black px-1.5 py-0.5 rounded-md uppercase ${
                        o.status === 'shipping' ? 'bg-sky-50 dark:bg-sky-950/30 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-900/30' :
                        o.status === 'completed' ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/30' :
                        o.status === 'preparing' ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900/30' :
                        'bg-[#F3F0E9] dark:bg-[#251A18] text-[#2D241E] dark:text-[#FAF8F5]'
                      }`}>
                        {getStatusText(o.status)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* History section */}
            <div className="pt-4 border-t border-[#F3F0E9] dark:border-[#2D2321]">
              <h3 className="font-bold text-xs uppercase tracking-wider text-[#2D241E] dark:text-[#FAF8F5] mb-3">Lịch Sử Mua Hàng ({activeOrders.filter(o => o.status === 'completed' || o.status === 'cancelled').length})</h3>
              {activeOrders.filter(o => o.status === 'completed' || o.status === 'cancelled').length === 0 ? (
                <p className="text-[10px] text-[#8B7E74] dark:text-[#B2A496] italic">Chưa có đơn hàng nào hoàn thành trước đó.</p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {activeOrders.filter(o => o.status === 'completed' || o.status === 'cancelled').map((o) => (
                    <button
                      key={o.id}
                      onClick={() => selectOrderAndSyncUrl(o)}
                      className={`w-full text-left p-2.5 rounded-xl border text-xs transition-all flex justify-between items-center ${
                        selectedOrder?.id === o.id
                          ? 'bg-[#F3F0E9] dark:bg-[#251A18] border-[#D97706]'
                          : 'bg-white dark:bg-[#1C1311] border-[#E5E1D8] dark:border-[#2D2321] hover:bg-[#FAF8F5] dark:hover:bg-[#251917]'
                      }`}
                    >
                      <div>
                        <span className="text-[11px] font-mono font-black text-[#2D241E] dark:text-[#FAF8F5]">{o.id}</span>
                        <p className="text-[9px] text-[#8B7E74] dark:text-[#B2A496] mt-0.5">{o.createdAt ? new Date(o.createdAt).toLocaleDateString('vi-VN') : ''}</p>
                      </div>
                      <span className={`text-[8px] font-black px-1.5 py-0.5 rounded-md ${
                        o.status === 'completed' ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-900/30' : 'bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400'
                      }`}>
                        {o.status === 'completed' ? 'Thành Công' : 'Đã Hủy'}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Real-Time Stepper & Interactive Simulation */}
        <div className="lg:col-span-8">
          {selectedOrder ? (
            <div className="space-y-6">
              {/* ORDER DETAILS & STEPPER */}
              <div className="bg-white dark:bg-[#150F0D] p-6 rounded-3xl border border-[#E5E1D8] dark:border-[#2D2321] shadow-xs">
                
                <div className="flex flex-wrap items-center justify-between border-b border-[#F3F0E9] dark:border-[#2D2321] pb-4 mb-6">
                  <div>
                    <span className="text-xs text-[#8B7E74] dark:text-[#B2A496] font-medium">Theo dõi mã đơn:</span>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      <h3 className="text-lg font-mono font-black text-[#2D241E] dark:text-[#FAF8F5]">{selectedOrder.id}</h3>
                      {selectedOrder.orderType === 'pickup' && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/40 text-[#D97706] border border-amber-200 dark:border-amber-900/50">
                          <Store className="w-3 h-3" /> Tự đến quán lấy
                        </span>
                      )}
                      {selectedOrder.orderType === 'dine-in' && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/50">
                          <UtensilsCrossed className="w-3 h-3" /> Ăn tại quán{selectedOrder.tableNumber ? ` · Bàn ${selectedOrder.tableNumber}` : ''}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-[#8B7E74] dark:text-[#B2A496] font-medium">Hình thức thanh toán:</span>
                    <p className="text-xs text-[#D97706] font-bold mt-0.5 capitalize font-sans">
                      {selectedOrder.paymentMethod === 'cod' ? 'Tiền mặt khi nhận (COD)' : 
                       selectedOrder.paymentMethod === 'momo' ? 'Ví MoMo' : 
                       selectedOrder.paymentMethod}
                    </p>
                  </div>
                </div>

                {/* LIVE DELIVERY STAGE BANNER */}
                {selectedOrder.deliveryStage && selectedOrder.status !== 'cancelled' && (
                  <div className="mb-6 p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 flex items-center gap-2.5 text-xs">
                    <Navigation className="w-4 h-4 text-[#D97706] shrink-0" />
                    <div className="flex-1 min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#D97706] block">Cập nhật hành trình</span>
                      <p className="font-semibold text-[#2D241E] dark:text-[#FAF8F5] mt-0.5">{selectedOrder.deliveryStage}</p>
                    </div>
                    {typeof selectedOrder.deliveryProgress === 'number' && selectedOrder.deliveryProgress > 0 && (
                      <span className="text-[11px] font-mono font-black text-[#D97706] shrink-0">{selectedOrder.deliveryProgress}%</span>
                    )}
                  </div>
                )}

                {/* CANCEL ORDER INLINE CONTROL FOR CURRENT CUSTOMER */}
                {selectedOrder.status === 'pending' && (
                  <div className="mb-6 p-4 rounded-2xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-red-800 dark:text-red-400">Bạn muốn hủy đơn hàng này?</p>
                      <p className="text-[10px] text-red-600 dark:text-red-400/80 leading-normal">
                        Món ăn chưa được cắm bếp làm, bạn có thể bấm nút bên phải để hủy đơn hàng này ngay lập tức.
                      </p>
                    </div>
                    {confirmCancelId === selectedOrder.id ? (
                      <div className="flex gap-2 shrink-0">
                        <button
                          onClick={() => {
                            if (onCancelOrder) {
                              onCancelOrder(selectedOrder.id);
                            }
                            setConfirmCancelId(null);
                          }}
                          className="bg-red-600 hover:bg-red-700 text-white font-bold text-[11px] py-2 px-3 rounded-xl shadow-xs transition-colors"
                        >
                          Xác nhận hủy
                        </button>
                        <button
                          onClick={() => setConfirmCancelId(null)}
                          className="bg-gray-200 dark:bg-gray-800 text-gray-750 dark:text-gray-300 font-bold text-[11px] py-2 px-3 rounded-xl transition-colors"
                        >
                          Quay lại
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setConfirmCancelId(selectedOrder.id)}
                        className="bg-red-600/10 dark:bg-red-600/20 hover:bg-red-600 text-red-600 dark:text-red-400 hover:text-white font-semibold text-xs py-2 px-4 rounded-xl transition-colors shrink-0 font-sans border border-red-200 dark:border-red-900/40"
                      >
                        Hủy đơn hàng
                      </button>
                    )}
                  </div>
                )}

                {/* CONFIRM RECEIVED CONTROL FOR SHIPPING ORDERS */}
                {selectedOrder.status === 'shipping' && onConfirmReceived && (
                  <div className="mb-6 p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-emerald-800 dark:text-emerald-400">Đã nhận được món ăn?</p>
                      <p className="text-[10px] text-emerald-700 dark:text-emerald-400/80 leading-normal">
                        Xác nhận khi shipper đã giao đơn hàng tận tay để hoàn tất đơn hàng và gửi đánh giá món ăn.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onConfirmReceived(selectedOrder.id)}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-2 px-4 rounded-xl shadow-xs transition-colors shrink-0"
                    >
                      Đã nhận hàng
                    </button>
                  </div>
                )}

                {/* GRAPHIC STEPPER */}
                <div className="grid grid-cols-4 gap-2 relative mb-8">
                  
                  {/* Progress Line */}
                  <div className="absolute top-5 left-[12.5%] right-[12.5%] h-0.5 bg-[#E5E1D8] dark:bg-[#2D2321] z-0" />
                  
                  {/* Step 1: Pending */}
                  <div className="flex flex-col items-center text-center relative z-10">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center border font-bold text-xs transition-all ${
                      getStepStatus(selectedOrder.status, 'pending') === 'completed'
                        ? 'bg-[#2D241E] dark:bg-[#FAF8F5] text-white dark:text-[#2D241E] border-[#2D241E] dark:border-[#FAF8F5]'
                        : 'bg-white dark:bg-[#1C1311] text-[#8B7E74] dark:text-[#B2A496] border-[#E5E1D8] dark:border-[#2D2321] animate-pulse'
                    }`}>
                      1
                    </div>
                    <span className="text-[10px] font-bold text-[#2D241E] dark:text-[#FAF8F5] mt-2 block">Xác nhận</span>
                    <span className="text-[8px] text-[#8B7E74] dark:text-[#B2A496]">Đã nhận đơn</span>
                  </div>

                  {/* Step 2: Preparing */}
                  <div className="flex flex-col items-center text-center relative z-10">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center border font-bold text-xs transition-all ${
                      getStepStatus(selectedOrder.status, 'preparing') === 'completed'
                        ? 'bg-[#2D241E] dark:bg-[#FAF8F5] text-white dark:text-[#2D241E] border-[#2D241E] dark:border-[#FAF8F5]'
                        : getStepStatus(selectedOrder.status, 'preparing') === 'active'
                        ? 'bg-[#D97706] text-white border-[#D97706] animate-pulse'
                        : 'bg-white dark:bg-[#1C1311] text-[#8B7E74] dark:text-[#B2A496] border-[#E5E1D8] dark:border-[#2D2321]'
                    }`}>
                      2
                    </div>
                    <span className="text-[10px] font-bold text-[#2D241E] dark:text-[#FAF8F5] mt-2 block">Làm Bánh</span>
                    <span className="text-[8px] text-[#8B7E74] dark:text-[#B2A496]">Hầm súp củ nén</span>
                  </div>

                  {/* Step 3: Shipping */}
                  <div className="flex flex-col items-center text-center relative z-10">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center border font-bold text-xs transition-all ${
                      getStepStatus(selectedOrder.status, 'shipping') === 'completed'
                        ? 'bg-[#2D241E] dark:bg-[#FAF8F5] text-white dark:text-[#2D241E] border-[#2D241E] dark:border-[#FAF8F5]'
                        : getStepStatus(selectedOrder.status, 'shipping') === 'active'
                        ? 'bg-[#D97706] text-white border-[#D97706] animate-pulse'
                        : 'bg-white dark:bg-[#1C1311] text-[#8B7E74] dark:text-[#B2A496] border-[#E5E1D8] dark:border-[#2D2321]'
                    }`}>
                      3
                    </div>
                    <span className="text-[10px] font-bold text-[#2D241E] dark:text-[#FAF8F5] mt-2 block">Đang Giao</span>
                    <span className="text-[8px] text-[#8B7E74] dark:text-[#B2A496]">Tài xế đang phóng</span>
                  </div>

                  {/* Step 4: Completed */}
                  <div className="flex flex-col items-center text-center relative z-10">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center border font-bold text-xs transition-all ${
                      getStepStatus(selectedOrder.status, 'completed') === 'completed'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white dark:bg-[#1C1311] text-[#8B7E74] dark:text-[#B2A496] border-[#E5E1D8] dark:border-[#2D2321]'
                    }`}>
                      4
                    </div>
                    <span className="text-[10px] font-bold text-[#2D241E] dark:text-[#FAF8F5] mt-2 block">Hoàn tất</span>
                    <span className="text-[8px] text-[#8B7E74] dark:text-[#B2A496]">Ăn ngon miệng</span>
                  </div>

                </div>

                {/* INVOICE / BILL SECTION */}
                <div className="mt-6 p-5 bg-[#FAF8F5] dark:bg-[#1C1311] rounded-2xl border border-[#E5E1D8] dark:border-[#2D2321] text-xs">
                  <h4 className="font-bold text-sm text-[#2D241E] dark:text-[#FAF8F5] mb-3 flex items-center gap-2">
                    <span className="text-lg"></span> Chi Tiết Hóa Đơn
                  </h4>
                  <div className="divide-y divide-[#E5E1D8] dark:divide-[#2D2321]">
                    {selectedOrder.items.map((it, idx) => (
                      <div key={idx} className="py-2 flex justify-between items-center">
                        <div className="flex-1 min-w-0">
                          <span className="font-bold text-[#2D241E] dark:text-[#FAF8F5] truncate block">{it.productName}</span>
                          {it.noodleType && <span className="text-[10px] text-[#8B7E74]">Sợi: {it.noodleType}</span>}
                          {it.notes && <span className="text-[10px] text-[#8B7E74] italic block">{it.notes}</span>}
                        </div>
                        <div className="text-right shrink-0 ml-4">
                          <span className="font-bold text-[#2D241E] dark:text-[#FAF8F5]">x{it.quantity}</span>
                          <span className="block text-[#D97706] font-extrabold">{(it.price * it.quantity).toLocaleString('vi-VN')}₫</span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 pt-3 border-t border-[#E5E1D8] dark:border-[#2D2321] space-y-1">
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
                    <div className="flex justify-between text-sm pt-1 border-t border-[#E5E1D8] dark:border-[#2D2321]">
                      <span className="font-bold text-[#2D241E] dark:text-[#FAF8F5]">Tổng cộng:</span>
                      <span className="font-black text-[#D97706]">{selectedOrder.totalAmount.toLocaleString('vi-VN')}₫</span>
                    </div>
                    <div className="flex justify-between mt-1">
                      <span className="text-[#8B7E74]">Thanh toán:</span>
                      <span className="font-bold capitalize">
                        {selectedOrder.paymentMethod === 'cod' ? 'Tiền mặt (COD)' :
                         selectedOrder.paymentMethod === 'momo' ? 'MoMo' :
                         selectedOrder.paymentMethod || 'Chưa xác định'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8B7E74]">Trạng thái:</span>
                      <span className={`font-bold ${selectedOrder.paymentStatus === 'paid' ? 'text-emerald-600' : 'text-amber-600'}`}>
                        {selectedOrder.paymentStatus === 'paid' ? 'Đã thanh toán' : 'Chờ thanh toán'}
                      </span>
                    </div>
                    {selectedOrder.notes && (
                      <div className="pt-2 mt-2 border-t border-[#E5E1D8] dark:border-[#2D2321]">
                        <span className="text-[#8B7E74] block text-[10px] font-semibold">Ghi chú đơn hàng:</span>
                        <p className="text-[#2D241E] dark:text-[#FAF8F5] italic mt-0.5">{selectedOrder.notes}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* LEAFLET MAP — hidden after completed or for dine-in/pickup */}
                {selectedOrder.status !== 'completed' &&
                  selectedOrder.orderType !== 'dine-in' &&
                  selectedOrder.orderType !== 'pickup' && (() => {
                  const assignedDriver = selectedOrder.driverId
                    ? drivers.find(d => String(d.id) === String(selectedOrder.driverId))
                    : undefined;
                  const hasDriverGps =
                    assignedDriver?.currentLat != null &&
                    assignedDriver?.currentLng != null;
                  const mapLat = hasDriverGps ? assignedDriver!.currentLat! : 10.85;
                  const mapLng = hasDriverGps ? assignedDriver!.currentLng! : 106.7719;
                  return (
                <div className="rounded-2xl h-56 border border-[#E5E1D8] dark:border-[#2D2321] relative overflow-hidden">
                  <MapComponent lat={mapLat} lng={mapLng} zoom={15} />

                  {/* Shop Pin Point */}
                  <div className="absolute left-[30%] top-[45%] hover:scale-105 transition-transform flex flex-col items-center z-[999] pointer-events-none">
                    <span className="bg-[#2D241E] dark:bg-[#FAF8F5] text-white dark:text-[#2D241E] text-[8px] font-extrabold px-1.5 py-0.5 rounded shadow-xs mb-1">Quán Bánh Canh Miền Trung</span>
                    <div className="w-4 h-4 rounded-full bg-red-600 flex items-center justify-center border-2 border-white dark:border-[#1E1513] shadow-md animate-pulse">
                      <div className="w-1.5 h-1.5 bg-white rounded-full" />
                    </div>
                  </div>

                  {/* Customer Pin Point */}
                  <div className="absolute right-[20%] top-[25%] hover:scale-105 transition-transform flex flex-col items-center z-[999] pointer-events-none">
                    <span className="bg-white dark:bg-[#150F0D] text-[#2D241E] dark:text-[#FAF8F5] text-[8px] font-extrabold px-1.5 py-0.5 rounded shadow-xs mb-1 border border-[#E5E1D8] dark:border-[#332522] flex items-center gap-0.5">
                      🏠 Tôi ở đây
                    </span>
                    <div className="w-4 h-4 rounded-full bg-[#D97706] flex items-center justify-center border-2 border-white dark:border-[#1E1513] shadow-md">
                      <div className="w-1.5 h-1.5 bg-white rounded-full" />
                    </div>
                  </div>

                  {/* Shipper live tracking icon container */}
                  {selectedOrder.status === 'shipping' && (() => {
                    const progress = selectedOrder.deliveryProgress || 0;
                    const bikeLeft = 30 + (progress / 100) * (80 - 30);
                    const bikeTop = 45 - (progress / 100) * (45 - 25);
                    return (
                      <div 
                        className="absolute flex flex-col items-center animate-bounce transition-all duration-500 ease-out z-[999] pointer-events-none"
                        style={{ left: `${bikeLeft}%`, top: `${bikeTop}%` }}
                      >
                        <span className="bg-sky-600 text-white text-[8px] px-1.5 py-0.5 rounded font-black shadow-lg">Shipper ({progress}%)</span>
                        <div className="w-8 h-8 rounded-full bg-white dark:bg-[#251A18] flex items-center justify-center shadow-lg border border-[#E5E1D8] dark:border-[#2D2321] text-sm transform -scale-x-100 font-sans">
                        </div>
                      </div>
                    );
                  })()}

                  {/* MAP OVERLAY STATS */}
                  <div className="absolute bottom-3 left-3 bg-white/90 dark:bg-[#150F0D]/90 backdrop-blur px-3 py-2 rounded-xl text-[10px] font-mono border border-[#E5E1D8] dark:border-[#2D2321] shadow-xs z-[999]">
                    <p className="font-bold flex items-center gap-1.5 uppercase tracking-wider text-[#2D241E] dark:text-[#FAF8F5]">
                      <Clock className="w-3 h-3 text-[#D97706]" /> Thời gian nhận dự kiến
                    </p>
                    <p className="mt-0.5 font-bold text-[#D97706] font-sans">
                      {selectedOrder.status === 'shipping' ? 'Tài xế đang giao hàng' :
                       selectedOrder.status === 'preparing' ? 'Đang được chế biến' :
                       selectedOrder.status === 'cancelled' ? 'Đơn hàng đã hủy' : 'Chờ xác nhận'}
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
                  <div className="mt-4 p-4 bg-[#FAF8F5] dark:bg-[#1C1311] rounded-xl border border-[#E5E1D8] dark:border-[#2D2321] flex justify-between items-center text-xs">
                    <div className="flex items-center gap-3 font-sans">
                      <div className="text-2xl"></div>
                      <div>
                        {(() => {
                          const driver = drivers.find(d => String(d.id) === String(selectedOrder.driverId));
                          const driverStatusLabel =
                            driver?.status === 'busy' ? 'Đang giao hàng' :
                            driver?.status === 'available' ? 'Sẵn sàng' : 'Ngoại tuyến';
                          return driver ? (
                            <>
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="font-bold text-[#2D241E] dark:text-[#FAF8F5]">{driver.name}</p>
                                <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                                  driver.status === 'busy'
                                    ? 'bg-sky-100 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300'
                                    : driver.status === 'available'
                                    ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300'
                                }`}>
                                  {driverStatusLabel}
                                </span>
                              </div>
                              <p className="text-[10px] text-[#8B7E74]">
                                {driver.phone} &nbsp;|&nbsp; {driver.vehicle}
                                {driver.vehiclePlate ? ` • ${driver.vehiclePlate}` : ''}
                              </p>
                            </>
                          ) : (
                            <>
                              <p className="font-bold text-[#2D241E] dark:text-[#FAF8F5]">Tài xế (ID: {selectedOrder.driverId})</p>
                              <p className="text-[10px] text-[#8B7E74] dark:text-[#B2A496]">Đang tải thông tin tài xế...</p>
                            </>
                          );
                        })()}
                        <p className="text-[10px] text-[#8B7E74] dark:text-[#B2A496] mt-1">
                          {selectedOrder.deliveryStage || 'Tài xế đang nhận thố dọn bánh canh chuẩn bị xuất phát.'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {(() => {
                        const driver = drivers.find(d => String(d.id) === String(selectedOrder.driverId));
                        return driver ? (
                          <a href={`tel:${driver.phone}`} className="p-2 bg-white dark:bg-[#251A18] border border-[#E5E1D8] dark:border-[#2D2321] text-[#8B7E74] dark:text-[#B2A496] hover:text-[#2D241E] dark:hover:text-[#FAF8F5] rounded-full">
                            <Phone className="w-4 h-4" />
                          </a>
                        ) : null;
                      })()}
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 p-3 bg-[#FAF8F5] dark:bg-[#1C1311] rounded-xl border border-[#E5E1D8] dark:border-[#2D2321] text-center text-xs text-[#8B7E74] dark:text-[#B2A496] font-sans">
                    {selectedOrder.status === 'cancelled'
                      ? 'Đơn hàng này đã bị hủy bỏ.'
                      : selectedOrder.orderType === 'dine-in'
                      ? `Đơn ăn tại quán${selectedOrder.tableNumber ? ` (Bàn ${selectedOrder.tableNumber})` : ''} — Món sẽ được phục vụ nóng hổi ngay tại bàn của bạn.`
                      : selectedOrder.orderType === 'pickup'
                      ? 'Đơn tự đến quán lấy — Quán sẽ chuẩn bị nóng hổi sẵn sàng cho bạn.'
                      : 'Chưa phân tài xế. Chủ quán đang chuẩn bị nguyên liệu lóc xương cá.'}
                  </div>
                )}

              </div>

                {/* INTERACTIVE RATING & REVIEW CARD (AFTER COMPLETED DELIVERY) */}
              {selectedOrder.status === 'completed' && (
                <div className="bg-white dark:bg-[#150F0D] p-6 rounded-3xl border-2 border-[#D97706]/20 dark:border-[#D97706]/30 shadow-xs space-y-4">
                  <div className="border-b border-[#F3F0E9] dark:border-[#2D2321] pb-3">
                    <span className="text-xs font-mono font-black text-[#D97706] uppercase tracking-wider block">Ý kiến khách hàng</span>
                    <h4 className="font-serif text-lg font-bold text-[#2D241E] dark:text-[#FAF8F5]">
                      Đánh Giá & Nhận Xét Món Ăn Đã Thưởng Thức
                    </h4>
                    <p className="text-[11px] text-[#8B7E74] dark:text-[#B2A496]">
                      Sự góp ý quý giá của bạn giúp tiệm Bánh canh cá lóc miền Trung cải thiện tay nghề nêm nếm ngày càng tuyệt hảo!
                    </p>
                  </div>

                  <div className="space-y-4">
                    {/* Only the main dish is reviewable — toppings/options are flattened into their own
                        pseudo line-items (tagged with optionsText) and shouldn't be rated individually. */}
                    {selectedOrder.items.filter(item => !item.optionsText).map((item, idx) => {
                      const isReviewed = reviews.some(
                        r => r.orderId === selectedOrder.id && r.productName === item.productName
                      );
                      const itemReview = reviews.find(
                        r => r.orderId === selectedOrder.id && r.productName === item.productName
                      );
                      const currentRating = ratingInputs[item.productName] || 5;
                      const currentComment = commentInputs[item.productName] || '';

                      return (
                        <div key={idx} className="p-4 bg-[#FAF8F5] dark:bg-[#1C1311] rounded-2xl border border-[#E5E1D8] dark:border-[#2D2321] transition-all">
                          <div className="flex justify-between items-start flex-wrap gap-2">
                            <div>
                              <span className="text-xs font-bold text-[#2D241E] dark:text-[#FAF8F5] truncate max-w-xs block">
                                 {item.productName}
                              </span>
                              {item.noodleType && (
                                <span className="text-[10px] bg-[#E1DBD1] dark:bg-[#2D2321] text-[#2D241E] dark:text-[#EAE3D2] px-2 py-0.5 rounded font-black mr-2 mt-1 inline-block">
                                  {item.noodleType}
                                </span>
                              )}
                              {item.notes && (
                                <span className="text-[10px] text-[#8B7E74] dark:text-[#B2A496] italic">
                                  Yêu cầu của bạn: "{item.notes}"
                                </span>
                              )}
                            </div>
                            
                            {isReviewed && itemReview && (
                              <div className="flex items-center text-amber-500 gap-1 text-xs font-bold bg-white dark:bg-[#1C1311] px-2.5 py-1 rounded-lg border border-[#E5E1D8] dark:border-[#2D2321] shadow-2xs">
                                <span>Đã gửi: {itemReview.rating}</span>
                                <Star className="w-3.5 h-3.5 fill-current" />
                              </div>
                            )}
                          </div>

                          {isReviewed && itemReview ? (
                            <div className="mt-2.5 pt-2 border-t border-[#F3F0E9]/65 dark:border-[#2D2321]/60 text-[11px]">
                              <p className="text-[#3E2F26] dark:text-[#EAE3D2] italic">
                                "{itemReview.comment || 'Không có nhận xét văn bản.'}"
                              </p>
                              <span className="text-[8px] text-[#8B7E74] dark:text-[#B2A496] block mt-1">✓ Đã ghi nhận hệ thống</span>
                            </div>
                          ) : (
                            <div className="mt-3.5 pt-3.5 border-t border-[#E1DBD1]/60 dark:border-[#2D2321]/60">
                              <div className="flex items-center gap-3 mb-3">
                                <span className="text-[10px] font-bold text-[#3E2F26] dark:text-[#EAE3D2] uppercase">Đánh giá sao:</span>
                                <div className="flex gap-1.5">
                                  {[1, 2, 3, 4, 5].map((star) => (
                                    <button
                                      key={star}
                                      type="button"
                                      onClick={() => setRatingInputs(prev => ({ ...prev, [item.productName]: star }))}
                                      className="transition-transform duration-100 active:scale-95 text-amber-500 hover:scale-110"
                                      title={`${star} sao`}
                                    >
                                      <Star 
                                        className={`w-5.5 h-5.5 ${star <= currentRating ? 'fill-current' : 'text-gray-300 dark:text-gray-700'}`} 
                                      />
                                    </button>
                                  ))}
                                </div>
                                <span className="text-[11px] font-bold text-[#D97706]">{currentRating} / 5 Điểm</span>
                              </div>

                              <div className="space-y-2">
                                <textarea
                                  placeholder="Nhập lời nhận xét chân thực (Ví dụ: Bột lọc dẻo sần sật, cá béo ngọt thanh, không tanh...)"
                                  value={currentComment}
                                  onChange={(e) => setCommentInputs(prev => ({ ...prev, [item.productName]: e.target.value }))}
                                  className="w-full text-xs p-3 rounded-xl border border-[#E1DBD1] dark:border-[#2D2321] bg-white dark:bg-[#1C1311] text-[#2D241E] dark:text-[#FAF8F5] focus:outline-[#D97706]"
                                  rows={2}
                                />
                                <div className="text-right">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onAddReview({
                                        orderId: selectedOrder.id,
                                        productName: item.productName,
                                        customerName: currentUser?.username || selectedOrder.customerName || 'Khách Hàng Thân Thiết',
                                        rating: currentRating,
                                        comment: currentComment
                                      });
                                    }}
                                    className="bg-[#2D241E] dark:bg-[#FAF8F5] hover:bg-[#3E2F26] dark:hover:bg-[#EAE3D2] text-white dark:text-[#2D241E] text-[10px] uppercase font-black px-4 py-2 rounded-xl transition-colors shadow-xs"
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
              <div className="bg-white dark:bg-[#150F0D] p-5 rounded-3xl border border-[#E5E1D8] dark:border-[#2D2321] shadow-xs">
                <h4 className="font-bold text-sm text-[#2D241E] dark:text-[#FAF8F5] mb-3 flex items-center gap-2">
                  <MessageCircle className="w-4 h-4 text-[#D97706]" />
                  Chat trực tuyến với Shop & Shipper
                </h4>

                {/* Chat window panel */}
                <div className="h-40 overflow-y-auto border border-[#E5E1D8] dark:border-[#2D2321] bg-[#FAF8F5] dark:bg-[#1C1311] rounded-xl p-3 space-y-2 mb-3">
                  <div className="bg-amber-100/50 dark:bg-amber-950/20 p-2.5 rounded-lg text-[10px] text-[#3E2F26] dark:text-[#EAE3D2]">
                    <strong>Trợ lý Bánh Canh:</strong> Xin chào mừng! Quý khách có thể yêu cầu đặt thêm các loại rau đắng, củ nén, nước luộc cá ngọt thơm bằng cách chat ở đây. Chúng tôi sẽ báo làm ngay!
                  </div>

                  {(chatHistory[selectedOrder.id] || []).map((msg, i) => (
                    <div key={i} className={`flex flex-col text-[10px] max-w-[80%] rounded-lg p-2.5 ${
                      msg.sender === 'Customer'
                        ? 'bg-[#2D241E] dark:bg-[#FAF8F5] text-white dark:text-[#2D241E] self-end ml-auto'
                        : 'bg-white dark:bg-[#1C1311] border border-[#E5E1D8] dark:border-[#2D2321] text-[#2D241E] dark:text-[#EAE3D2]'
                    }`}>
                      <span className="font-bold mb-0.5 text-[9px] opacity-75">{msg.sender === 'Customer' ? 'Bạn' : 'Nhà bếp / Shipper'}</span>
                      <p>{msg.text}</p>
                      <span className="text-[8px] opacity-65 text-right mt-1">{msg.timestamp}</span>
                    </div>
                  ))}
                </div>

                {/* Input box */}
                <form onSubmit={handleSendChat} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Nhập nội dung tin nhắn gửi tiệm bánh canh..."
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    className="flex-1 text-xs p-2.5 rounded-xl border border-[#E5E1D8] dark:border-[#2D2321] bg-[#FAF8F5] dark:bg-[#1C1311] text-[#2D241E] dark:text-[#FAF8F5] focus:outline-[#D97706]"
                  />
                  <button
                    type="submit"
                    className="bg-[#D97706] hover:bg-[#D97706]/90 text-white p-2.5 rounded-xl transition-all"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>

            </div>
          ) : (
            <div className="bg-white dark:bg-[#150F0D] p-12 text-center rounded-3xl border border-[#E5E1D8] dark:border-[#2D2321] shadow-xs">
              <h3 className="font-bold text-lg text-[#2D241E] dark:text-[#FAF8F5]">Vui lòng chọn hoặc đặt một đơn</h3>
              <p className="text-xs text-[#8B7E74] dark:text-[#B2A496] max-w-lg mx-auto mt-1">Đơn bánh canh cá lóc nóng nổi và hành nén rang giòn sau khi đặt sẽ tự xuất hiện ngay phía cột bên trái!</p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
