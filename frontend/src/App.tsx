import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { AboutUs } from './components/AboutUs';
import { ProductCard } from './components/ProductCard';
import { CartDrawer } from './components/CartDrawer';
import { PaymentModal } from './components/PaymentModal';
import { OrderConfirmation } from './components/OrderConfirmation';
import { TrackingSection } from './components/TrackingSection';
import { ProfileSection } from './components/ProfileSection';
import { AdminDashboard } from './components/AdminDashboard';
import { DriverDashboard } from './components/DriverDashboard';
import { AuthModal } from './components/AuthModal';

import { Product, CartItem, User, Order, Driver, OrderStatus, ProductReview, OrderItem, ProductOption, Promotion, Category } from './types';
import { ApiService, clearAuthToken, getAuthToken } from './services/api';
import { Sparkles, Utensils, MessageCircle, Heart, Info, Clock, CheckCircle2, ShoppingCart, Flame, Bike, UtensilsCrossed, QrCode, Search, X, MapPin, Phone } from 'lucide-react';
import { Toaster, Toast } from './components/Toaster';

export default function App() {
  // Application tabs: 'home' | 'menu' | 'about' | 'tracking' | 'admin'
  const [activeTab, setActiveTab] = useState<string>(() => localStorage.getItem('banhcanh_activeTab') || 'home');
  useEffect(() => { localStorage.setItem('banhcanh_activeTab', activeTab); }, [activeTab]);
  
  // Products, drivers, orders list
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [productOptions, setProductOptions] = useState<ProductOption[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [orders, setOrders] = useState<Order[]>(() => {
    const saved = localStorage.getItem('banhcanh_orders');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse saved orders:', e);
      }
    }
    return [];
  });

  // Đơn hàng do chính trình duyệt này tạo (dùng cho khách chưa đăng nhập) — để lọc
  // màn hình theo dõi đơn: mỗi khách chỉ thấy đơn của mình, không thấy đơn người khác.
  const [myOrderIds, setMyOrderIds] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('banhcanh_my_order_ids') || '[]'); } catch { return []; }
  });
  const rememberMyOrder = (id: string) => {
    setMyOrderIds(prev => {
      const next = prev.includes(id) ? prev : [...prev, id];
      localStorage.setItem('banhcanh_my_order_ids', JSON.stringify(next));
      return next;
    });
  };

  const [isBackendConnected, setIsBackendConnected] = useState<boolean>(false);
  const [isLoadingBackend, setIsLoadingBackend] = useState<boolean>(true);

  // Load real data from Spring Boot if online.
  // Products/categories/options are public and always fetched together. Drivers/orders now
  // require a logged-in JWT (Phase 3 auth) — fetched separately below so an anonymous visitor's
  // 401 on those doesn't sink the whole Promise.all and break the public storefront.
  useEffect(() => {
    async function synchronizeWithBackend() {
      try {
        setIsLoadingBackend(true);
        const connected = await ApiService.checkConnection();
        if (connected) {
          const [backendProducts, backendOptions, backendCategories, backendReviews] = await Promise.all([
            ApiService.getProducts(),
            ApiService.getProductOptions(),
            ApiService.getCategories(),
            ApiService.getReviews().catch(() => [])
          ]);

          setProducts(backendProducts || []);
          setProductOptions(backendOptions || []);
          setCategories(backendCategories || []);
          setReviews(
            (backendReviews || []).map(r => ({
              id: String(r.id),
              orderId: r.orderId ? String(r.orderId) : '',
              productName: r.productName || '',
              customerName: r.customerName || '',
              rating: r.rating,
              comment: r.comment,
              createdAt: r.createdAt,
            }))
          );

          setIsBackendConnected(true);
          showToast('🔌 Đã kết nối đến máy chủ API Spring Boot!', 'success', 'Cơ sở dữ liệu Live');
        } else {
          setIsBackendConnected(false);
        }
      } catch (err) {
        console.error('Error auto-syncing with Spring Boot:', err);
        setIsBackendConnected(false);
      } finally {
        setIsLoadingBackend(false);
      }
    }
    synchronizeWithBackend();
  }, []);

  // Auth User
  const [user, setUser] = useState<User | null>(null);

  // Dữ liệu cần đăng nhập: chỉ tải khi đã có user đăng nhập (khách vãng lai chưa đăng nhập thì
  // không có token, gọi chắc chắn 403 — bỏ qua hẳn thay vì gọi rồi nuốt lỗi, đỡ tốn request và
  // đỡ nhiễu console). Tải lại mỗi khi user đăng nhập/đăng xuất.
  useEffect(() => {
    if (!isBackendConnected || !user) return;
    ApiService.getDrivers().then(setDrivers).catch(() => {});
    const isStaff = user.role === 'admin' || user.role === 'super_admin' || user.role === 'driver';
    if (isStaff) {
      ApiService.getOrders().then(setOrders).catch(() => {});
    } else if (/^\d+$/.test(String(user.id))) {
      ApiService.getOrdersByUser(user.id).then(setOrders).catch(() => {});
    }
  }, [isBackendConnected, user]);

  // SECURITY: Force redirect away from admin tab if user is not admin/super_admin
  useEffect(() => {
    if (activeTab === 'admin' && !(user && (user.role === 'admin' || user.role === 'super_admin'))) {
      setActiveTab('home');
    }
  }, [user, activeTab]);

  // Cart State
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  // Payment Gateway Simulator Modal State
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [pendingCheckoutDetails, setPendingCheckoutDetails] = useState<{
    customerName: string;
    phone: string;
    address: string;
    orderType?: 'delivery' | 'pickup' | 'dine-in';
    tableId?: number;
    tableNumber?: string;
    notes?: string;
    paymentMethod: 'momo' | 'cod';
    totalAmount: number;
    items: CartItem[];
    shippingFee?: number;
    deliveryAreaId?: number;
    appliedPromo?: Promotion;
    appliedVoucherId?: string;
    membershipDiscount?: number;
    voucherDiscount?: number;
    discountAmount?: number;
    orderId?: number;
  } | null>(null);

  // Auth Modal State
  const [authOpen, setAuthOpen] = useState(false);

  // Chat message simulation state
  const [chatHistory, setChatHistory] = useState<Record<string, { sender: string; text: string; timestamp: string }[]>>({});

  // 'all' | 'bestsellers' | a real category id (as string) — categories are loaded live
  // from the backend so this always reflects whatever exists in Quản Lý Danh Mục, not a hardcoded list.
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [menuSearch, setMenuSearch] = useState<string>('');
  const [menuSort, setMenuSort] = useState<'default' | 'bestseller' | 'price-asc' | 'price-desc'>('default');
  const menuTabsRef = useRef<HTMLDivElement>(null);
  const menuTabs = useMemo(() => [
    { id: 'all', label: 'Tất cả' },
    { id: 'bestsellers', label: 'Bán chạy' },
    ...categories
      .filter(c => c.isActive !== false)
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .map(c => ({ id: String(c.id), label: c.name }))
  ], [categories]);

  // Reviews State
  const [reviews, setReviews] = useState<ProductReview[]>([]);

  // Toast System State
  const [toasts, setToasts] = useState<Toast[]>([]);

  // Dark Mode State
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('banhcanh_theme') === 'dark';
  });

  // Dark Mode side effect to toggle class on root
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('banhcanh_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('banhcanh_theme', 'light');
    }
  }, [isDarkMode]);

  // Track user activity for online/offline status
  useEffect(() => {
    const updateLastActive = () => {
      localStorage.setItem('user_last_active', Date.now().toString());
    };
    updateLastActive();
    window.addEventListener('mousemove', updateLastActive);
    window.addEventListener('keydown', updateLastActive);
    return () => {
      window.removeEventListener('mousemove', updateLastActive);
      window.removeEventListener('keydown', updateLastActive);
    };
  }, []);

  const showToast = (message: string, type: 'success' | 'info' | 'warning' | 'error' = 'success', title?: string) => {
    const id = 'toast-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, message, type, title }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  // Load from local storage on bootstrap
  useEffect(() => {
    const savedUser = localStorage.getItem('banhcanh_user');
    if (savedUser) {
      setUser(JSON.parse(savedUser));
    }

    const savedCart = localStorage.getItem('banhcanh_cart');
    if (savedCart) {
      setCartItems(JSON.parse(savedCart));
    }

    const savedReviews = localStorage.getItem('banhcanh_reviews');
    if (savedReviews) {
      setReviews(JSON.parse(savedReviews));
    }
  }, []);

  // Automated background progress simulation for 'shipping' orders.
  // Chỉ chạy ở chế độ demo offline — khi có backend, tiến trình do admin cập nhật và
  // được lưu vào DB (không tự tăng, không tự hoàn tất đơn).
  useEffect(() => {
    if (isBackendConnected) return;
    const routeMilestones = [
      { progress: 10, stage: 'Đang xếp cẩn thận thố bánh canh cá lóc nóng hổi lót lá chuối vào thùng giữ nhiệt.' },
      { progress: 25, stage: 'Xe đã lăn bánh ra đại lộ. Gió mát sầm sập, nước dùng củ nén sực nức thơm lừng.' },
      { progress: 45, stage: 'Đang chạy bon bon qua nhịp Cầu Trường Tiền bắc qua dòng sông Hương lững lờ.' },
      { progress: 65, stage: 'Đã bọc rẽ sang đoạn ngã năm tấp nập. Shipper ôm cua điệu nghệ.' },
      { progress: 85, stage: 'Đã đi vào ngõ hẻm tìm số nhà. Đang nhìn bảng chỉ đường chi tiết.' },
      { progress: 100, stage: 'Đang bấm chuông trước hiên nhà khách. Thố bánh khói tỏa nghi ngút đã cập bến.' }
    ];

    const timer = setInterval(() => {
      setOrders(prevOrders => {
        // Check if there are any shipping orders that need advancing
        const needsAdvancing = prevOrders.some(o => o.status === 'shipping' && (o.deliveryProgress === undefined || o.deliveryProgress < 100));
        if (!needsAdvancing) return prevOrders;

        return prevOrders.map(order => {
          if (order.status === 'shipping' && (order.deliveryProgress === undefined || order.deliveryProgress < 100)) {
            const currentProgress = order.deliveryProgress || 0;
            const nextMilestone = routeMilestones.find(m => m.progress > currentProgress);
            if (nextMilestone) {
              const updatedStage = nextMilestone.stage;
              const updatedProgress = nextMilestone.progress;
              const isDone = updatedProgress >= 100;
              
              // Send background chat notification non-blocking
              setTimeout(() => {
                handleSendMessage(
                  order.id, 
                  `🚴‍♂️ [Định vị GPS]: ${updatedStage} (${updatedProgress}%)`, 
                  'Driver'
                );
              }, 10);

              // If completed, free up the driver automatically
              if (isDone && order.driverId) {
                setDrivers(prevDrs => prevDrs.map(d => d.id === order.driverId ? { ...d, status: 'available' as const } : d));
              }

              return {
                ...order,
                deliveryProgress: updatedProgress,
                deliveryStage: updatedStage,
                status: isDone ? 'completed' as const : 'shipping' as const,
                paymentStatus: isDone ? 'paid' as const : order.paymentStatus
              };
            }
          }
          return order;
        });
      });
    }, 12000); // Check and advance every 12 seconds for automatic realistic simulation

    return () => clearInterval(timer);
  }, [isBackendConnected]);

  const handleAddReview = async (reviewData: Omit<ProductReview, 'id' | 'createdAt'>) => {
    if (isBackendConnected) {
      try {
        const created = await ApiService.createReview({
          userId: user?.id ? Number(user.id) : null,
          orderId: reviewData.orderId ? Number(reviewData.orderId) : null,
          productName: reviewData.productName,
          customerName: reviewData.customerName,
          rating: reviewData.rating,
          comment: reviewData.comment,
          isApproved: false
        });
        const savedReview: ProductReview = {
          id: String(created.id),
          orderId: created.orderId ? String(created.orderId) : reviewData.orderId,
          productName: created.productName || reviewData.productName,
          customerName: created.customerName || reviewData.customerName,
          rating: created.rating ?? reviewData.rating,
          comment: created.comment ?? reviewData.comment,
          createdAt: created.createdAt || new Date().toISOString(),
        };
        setReviews(prev => {
          const next = [savedReview, ...prev];
          localStorage.setItem('banhcanh_reviews', JSON.stringify(next));
          return next;
        });
        showToast('Cảm ơn bạn đã đánh giá món ăn!', 'success', 'Đánh giá thành công');
      } catch (err) {
        showToast('Không thể gửi đánh giá lên hệ thống!', 'warning', 'Lỗi đánh giá');
      }
    } else {
      const localReview: ProductReview = {
        ...reviewData,
        id: 'rev-' + Date.now(),
        createdAt: new Date().toISOString(),
      };
      setReviews(prev => {
        const next = [localReview, ...prev];
        localStorage.setItem('banhcanh_reviews', JSON.stringify(next));
        return next;
      });
      showToast('Cảm ơn bạn đã đánh giá món ăn!', 'success', 'Đánh giá thành công');
    }
  };

  // Sync state modifications helper
  const saveCart = (items: CartItem[]) => {
    setCartItems(items);
    localStorage.setItem('banhcanh_cart', JSON.stringify(items));
  };

  const handleLoginSuccess = (loggedInUser: { id: string; username: string; email: string; role: string; fullName?: string; phone?: string; address?: string; avatarUrl?: string; isActive?: boolean }) => {
    const userData: User = { ...loggedInUser, role: loggedInUser.role as User['role'], fullName: loggedInUser.fullName, phone: loggedInUser.phone, address: loggedInUser.address, avatarUrl: loggedInUser.avatarUrl, isActive: loggedInUser.isActive ?? true };
    setUser(userData);
    localStorage.setItem('banhcanh_user', JSON.stringify(userData));
  };

  const handleUpdateUser = (updates: Partial<User>) => {
    setUser(prev => {
      if (!prev) return prev;
      const updated = { ...prev, ...updates };
      localStorage.setItem('banhcanh_user', JSON.stringify(updated));
      return updated;
    });
  };

  const refreshUserProfile = async () => {
    if (!isBackendConnected || !user || !/^\d+$/.test(String(user.id))) return;
    try {
      const fresh = await ApiService.getUserById(user.id);
      if (fresh) {
        handleUpdateUser({
          fullName: fresh.fullName ?? user.fullName,
          phone: fresh.phone ?? user.phone,
          address: fresh.address ?? user.address,
          avatarUrl: fresh.avatarUrl ?? user.avatarUrl,
          total_spent: fresh.totalSpent ?? fresh.total_spent ?? user.total_spent,
          total_orders: fresh.totalOrders ?? fresh.total_orders ?? user.total_orders,
        });
      }
    } catch {
      // Best-effort profile refresh
    }
  };

  const handleRefreshOrders = async () => {
    if (!isBackendConnected || !user) return;
    try {
      const isStaff = user.role === 'admin' || user.role === 'super_admin' || user.role === 'driver';
      const [freshOrders, freshDrivers] = await Promise.all([
        isStaff
          ? ApiService.getOrders()
          : /^\d+$/.test(String(user.id))
            ? ApiService.getOrdersByUser(user.id)
            : Promise.resolve(null),
        ApiService.getDrivers().catch(() => null),
      ]);
      if (freshOrders) setOrders(freshOrders);
      if (freshDrivers) setDrivers(freshDrivers);
    } catch {
      // Ignore transient refresh failures
    }
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('banhcanh_user');
    clearAuthToken();
    setDrivers([]);
    setOrders([]);
    setActiveTab('home');
  };

  // Phát hiện phiên quản trị/tài xế "cũ" còn trong localStorage nhưng KHÔNG có JWT token
  // (ví dụ đăng nhập bằng lối tắt mock offline, hoặc token đã bị xoá) trong khi backend vẫn
  // kết nối được. Phiên kiểu này hiển thị đúng vai trò trên UI nhưng mọi thao tác admin sẽ bị
  // 403. Dọn phiên và mời đăng nhập lại để lấy token thật.
  useEffect(() => {
    if (!isBackendConnected || !user) return;
    const privileged = user.role === 'admin' || user.role === 'super_admin' || user.role === 'driver';
    if (privileged && !getAuthToken()) {
      showToast('Phiên đăng nhập quản trị thiếu xác thực máy chủ. Vui lòng đăng nhập lại để tiếp tục.', 'warning', 'Cần đăng nhập lại');
      handleLogout();
      setAuthOpen(true);
    }
  }, [isBackendConnected, user]);

  // Cart actions
  const handleAddToCart = (product: Product, noodleType?: string, notes?: string, toppings?: Product[], selectedOptions?: { optionId: number; name: string; optionGroup: string; price: number }[]) => {
    if (!product.isAvailable) {
      showToast('Sản phẩm này hiện đã hết hàng!', 'warning', 'Hết hàng');
      return;
    }
    const trimmedNotes = notes?.trim() || undefined;
    const itemToppings = toppings || [];
    const itemOptions = selectedOptions || [];
    
    setCartItems((prevCartItems) => {
      const existingIdx = prevCartItems.findIndex(
        (item) => {
          if (item.product.id !== product.id) return false;
          if (item.noodleType !== (noodleType || undefined)) return false;
          if (item.notes !== trimmedNotes) return false;
          const itemToppingsList = item.toppings || [];
          if (itemToppingsList.length !== itemToppings.length) return false;
          const currentToppingIds = [...itemToppings].map(t => t.id).sort();
          const existingToppingIds = [...itemToppingsList].map(t => t.id).sort();
          if (!currentToppingIds.every((id, idx) => id === existingToppingIds[idx])) return false;
          const itemOpts = item.selectedOptions || [];
          if (itemOpts.length !== itemOptions.length) return false;
          const currentOptIds = itemOptions.map(o => o.optionId).sort();
          const existingOptIds = itemOpts.map(o => o.optionId).sort();
          return currentOptIds.every((id, idx) => id === existingOptIds[idx]);
        }
      );
      let updated: CartItem[];
      if (existingIdx > -1) {
        updated = [...prevCartItems];
        updated[existingIdx] = { ...updated[existingIdx], quantity: updated[existingIdx].quantity + 1 };
      } else {
        updated = [...prevCartItems, { product, quantity: 1, noodleType: noodleType || undefined, notes: trimmedNotes, toppings: itemToppings.length > 0 ? itemToppings : undefined, selectedOptions: itemOptions.length > 0 ? itemOptions : undefined }];
      }
      localStorage.setItem('banhcanh_cart', JSON.stringify(updated));
      return updated;
    });

    setCartOpen(true);
    showToast(`Đã thêm ${product.name} vào giỏ hàng thành công!`, 'success', 'Thêm vào giỏ hàng');
  };

  const handleUpdateCartQuantity = (index: number, quantity: number) => {
    const updated = [...cartItems];
    updated[index].quantity = quantity;
    saveCart(updated);
  };

  const handleRemoveCartItem = (index: number) => {
    const item = cartItems[index];
    const updated = [...cartItems];
    updated.splice(index, 1);
    saveCart(updated);
    if (item) {
      showToast(`Đã xóa "${item.product.name}" khỏi giỏ hàng.`, 'warning', 'Xóa sản phẩm');
    }
  };

  // Open order confirmation page
  const handleOpenConfirmation = () => {
    if (cartItems.length === 0) return;
    setShowConfirmation(true);
    setCartOpen(false);
  };

  // Order confirmed from confirmation page
  const handleOrderConfirmed = (details: {
    customerName: string;
    phone: string;
    address: string;
    orderType?: 'delivery' | 'pickup' | 'dine-in';
    tableId?: number;
    tableNumber?: string;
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
  }) => {
    if (!user) {
      setAuthOpen(true);
      return;
    }

    const checkDetails = {
      customerName: details.customerName,
      phone: details.phone,
      address: details.address,
      orderType: details.orderType || 'delivery',
      tableId: details.tableId,
      tableNumber: details.tableNumber,
      notes: details.notes,
      paymentMethod: details.paymentMethod,
      totalAmount: details.finalTotalAmount,
      items: [...cartItems],
      shippingFee: details.shippingFee,
      deliveryAreaId: details.deliveryAreaId,
      appliedPromo: details.appliedPromo,
      appliedVoucherId: details.appliedVoucherId,
      membershipDiscount: details.membershipDiscount,
      voucherDiscount: details.voucherDiscount,
      discountAmount: details.discountAmount,
    };

    setPendingCheckoutDetails(checkDetails);
    setShowConfirmation(false);

    if (details.paymentMethod === 'cod') {
      handleCompleteOrderFinalization(checkDetails, 'cod');
    } else {
      if (isBackendConnected) {
        createMoMoOrder(checkDetails);
      } else {
        setPaymentOpen(true);
      }
    }
  };

  const mapCartItemsToOrderItems = (items: CartItem[]): OrderItem[] =>
    items.flatMap(it => {
      const list: OrderItem[] = [{
        productId: /^\d+$/.test(String(it.product.id)) ? Number(it.product.id) : undefined,
        productName: it.product.name,
        quantity: it.quantity,
        price: it.product.price,
        subtotal: it.product.price * it.quantity,
        noodleType: it.noodleType,
        notes: it.notes
      }];
      if (it.toppings && it.toppings.length > 0) {
        it.toppings.forEach(topping => {
          list.push({
            productName: `${topping.name} (Ăn kèm ${it.product.name})`,
            quantity: it.quantity,
            price: topping.price,
            subtotal: topping.price * it.quantity,
            noodleType: undefined,
            notes: undefined
          });
        });
      }
      if (it.selectedOptions && it.selectedOptions.length > 0) {
        it.selectedOptions.forEach(opt => {
          list.push({
            productName: `${opt.name} (${it.product.name})`,
            quantity: it.quantity,
            price: opt.price,
            subtotal: opt.price * it.quantity,
            optionsText: opt.optionGroup,
            notes: undefined
          });
        });
      }
      return list;
    });

  const createMoMoOrder = async (details: NonNullable<typeof pendingCheckoutDetails>) => {
    const mappedItems = mapCartItemsToOrderItems(details.items);
    const subtotal = mappedItems.reduce((sum, item) => sum + item.subtotal, 0);
    const orderType = details.orderType || 'delivery';
    const isNonDelivery = orderType === 'pickup' || orderType === 'dine-in';
    const orderPayload = {
      userId: user?.id && /^\d+$/.test(String(user.id)) ? Number(user.id) : undefined,
      customerName: details.customerName,
      phone: details.phone,
      address: orderType === 'dine-in' && details.tableNumber ? `Tại bàn ${details.tableNumber}` : details.address,
      tableId: orderType === 'dine-in' ? (details.tableId ?? null) : null,
      tableNumber: orderType === 'dine-in' ? (details.tableNumber ?? null) : null,
      notes: details.notes || undefined,
      items: mappedItems,
      totalAmount: details.totalAmount,
      orderType,
      subtotal,
      discountId: details.appliedPromo?.id || null,
      discountAmount: (details.discountAmount || 0) + (details.voucherDiscount || 0),
      shippingFee: isNonDelivery ? 0 : (details.shippingFee || 0),
      deliveryAreaId: isNonDelivery ? null : (details.deliveryAreaId || null),
      deliveryFee: isNonDelivery ? 0 : (details.shippingFee || 0),
      membershipDiscount: details.membershipDiscount || 0,
      membershipVoucherId: details.appliedVoucherId && /^\d+$/.test(details.appliedVoucherId) ? Number(details.appliedVoucherId) : null,
      paymentMethod: 'momo' as const,
      paymentStatus: 'pending' as const,
      status: 'pending' as const,
      createdAt: new Date().toISOString()
    };
    try {
      const savedOrder = await ApiService.createOrder(orderPayload);
      rememberMyOrder(savedOrder.id);
      const updatedOrders = [savedOrder, ...orders];
      setOrders(updatedOrders);
      setPendingCheckoutDetails({ ...details, orderId: Number(savedOrder.id) });
      setPaymentOpen(true);
    } catch (err: any) {
      showToast(err?.message || 'Không thể tạo đơn hàng MoMo', 'error', 'Không thể đặt hàng');
    }
  };

  const handleCompleteOrderFinalization = async (
    details: typeof pendingCheckoutDetails,
    method: 'cod' | 'momo'
  ) => {
    if (!details) return;

    const consumeAppliedVoucher = async () => {
      if (isBackendConnected && details.appliedVoucherId && /^\d+$/.test(details.appliedVoucherId)) {
        try {
          await ApiService.useVoucher(Number(details.appliedVoucherId));
        } catch {
          // Best-effort voucher redemption
        }
      }
    };

    // MoMo orders are already persisted in backend by createMoMoOrder before opening PaymentModal.
    if (method === 'momo' && details.orderId && isBackendConnected) {
      const existingOrderId = String(details.orderId);
      setOrders(prev =>
        prev.map(o => (o.id === existingOrderId ? { ...o, paymentStatus: 'paid' as const } : o))
      );
      await consumeAppliedVoucher();
      saveCart([]);
      setPendingCheckoutDetails(null);
      setPaymentOpen(false);
      setActiveTab('tracking');
      showToast(`Đặt hàng thành công! Mã đơn của bạn là ${existingOrderId}.`, 'success', 'Đặt hàng thành công 🍲');
      return;
    }

    const mappedItems = mapCartItemsToOrderItems(details.items);
    const subtotal = mappedItems.reduce((sum, item) => sum + item.subtotal, 0);

    const paymentMethodMap: Record<string, 'cod' | 'momo'> = {
      cod: 'cod',
      momo: 'momo'
    };
    const orderType = details.orderType || 'delivery';
    const isNonDelivery = orderType === 'pickup' || orderType === 'dine-in';
    const orderPayload = {
      userId: user?.id && /^\d+$/.test(String(user.id)) ? Number(user.id) : undefined,
      customerName: details.customerName,
      phone: details.phone,
      address: orderType === 'dine-in' && details.tableNumber ? `Tại bàn ${details.tableNumber}` : details.address,
      tableId: orderType === 'dine-in' ? (details.tableId ?? null) : null,
      tableNumber: orderType === 'dine-in' ? (details.tableNumber ?? null) : null,
      notes: details.notes || undefined,
      items: mappedItems,
      totalAmount: details.totalAmount,
      orderType,
      subtotal,
      discountId: details.appliedPromo?.id || null,
      discountAmount: (details.discountAmount || 0) + (details.voucherDiscount || 0),
      shippingFee: isNonDelivery ? 0 : (details.shippingFee || 0),
      deliveryAreaId: isNonDelivery ? null : (details.deliveryAreaId || null),
      deliveryFee: isNonDelivery ? 0 : (details.shippingFee || 0),
      membershipDiscount: details.membershipDiscount || 0,
      membershipVoucherId: details.appliedVoucherId && /^\d+$/.test(details.appliedVoucherId) ? Number(details.appliedVoucherId) : null,
      paymentMethod: paymentMethodMap[method] || 'cod',
      paymentStatus: (method === 'cod' ? 'pending' : 'paid') as 'pending' | 'paid',
      status: 'pending' as const,
      createdAt: new Date().toISOString()
    };

    let savedOrder: Order;

    if (isBackendConnected) {
      try {
        savedOrder = await ApiService.createOrder(orderPayload);
        showToast(`Đặt hàng thành công! Đơn hàng đã được đồng bộ lên máy chủ.`, 'success', 'Cổng API Live 🔌');
      } catch (err: any) {
        if (err?.status && err.status >= 400 && err.status < 500) {
          showToast(err.message || 'Đơn hàng không hợp lệ, vui lòng kiểm tra lại.', 'error', 'Không thể đặt hàng');
          return;
        }
        console.error('Không thể lưu lên Spring Boot Backend, lưu offline thay thế:', err);
        showToast('Kết nối Spring Boot bị gián đoạn. Đang lưu đơn hàng ở chế độ offline tạm thời!', 'warning');
        savedOrder = {
          ...orderPayload,
          tableId: orderPayload.tableId ?? undefined,
          tableNumber: orderPayload.tableNumber ?? undefined,
          discountId: orderPayload.discountId ?? undefined,
          deliveryAreaId: orderPayload.deliveryAreaId ?? undefined,
          id: 'DH-' + (1000 + orders.length + 1)
        };
      }
    } else {
      savedOrder = {
        ...orderPayload,
        tableId: orderPayload.tableId ?? undefined,
        tableNumber: orderPayload.tableNumber ?? undefined,
        discountId: orderPayload.discountId ?? undefined,
        deliveryAreaId: orderPayload.deliveryAreaId ?? undefined,
        id: 'DH-' + (1000 + orders.length + 1)
      };
    }

    await consumeAppliedVoucher();

    // Add to top of orders list
    rememberMyOrder(savedOrder.id);
    const updatedOrders = [savedOrder, ...orders];
    setOrders(updatedOrders);

    // Empty cart
    saveCart([]);
    setPendingCheckoutDetails(null);
    setPaymentOpen(false);

    // Switch view to Tracking order screen directly
    setActiveTab('tracking');
    showToast(`Đặt hàng thành công! Mã đơn của bạn là ${savedOrder.id}.`, 'success', 'Đặt hàng thành công 🍲');
  };

  // Admin and driver operations
  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    // Tự động gán tài xế khi chuyển sang preparing (bỏ qua đơn tự đến quán lấy & ăn tại quán)
    let autoAssignedDriverId: string | null = null;
    if (status === 'preparing') {
      const currentOrder = orders.find(o => o.id === orderId);
      if (currentOrder?.orderType !== 'pickup' && currentOrder?.orderType !== 'dine-in' && !currentOrder?.driverId) {
        const availableDrivers = drivers.filter(d => d.status === 'available');
        if (availableDrivers.length > 0) {
          const driver = availableDrivers[0];
          autoAssignedDriverId = driver.id;
          if (isBackendConnected) {
            try { await ApiService.assignDriverToOrder(orderId, driver.id); } catch (_) {}
          }
          setDrivers(prev => prev.map(d => d.id === driver.id ? { ...d, status: 'busy' as const } : d));
        }
      }
    }

    let updatedOrder: Order | null = null;
    if (isBackendConnected) {
      try {
        updatedOrder = await ApiService.updateOrderStatus(orderId, status);
      } catch (err: any) {
        console.error('Lỗi khi cập nhật trạng thái lên Spring Boot:', err);
      }
    }

    const updated = orders.map(o => {
      if (o.id === orderId) {
        if (updatedOrder) return updatedOrder;
        const nextOrderState = { ...o, status };
        if (status === 'shipping') nextOrderState.deliveryProgress = 50;
        if (status === 'completed') {
          nextOrderState.paymentStatus = 'paid' as const;
          nextOrderState.deliveryProgress = 100;
        }
        if (autoAssignedDriverId && !nextOrderState.driverId) {
          nextOrderState.driverId = autoAssignedDriverId;
        }
        return nextOrderState;
      }
      return o;
    });

    const targetOrder = orders.find(o => o.id === orderId);
    if (targetOrder && targetOrder.driverId && (status === 'completed' || status === 'cancelled')) {
      setDrivers(prev => prev.map(d => d.id === targetOrder.driverId ? { ...d, status: 'available' as const } : d));
    }

    setOrders(updated);

    const labels: Record<string, string> = {
      pending: 'đang chờ xác nhận',
      preparing: 'đang được chế biến',
      shipping: 'đang được giao đi',
      completed: 'đã hoàn thành!',
      cancelled: 'đã bị hủy',
    };
    showToast(`Đơn hàng ${orderId} ${labels[status] || status}.`, status === 'completed' ? 'success' : status === 'cancelled' ? 'error' : 'info', 'Cập nhật đơn hàng');
  };

  const handleRefreshDrivers = async () => {
    if (!isBackendConnected) return;
    try {
      const refreshed = await ApiService.getDrivers();
      if (refreshed) setDrivers(refreshed);
    } catch (err) {
      console.warn('Failed to refresh drivers:', err);
    }
  };

  const handleAssignDriver = async (orderId: string, driverId: string) => {
    const driver = drivers.find(d => d.id === driverId);
    if (!driver) {
      showToast('Không tìm thấy tài xế trong danh sách. Hãy thử làm mới danh sách tài xế.', 'warning', 'Không tìm thấy tài xế');
      return;
    }

    let updatedOrder: Order | null = null;
    if (isBackendConnected) {
      try {
        updatedOrder = await ApiService.assignDriverToOrder(orderId, driverId);
      } catch (err: any) {
        // Backend từ chối (đơn đã có tài xế / tài xế không sẵn sàng) — không cập nhật gì cả.
        console.error('Lỗi khi phân công tài xế lên Spring Boot:', err);
        showToast(err.message || 'Không thể phân công tài xế', 'error', 'Phân công thất bại');
        return;
      }
    }

    // Change driver status
    setDrivers(prev => prev.map(d => d.id === driverId ? { ...d, status: 'busy' as const } : d));

    setOrders(prev => prev.map(o => {
      if (o.id === orderId) {
        if (updatedOrder) return updatedOrder;
        return {
          ...o,
          driverId: driver.id,
        };
      }
      return o;
    }));

    showToast(`Shipper ${driver.name} đã nhận đơn hàng ${orderId}!`, 'info', 'Đã phân công Shipper 🛵');
  };

  const handleCreateDriver = async (name: string, phone: string, vehicle: string) => {
    if (isBackendConnected) {
      try {
        const backendDrivers = await ApiService.getDrivers();
        if (backendDrivers) setDrivers(backendDrivers);
      } catch (err) {
        console.error('Failed to refetch drivers:', err);
      }
    }
  };

  const handleUpdateDriverStatus = (driverId: string, status: Driver['status']) => {
    setDrivers(prev => prev.map(d => d.id === driverId ? { ...d, status } : d));
  };

  // Product CRUD handlers — refetch from API after each operation
  const handleRefetchProducts = async () => {
    if (isBackendConnected) {
      try {
        const backendProducts = await ApiService.getProducts();
        if (backendProducts) setProducts(backendProducts);
      } catch (err) {
        console.error('Failed to refetch products:', err);
      }
    }
  };

  const handleCreateProduct = async (product: Omit<Product, 'id'>) => {
    if (isBackendConnected) {
      await handleRefetchProducts();
    }
  };

  const handleUpdateProduct = async (id: string, product: Omit<Product, 'id'>) => {
    if (isBackendConnected) {
      await handleRefetchProducts();
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (isBackendConnected) {
      await handleRefetchProducts();
    }
  };

  // Chat message processor
  const handleSendMessage = (orderId: string, text: string, sender: 'Customer' | 'Driver' | 'Kitchen' = 'Customer') => {
    const existingMessages = chatHistory[orderId] || [];
    const newMsg = {
      id: 'msg-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      sender,
      text,
      timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
    };

    setChatHistory(prev => ({
      ...prev,
      [orderId]: [...(prev[orderId] || []), newMsg]
    }));

    // If sender is Customer, simulate the automatic kitchen/driver responses
    if (sender === 'Customer') {
      setTimeout(() => {
        // Skip reply if message corresponds to auto-GPS simulation messages
        if (text.includes('[Hệ Thống Bản Đồ]')) return;

        const activeOrd = orders.find(o => o.id === orderId);
        const isShipping = activeOrd?.status === 'shipping';
        
        const reply = {
          id: 'msg-reply-' + Date.now(),
          sender: isShipping ? 'Driver' as const : 'Kitchen' as const,
          text: isShipping 
            ? 'Em nhận ý kiến rồi nha chị Vy ơi, em đang chạy nhanh nhất có thể đây ạ!'
            : 'Dạ quán Bánh Canh đã ghi nhận yêu cầu thêm nén/rau cho đơn mình rồi ạ! Cảm ơn anh chị.',
          timestamp: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
        };
        
        setChatHistory(prev => ({
          ...prev,
          [orderId]: [...(prev[orderId] || []), reply]
        }));
      }, 2000);
    }
  };

  const handleUpdateOrderProgress = async (orderId: string, progress: number, stage: string) => {
    // Tiến trình được lưu vào DB (không mất khi F5) và chỉ được tăng, không được giảm.
    // Đạt 100% nghĩa là đã đến nơi — đơn CHƯA hoàn tất: còn chờ shipper xác nhận giao
    // và khách xác nhận đã nhận hàng (quy trình 5 bước).
    if (isBackendConnected && /^\d+$/.test(orderId)) {
      try {
        await ApiService.updateOrderProgress(orderId, progress, stage);
      } catch (err: any) {
        showToast(err.message || 'Không thể cập nhật tiến trình', 'error', 'Tiến trình giao hàng');
        return;
      }
    }
    setOrders(prev => prev.map(o => {
      if (o.id === orderId) {
        return { ...o, deliveryProgress: progress, deliveryStage: stage };
      }
      return o;
    }));
  };

  // Khách hàng xác nhận đã nhận hàng — bước cuối cùng để đơn được tính là hoàn tất.
  const handleConfirmReceived = async (orderId: string) => {
    await handleUpdateOrderStatus(orderId, 'completed');
    await refreshUserProfile();
    showToast('Cảm ơn bạn đã xác nhận nhận hàng! Chúc ngon miệng 🍲', 'success', 'Hoàn tất đơn hàng');
  };

  const filteredProducts = useMemo(() => {
    const query = menuSearch.trim().toLowerCase();
    const list = products.filter(p => {
      if (!p.isAvailable) return false;
      if (query) {
        const hay = `${p.name} ${p.description || ''} ${p.categoryName || ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      if (selectedCategory === 'all') return true;
      if (selectedCategory === 'bestsellers') return p.isBestSeller;
      const cat = categories.find(c => String(c.id) === selectedCategory);
      if (!cat) return false;
      return p.categoryId === cat.id || p.categoryName === cat.name;
    });
    if (menuSort === 'price-asc') return [...list].sort((a, b) => a.price - b.price);
    if (menuSort === 'price-desc') return [...list].sort((a, b) => b.price - a.price);
    if (menuSort === 'bestseller') return [...list].sort((a, b) => Number(b.isBestSeller) - Number(a.isBestSeller));
    return list;
  }, [products, categories, selectedCategory, menuSearch, menuSort]);

  const cartItemCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const cartSubtotal = useMemo(
    () =>
      cartItems.reduce(
        (sum, item) =>
          sum +
          (item.product.price +
            (item.toppings || []).reduce((s, t) => s + t.price, 0) +
            (item.selectedOptions || []).reduce((s, o) => s + o.price, 0)) *
            item.quantity,
        0
      ),
    [cartItems]
  );

  // Mỗi khách chỉ thấy đơn của chính mình: theo userId (đã đăng nhập) hoặc theo danh
  // sách đơn đã tạo trên trình duyệt này (khách vãng lai). Admin thấy tất cả.
  const myOrders = useMemo(() => {
    if (user && (user.role === 'admin' || user.role === 'super_admin')) return orders;
    const uid = user?.id && /^\d+$/.test(String(user.id)) ? Number(user.id) : undefined;
    return orders.filter(o => (uid !== undefined && o.userId === uid) || myOrderIds.includes(o.id));
  }, [orders, user, myOrderIds]);

  const ordersRef = useRef<Order[]>(orders);
  ordersRef.current = orders;

  const hasActiveTrackingOrders = useMemo(
    () => myOrders.some(o => o.status !== 'completed' && o.status !== 'cancelled'),
    [myOrders]
  );

  // Live polling orders & drivers every 15s while customer views the tracking tab with active orders
  useEffect(() => {
    if (activeTab !== 'tracking' || !isBackendConnected || !user || !hasActiveTrackingOrders) return;

    const poll = async () => {
      try {
        const isStaff = user.role === 'admin' || user.role === 'super_admin' || user.role === 'driver';
        const [freshOrders, freshDrivers] = await Promise.all([
          isStaff
            ? ApiService.getOrders()
            : /^\d+$/.test(String(user.id))
              ? ApiService.getOrdersByUser(user.id)
              : Promise.resolve(null),
          ApiService.getDrivers().catch(() => null),
        ]);
        if (freshDrivers) setDrivers(freshDrivers);
        if (freshOrders) {
          const prevStatusById = new Map(ordersRef.current.map(o => [o.id, o.status]));
          const newlyCompleted = freshOrders.some(
            o => o.status === 'completed' && prevStatusById.has(o.id) && prevStatusById.get(o.id) !== 'completed'
          );
          setOrders(freshOrders);
          if (newlyCompleted) {
            refreshUserProfile();
          }
        }
      } catch {
        // Ignore transient polling failures
      }
    };

    const intervalId = setInterval(poll, 15000);
    return () => clearInterval(intervalId);
  }, [activeTab, isBackendConnected, user, hasActiveTrackingOrders]);

  if (user && user.role === 'driver') {
    return (
      <DriverDashboard
        orders={orders}
        drivers={drivers}
        currentUser={user}
        onUpdateOrderStatus={handleUpdateOrderStatus}
        onUpdateDriverStatus={handleUpdateDriverStatus}
        onRefreshOrders={handleRefreshOrders}
        onLogout={handleLogout}
        isBackendConnected={isBackendConnected}
      />
    );
  }

  if (user && (user.role === 'admin' || user.role === 'super_admin')) {
    return (
      <div className="min-h-screen bg-[#FFF8F0] text-[#3E2F26] transition-colors duration-300 font-sans flex flex-col antialiased">
        
        {/* STANDALONE ADMIN HEADER */}
        <header className="bg-[#FFFAF3] border-b border-[#E5E1D8] px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm select-none">
          <div className="flex items-center gap-3">
            <span className="text-3xl">🍲</span>
            <div className="text-center sm:text-left">
              <h1 className="text-sm font-serif font-black uppercase tracking-wider text-[#E74C3C]">
                BÁNH CANH CÁ LÓC MIỀN TRUNG
              </h1>
              <p className="text-[10px] text-[#8B7E74] font-mono uppercase tracking-widest mt-0.5">
                CỔNG QUẢN TRỊ CHẤT LƯỢNG CAO • DÀNH CHO CHỦ QUÁN
              </p>
            </div>
          </div>
          
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-3.5 text-xs">
            <span className={`bg-emerald-100 border border-emerald-300 text-emerald-700 font-mono px-3 py-1 rounded-sm text-[9px] font-bold flex items-center gap-1.5 ${isBackendConnected ? '' : 'opacity-50 grayscale'}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${isBackendConnected ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`}></span>
              {isBackendConnected ? 'CONNECTED TO SPRING BOOT API' : 'OFFLINE SIMULATOR'}
            </span>
            <div className="text-center sm:text-right">
              <p className="font-bold text-[#E74C3C] text-[11px]">ADMIN • {user.username}</p>
              <p className="max-w-[150px] truncate text-[9px] text-[#8B7E74] font-mono">{user.email}</p>
            </div>
            <button
              onClick={() => setActiveTab(activeTab === 'profile' ? 'admin' : 'profile')}
              className={`text-[10px] uppercase font-bold tracking-wider px-3.5 py-1.5 rounded-xl transition-all cursor-pointer shrink-0 ${
                activeTab === 'profile'
                  ? 'bg-[#D97706] text-white'
                  : 'bg-[#F3F0E9] text-[#3E2F26] hover:bg-[#E5E1D8]'
              }`}
            >
              {activeTab === 'profile' ? 'Quản Lý' : 'Tài Khoản'}
            </button>
            <button 
              onClick={handleLogout}
              className="bg-[#E74C3C] hover:bg-[#C0392B] text-white text-[10px] uppercase font-bold tracking-wider px-3.5 py-1.5 rounded-xl transition-all cursor-pointer shadow-xs shrink-0"
            >
              Đăng xuất
            </button>
          </div>
        </header>

        {/* CONTAINER FOR STANDALONE OWNER PORTAL */}
        <main className="flex-1 w-full px-4 sm:px-6 lg:px-10 xl:px-14 py-8 space-y-6">
          
          {activeTab === 'profile' ? (
            <ProfileSection user={user} isBackendConnected={isBackendConnected} onUpdateUser={handleUpdateUser} />
          ) : (
          <>
          {/* Active Business Performance Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E5E1D8] rounded-2xl p-4.5 shadow-sm">
              <p className="text-[9px] uppercase font-bold text-[#8B7E74] font-mono">Đơn Hàng Gần Đây</p>
              <h4 className="text-2xl font-serif font-bold text-[#E74C3C] mt-1">{orders.length} Đơn hàng</h4>
              <p className="text-[9px] text-[#8B7E74] mt-1 font-mono">Đồng bộ trực tiếp SQL</p>
            </div>
            <div className="bg-white border border-[#E5E1D8] rounded-2xl p-4.5 shadow-sm">
              <p className="text-[9px] uppercase font-bold text-[#8B7E74] font-mono">Doanh thu tích lũy</p>
              <h4 className="text-2xl font-serif font-bold text-emerald-600 mt-1">
                {orders.filter(o => o.status === 'completed').reduce((sum, o) => sum + o.totalAmount, 0).toLocaleString('vi-VN')} đ
              </h4>
              <p className="text-[9px] text-[#8B7E74] mt-1 font-mono">Tổng hóa đơn thành công</p>
            </div>
            <div className="bg-white border border-[#E5E1D8] rounded-2xl p-4.5 shadow-sm">
              <p className="text-[9px] uppercase font-bold text-[#8B7E74] font-mono">Nhân sự giao hàng</p>
              <h4 className="text-2xl font-serif font-bold text-blue-600 mt-1">
                {drivers.length} Tài xế
              </h4>
              <p className="text-[9px] text-[#8B7E74] mt-1 font-mono">{drivers.filter(d => d.status === 'available').length} shipper sẵn sàng</p>
            </div>
            <div className="bg-white border border-[#E5E1D8] rounded-2xl p-4.5 shadow-sm">
              <p className="text-[9px] uppercase font-bold text-[#8B7E74] font-mono">Khách hàng tương tác</p>
              <h4 className="text-2xl font-serif font-bold text-purple-600 mt-1">
                {new Set(orders.map(o => o.customerName)).size || 1} người dùng
              </h4>
              <p className="text-[9px] text-[#8B7E74] mt-1 font-mono">Tự động cộng dồn</p>
            </div>
          </div>

          <AdminDashboard 
            orders={orders}
            drivers={drivers}
            products={products}
            isBackendConnected={isBackendConnected}
            userRole={user.role}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onCreateDriver={handleCreateDriver}
            onUpdateDriverStatus={handleUpdateDriverStatus}
            onRefreshDrivers={handleRefreshDrivers}
            onRefreshOrders={handleRefreshOrders}
            onUpdateOrderProgress={handleUpdateOrderProgress}
            onCreateProduct={handleCreateProduct}
            onUpdateProduct={handleUpdateProduct}
            onDeleteProduct={handleDeleteProduct}
            onShowToast={showToast}
          />
          </>
          )}
        </main>

        <footer className="bg-[#FFFAF3] border-t border-[#E5E1D8] py-6 text-center text-[10px] text-[#8B7E74] font-mono uppercase tracking-wider select-none">
          Cổng Nghiệp Vụ - Bánh Canh Cá Lóc Miền Trung © 1998 - 2026 • Spring Boot API
        </footer>

        {/* TOAST SYSTEM NOTIFICATIONS */}
        <Toaster 
          toasts={toasts}
          onClose={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#1E1513] text-[#3E2F26] dark:text-[#EAE3D2] transition-colors duration-300 font-sans flex flex-col antialiased">
      
      <Navbar 
        user={user}
        onOpenAuth={() => setAuthOpen(true)}
        onLogout={handleLogout}
        cartCount={cartItems.reduce((sum, item) => sum + item.quantity, 0)}
        onOpenCart={() => setCartOpen(true)}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode(prev => !prev)}
      />

      <main className="flex-1 w-full px-4 sm:px-6 lg:px-10 xl:px-14 py-6">
        
        {/* ORDER CONFIRMATION FULL PAGE */}
        {showConfirmation ? (
          <OrderConfirmation
            isOpen={true}
            onClose={() => setShowConfirmation(false)}
            onConfirm={handleOrderConfirmed}
            cartItems={cartItems}
            user={user}
            totalAmount={cartItems.reduce(
              (sum, item) =>
                sum +
                (item.product.price +
                  (item.toppings || []).reduce((s, t) => s + t.price, 0) +
                  (item.selectedOptions || []).reduce((s, o) => s + o.price, 0)) *
                  item.quantity,
              0
            )}
          />
        ) : (
        <>
        {/* VIEW 1: HOME PAGE */}
        {activeTab === 'home' && (
          <div className="space-y-12">
            
            {/* Promotional Hero Banner with natural tone textures */}
            <Hero onOrderNow={() => setActiveTab('menu')} />

            {/* Quick Highlights Info Cards under banner */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="bg-white dark:bg-[#1C1311] p-5 rounded-2xl border border-[#E5E1D8] dark:border-[#2D2321] flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] dark:bg-amber-950/40 text-[#B45309] dark:text-amber-400 flex items-center justify-center shrink-0">
                  <Flame className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-bold text-[#2D241E] dark:text-[#FAF8F5] text-sm">Hương Vị Sánh Thơm</h2>
                  <p className="text-xs text-[#6B5E54] dark:text-[#B2A496] mt-1 leading-relaxed">Sợi bánh xắt mỏng bùi ngậy quyện nước dùng củ nén thơm cay.</p>
                </div>
              </div>

              <div className="bg-white dark:bg-[#1C1311] p-5 rounded-2xl border border-[#E5E1D8] dark:border-[#2D2321] flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] dark:bg-amber-950/40 text-[#B45309] dark:text-amber-400 flex items-center justify-center shrink-0">
                  <Bike className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-bold text-[#2D241E] dark:text-[#FAF8F5] text-sm">Giao Hàng Thời Gian Thực</h2>
                  <p className="text-xs text-[#6B5E54] dark:text-[#B2A496] mt-1 leading-relaxed">Theo dõi tài xế trực tiếp, để nước dùng riêng giữ nóng trọn vị.</p>
                </div>
              </div>

              <div className="bg-white dark:bg-[#1C1311] p-5 rounded-2xl border border-[#E5E1D8] dark:border-[#2D2321] flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] dark:bg-amber-950/40 text-[#B45309] dark:text-amber-400 flex items-center justify-center shrink-0">
                  <UtensilsCrossed className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-bold text-[#2D241E] dark:text-[#FAF8F5] text-sm">Ăn Tại Quán & Mang Về</h2>
                  <p className="text-xs text-[#6B5E54] dark:text-[#B2A496] mt-1 leading-relaxed">Đặt bàn A01–VIP01 trực tuyến hoặc tự đến quán lấy không cần chờ.</p>
                </div>
              </div>

              <div className="bg-white dark:bg-[#1C1311] p-5 rounded-2xl border border-[#E5E1D8] dark:border-[#2D2321] flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-[#FEF3C7] dark:bg-amber-950/40 text-[#B45309] dark:text-amber-400 flex items-center justify-center shrink-0">
                  <QrCode className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-bold text-[#2D241E] dark:text-[#FAF8F5] text-sm">Thanh Toán Linh Hoạt</h2>
                  <p className="text-xs text-[#6B5E54] dark:text-[#B2A496] mt-1 leading-relaxed">Hỗ trợ COD tiền mặt, ví MoMo và tự động tích điểm thành viên.</p>
                </div>
              </div>
            </div>

            {/* BEST SELLING HIGHLIGHTS */}
            <div>
              <div className="flex flex-wrap justify-between items-end gap-3 mb-6">
                <div>
                  <span className="text-[#B45309] dark:text-amber-400 text-xs font-mono font-bold uppercase tracking-widest block">Nổi bật nhất hôm nay</span>
                  <h2 className="text-2xl font-serif font-bold text-[#2D241E] dark:text-[#FAF8F5] mt-0.5">Món Ngon Bán Chạy Nhất Quán</h2>
                </div>
                <button 
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    setActiveTab('menu');
                  }}
                  className="text-xs font-bold text-[#B45309] dark:text-amber-400 hover:underline cursor-pointer"
                >
                  {isLoadingBackend && products.length === 0 ? 'Đang tải thực đơn...' : `Xem tất cả ${products.length} Món →`}
                </button>
              </div>

              {isLoadingBackend && products.length === 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-5 gap-6" role="status" aria-busy="true" aria-label="Đang tải món ngon bán chạy">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="bg-white dark:bg-[#1C1311] rounded-2xl border border-[#E5E1D8] dark:border-[#2D2321] overflow-hidden animate-pulse">
                      <div className="aspect-[16/10] bg-[#EFEAE0] dark:bg-[#251A18]" />
                      <div className="p-4 space-y-3">
                        <div className="h-4 bg-[#EFEAE0] dark:bg-[#251A18] rounded w-3/4" />
                        <div className="h-3 bg-[#EFEAE0] dark:bg-[#251A18] rounded w-full" />
                        <div className="h-3 bg-[#EFEAE0] dark:bg-[#251A18] rounded w-2/3" />
                        <div className="flex justify-between pt-2">
                          <div className="h-5 bg-[#EFEAE0] dark:bg-[#251A18] rounded w-20" />
                          <div className="h-8 bg-[#EFEAE0] dark:bg-[#251A18] rounded-xl w-16" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-5 gap-6">
                  {products.filter(p => p.isBestSeller && p.isAvailable).map((product) => (
                    <ProductCard 
                      key={product.id}
                      product={product}
                      onAddToCart={handleAddToCart}
                      reviews={reviews}
                      productOptions={productOptions}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* About us snippet display */}
            <div className="border-t border-[#E5E1D8] dark:border-[#2D2321] pt-8">
              <AboutUs />
            </div>

          </div>
        )}

        {/* VIEW 2: PRODUCT MENU */}
        {activeTab === 'menu' && (
          <div className="space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#E5E1D8] dark:border-[#2D2321]">
              <div>
                <span className="text-[#B45309] dark:text-amber-400 text-xs font-mono font-bold uppercase tracking-widest block">
                  Nấu mới mỗi sáng
                </span>
                <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#2D241E] dark:text-[#FAF8F5] mt-1">
                  Thực Đơn Đậm Chất Miền Trung
                </h1>
                <p className="text-xs sm:text-sm text-[#6B5E54] dark:text-[#B2A496] mt-1 max-w-2xl leading-relaxed">
                  Tất cả nguyên liệu sơ chế tươi mới mỗi ngày. Nước dùng hầm xương cá lóc thanh ngọt tự nhiên, chọn sợi bột gạo hoặc bột lọc theo ý thích.
                </p>
              </div>

              {/* Search & Sort Controls */}
              <div className="flex flex-col sm:flex-row gap-2.5 w-full lg:w-auto">
                <div className="relative flex-1 sm:w-64">
                  <Search className="w-4 h-4 text-[#6B5E54] dark:text-[#B2A496] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                  <input
                    type="search"
                    aria-label="Tìm kiếm món ăn"
                    value={menuSearch}
                    onChange={e => setMenuSearch(e.target.value)}
                    placeholder="Tìm món bánh canh, chả cua..."
                    className="w-full pl-9 pr-8 py-2.5 text-xs sm:text-sm rounded-xl border border-[#E5E1D8] dark:border-[#2D2321] bg-white dark:bg-[#1C1311] text-[#2D241E] dark:text-[#FAF8F5]"
                  />
                  {menuSearch && (
                    <button
                      type="button"
                      aria-label="Xóa từ khóa tìm kiếm"
                      onClick={() => setMenuSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B5E54] hover:text-[#2D241E] dark:hover:text-[#FAF8F5] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <select
                  aria-label="Sắp xếp thực đơn"
                  value={menuSort}
                  onChange={e => setMenuSort(e.target.value as 'default' | 'bestseller' | 'price-asc' | 'price-desc')}
                  className="px-3.5 py-2.5 text-xs sm:text-sm font-semibold rounded-xl border border-[#E5E1D8] dark:border-[#2D2321] bg-white dark:bg-[#1C1311] text-[#2D241E] dark:text-[#FAF8F5] cursor-pointer"
                >
                  <option value="default">Sắp xếp: Mặc định</option>
                  <option value="bestseller">Bán chạy nhất</option>
                  <option value="price-asc">Giá: Thấp → Cao</option>
                  <option value="price-desc">Giá: Cao → Thấp</option>
                </select>
              </div>
            </div>

            {/* Categories filter segment + count */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex items-center gap-2 max-w-full flex-1 min-w-0">
                <button
                  type="button"
                  onClick={() => { const el = document.getElementById('menu-tabs-scroll'); if (el) el.scrollBy({ left: -200, behavior: 'smooth' }); }}
                  className="shrink-0 w-8 h-8 flex items-center justify-center rounded-full bg-white dark:bg-[#1C1311] border border-[#E5E1D8] dark:border-[#2D2321] text-[#2D241E] dark:text-[#FAF8F5] text-sm font-bold hover:border-[#D97706] transition cursor-pointer"
                  aria-label="Danh mục trước"
                >‹</button>
                <div id="menu-tabs-scroll" ref={menuTabsRef}
                  className="flex gap-2 overflow-x-auto scroll-smooth py-1 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                  {menuTabs.map((tab) => (
                    <button
                      type="button"
                      key={tab.id}
                      onClick={() => setSelectedCategory(tab.id)}
                      className={`shrink-0 px-4 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer border ${
                        selectedCategory === tab.id
                          ? 'bg-[#2D241E] dark:bg-[#FAF8F5] text-white dark:text-[#2D241E] border-[#2D241E] dark:border-[#FAF8F5]'
                          : 'bg-white dark:bg-[#1C1311] text-[#3E2F26] dark:text-[#EAE3D2] border-[#E5E1D8] dark:border-[#2D2321] hover:border-[#D97706]/60'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => { const el = document.getElementById('menu-tabs-scroll'); if (el) el.scrollBy({ left: 200, behavior: 'smooth' }); }}
                  className="shrink-0 w-8 h-8 flex items-center justify-center rounded-full bg-white dark:bg-[#1C1311] border border-[#E5E1D8] dark:border-[#2D2321] text-[#2D241E] dark:text-[#FAF8F5] text-sm font-bold hover:border-[#D97706] transition cursor-pointer"
                  aria-label="Danh mục sau"
                >›</button>
              </div>
              <span className="text-xs font-medium text-[#6B5E54] dark:text-[#B2A496] shrink-0">
                Hiển thị <strong className="text-[#2D241E] dark:text-[#FAF8F5]">{filteredProducts.length}</strong> món
              </span>
            </div>

            {/* Grid display products / Skeleton / Empty state */}
            {isLoadingBackend && products.length === 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-5 gap-6" role="status" aria-busy="true" aria-label="Đang tải thực đơn">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="bg-white dark:bg-[#1C1311] rounded-2xl border border-[#E5E1D8] dark:border-[#2D2321] overflow-hidden animate-pulse">
                    <div className="aspect-[16/10] bg-[#EFEAE0] dark:bg-[#251A18]" />
                    <div className="p-4 space-y-3">
                      <div className="h-4 bg-[#EFEAE0] dark:bg-[#251A18] rounded w-3/4" />
                      <div className="h-3 bg-[#EFEAE0] dark:bg-[#251A18] rounded w-full" />
                      <div className="h-8 bg-[#EFEAE0] dark:bg-[#251A18] rounded-xl w-full mt-4" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div role="status" className="bg-white dark:bg-[#1C1311] border border-[#E5E1D8] dark:border-[#2D2321] rounded-2xl p-12 text-center">
                <Search className="w-10 h-10 text-[#B45309]/50 mx-auto mb-3" aria-hidden="true" />
                <h2 className="font-bold text-base text-[#2D241E] dark:text-[#FAF8F5]">Không tìm thấy món ăn phù hợp</h2>
                <p className="text-xs text-[#6B5E54] dark:text-[#B2A496] mt-1">
                  Hãy thử từ khóa khác hoặc xem lại toàn bộ thực đơn của quán.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setMenuSearch('');
                    setSelectedCategory('all');
                    setMenuSort('default');
                  }}
                  className="mt-4 px-4 py-2 bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
                >
                  Xóa bộ lọc
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-5 gap-6">
                {filteredProducts.map((product) => (
                  <ProductCard 
                    key={product.id}
                    product={product}
                    onAddToCart={handleAddToCart}
                    reviews={reviews}
                    productOptions={productOptions}
                  />
                ))}
              </div>
            )}

            {/* Highlighted info */}
            <div className="p-4 bg-[#F3EFE6] dark:bg-[#231917] rounded-2xl border border-[#E5E1D8] dark:border-[#2D2321] text-xs text-[#3E2F26] dark:text-[#EAE3D2] flex items-center gap-3">
              <Info className="w-4 h-4 text-[#B45309] dark:text-amber-400 shrink-0" aria-hidden="true" />
              <p>
                <strong>Mẹo nhỏ từ bếp:</strong> Sợi bánh canh nặn tay có độ dai tự nhiên. Khi đặt giao xa, hãy chọn chip <em>"Để nước dùng riêng"</em> để khi nhận món vẫn giữ nguyên độ dai nóng hổi!
              </p>
            </div>
          </div>
        )}

        {/* VIEW 3: ABOUT US DESCRIPTION SECTION */}
        {activeTab === 'about' && (
          <div className="space-y-12">
            <AboutUs />
            
            {/* Sincere Quality pledge card */}
            <div className="bg-gradient-to-br from-[#F1EDE4] to-white rounded-3xl p-8 border border-[#E5E1D8] shadow-sm flex flex-col md:flex-row items-center gap-6">
              <div className="text-7xl shrink-0">🤝</div>
              <div>
                <h4 className="font-serif text-xl font-bold text-[#2D241E] mb-2">Lời cam kết về sức khỏe cộng đồng</h4>
                <p className="text-xs text-[#3E2F26] leading-relaxed mb-4">
                  Bánh canh cá lóc là món ăn mang đậm hồn cốt xứ sở gió cát miền Trung. Tại quán, chúng tôi cam đoan không sử dụng cá lóc đông lạnh nhập khẩu thương mại. Toàn bộ là cá lóc bông nguyên con khỏe mạnh, đánh bắt luộc tẩm ướp tiêu đen củ nén mới tinh tươm mỗi bình minh. Sức khỏe và niềm hân hoan khi thưởng thức của quý khách là động lực tự hào nhất của gia đình chúng tôi!
                </p>
                <div className="flex gap-4">
                  <span className="text-[10px] text-[#8B7E74] font-bold">✓ Đảm bảo An Toàn Thực Phẩm của Bộ Y Tế</span>
                  <span className="text-[10px] text-[#8B7E74] font-bold">✓ Độc quyền nén nướng Quảng Trị</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* VIEW 4: REAL-TIME SECURE SHIPPER TRACKING */}
        {activeTab === 'tracking' && (
          user ? (
            <TrackingSection
              activeOrders={myOrders}
              onSendMessage={handleSendMessage}
              chatHistory={chatHistory}
              reviews={reviews}
              onAddReview={handleAddReview}
              currentUser={user}
              onCancelOrder={(orderId) => handleUpdateOrderStatus(orderId, 'cancelled')}
              onConfirmReceived={handleConfirmReceived}
              drivers={drivers}
            />
          ) : (
            <div className="w-full px-4 py-20 text-center">
              <div className="bg-[#FAF8F5] dark:bg-[#211715] p-10 rounded-3xl border border-[#E5E1D8] dark:border-[#2D2321] max-w-md mx-auto">
                <span className="text-5xl mb-4 block">🔒</span>
                <h3 className="font-serif text-xl font-bold text-[#2D241E] dark:text-[#FAF8F5] mb-2">Vui lòng đăng nhập</h3>
                <p className="text-xs text-[#8B7E74] dark:text-[#B2A496] mb-6">Bạn cần đăng nhập để theo dõi đơn hàng của mình.</p>
                <button onClick={() => setAuthOpen(true)}
                  className="bg-[#D97706] hover:bg-[#D97706]/90 text-white font-bold px-6 py-2.5 rounded-xl text-xs cursor-pointer">
                  Đăng nhập ngay
                </button>
              </div>
            </div>
          )
        )}

        {/* VIEW 5: PROFILE / TÀI KHOẢN */}
        {activeTab === 'profile' && user && (
          <div className="max-w-4xl mx-auto">
            <ProfileSection user={user} isBackendConnected={isBackendConnected} onUpdateUser={handleUpdateUser} />
          </div>
        )}

        {/* VIEW 6: ADMIN / CHỦ QUÁN AND JAVA SOURCE CONSOLE */}
        {activeTab === 'admin' && user && (user.role === 'admin' || user.role === 'super_admin') && (
          <AdminDashboard 
            orders={orders}
            drivers={drivers}
            products={products}
            isBackendConnected={isBackendConnected}
            userRole={user?.role}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onCreateDriver={handleCreateDriver}
            onUpdateDriverStatus={handleUpdateDriverStatus}
            onRefreshDrivers={handleRefreshDrivers}
            onRefreshOrders={handleRefreshOrders}
            onUpdateOrderProgress={handleUpdateOrderProgress}
            onCreateProduct={handleCreateProduct}
            onUpdateProduct={handleUpdateProduct}
            onDeleteProduct={handleDeleteProduct}
            onShowToast={showToast}
          />
        )}

        </>
        )}

      </main>

      {/* FOOTER */}
      <footer className="bg-white dark:bg-[#1C1311] border-t border-[#E5E1D8] dark:border-[#2D2321] mt-12 py-8 text-xs text-[#6B5E54] dark:text-[#B2A496] transition-colors duration-300">
        <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-14 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-5 text-center md:text-left space-y-1.5">
            <span className="font-serif text-base font-black text-[#2D241E] dark:text-[#FAF8F5] block">Bánh Canh Cá Lóc Miền Trung</span>
            <p className="text-xs leading-relaxed">Đậm đà tình Trung Bộ — Giao nóng tận nơi • Tự đến lấy • Ăn tại quán (Bàn A01–VIP01).</p>
            <div className="flex flex-wrap justify-center md:justify-start gap-x-4 gap-y-1 text-[11px] pt-1">
              <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" /> 01 Võ Văn Ngân, Thủ Đức, TP.HCM</span>
              <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" /> 06:30 – 21:30 hằng ngày</span>
              <span className="inline-flex items-center gap-1"><Phone className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" /> 0905 112 233</span>
            </div>
            <p className="pt-2 text-[11px] text-[#6B5E54]/80 dark:text-[#B2A496]/70 font-mono">© 1998 – 2026 Bánh Canh Cá Lóc Miền Trung.</p>
          </div>
          
          <div className="md:col-span-7 flex flex-wrap justify-center md:justify-end gap-5 text-xs font-semibold">
            <button type="button" onClick={() => setActiveTab('home')} className="hover:text-[#B45309] dark:hover:text-amber-400 py-1 cursor-pointer">Trang Chủ</button>
            <button type="button" onClick={() => setActiveTab('menu')} className="hover:text-[#B45309] dark:hover:text-amber-400 py-1 cursor-pointer">Thực Đơn</button>
            <button type="button" onClick={() => setActiveTab('about')} className="hover:text-[#B45309] dark:hover:text-amber-400 py-1 cursor-pointer">Về Chúng Tôi</button>
            <button type="button" onClick={() => setActiveTab('tracking')} className="hover:text-[#B45309] dark:hover:text-amber-400 py-1 cursor-pointer">Theo Dõi Đơn Hàng</button>
            {user && (user.role === 'admin' || user.role === 'super_admin') && (
              <button type="button" onClick={() => setActiveTab('admin')} className="text-[#B45309] dark:text-amber-400 hover:underline py-1 cursor-pointer">
                Quản Lý
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* FLOATING QUICK-CHECKOUT CART BAR */}
      {cartItemCount > 0 && !cartOpen && !showConfirmation && (
        <div className="fixed bottom-5 right-5 z-40">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            aria-label={`Mở giỏ hàng gồm ${cartItemCount} món, tổng ${cartSubtotal.toLocaleString('vi-VN')} đồng`}
            className="flex items-center gap-3 bg-[#2D241E] dark:bg-[#D97706] hover:bg-[#3E2F26] dark:hover:bg-[#B45309] text-white px-5 py-3.5 rounded-2xl shadow-xl border border-white/10 transition-all cursor-pointer"
          >
            <span className="relative flex items-center justify-center">
              <ShoppingCart className="w-5 h-5 text-amber-300 dark:text-white" aria-hidden="true" />
              <span className="absolute -top-2 -right-2.5 bg-[#D97706] dark:bg-[#2D241E] text-white text-[10px] font-black min-w-4 h-4 px-1 rounded-full flex items-center justify-center">
                {cartItemCount}
              </span>
            </span>
            <span className="text-xs font-bold border-l border-white/20 pl-3">
              Giỏ hàng • <strong className="text-amber-300 dark:text-white">{cartSubtotal.toLocaleString('vi-VN')}đ</strong>
            </span>
          </button>
        </div>
      )}

      {/* POPUP: SHOPPING CART SLIDE OVERVIEW */}
      <CartDrawer 
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        cartItems={cartItems}
        onUpdateQuantity={handleUpdateCartQuantity}
        onRemoveItem={handleRemoveCartItem}
        user={user}
        onOpenConfirmation={handleOpenConfirmation}
      />

      {/* POPUP: MOMO PAYMENT MODAL */}
      {paymentOpen && pendingCheckoutDetails && (
        <PaymentModal 
          isOpen={paymentOpen}
          onClose={() => setPaymentOpen(false)}
          onPaymentSuccess={() => handleCompleteOrderFinalization(pendingCheckoutDetails, pendingCheckoutDetails.paymentMethod)}
          orderDetails={{
            orderId: pendingCheckoutDetails.orderId || 0,
            customerName: pendingCheckoutDetails.customerName,
            phone: pendingCheckoutDetails.phone,
            address: pendingCheckoutDetails.address,
            paymentMethod: pendingCheckoutDetails.paymentMethod,
            totalAmount: pendingCheckoutDetails.totalAmount,
          }}
        />
      )}

      {/* POPUP: LOGIN/REGISTER MODAL */}
      <AuthModal 
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
        onLoginSuccess={handleLoginSuccess}
      />

      {/* TOAST SYSTEM NOTIFICATIONS */}
      <Toaster 
        toasts={toasts}
        onClose={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />

    </div>
  );
}
