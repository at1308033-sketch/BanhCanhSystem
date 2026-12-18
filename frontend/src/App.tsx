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
import { ApiService, SESSION_INVALID_EVENT, clearAuthToken, getAuthToken } from './services/api';
import { Sparkles, Utensils, MessageCircle, Heart, Info, Clock, CheckCircle2, ShoppingCart, Search, X, MapPin, Phone, Lock } from 'lucide-react';
import { MotionConfig } from 'motion/react';
import { Logo } from './components/Logo';
import { CloudDividerDecor, ShallotFlameIcon, ThermalDeliveryIcon, WoodenTableIcon, HeritageCoinSealIcon } from './components/CraftIcons';
import { PageTransition, WoodReveal } from './components/MotionPrimitives';
import { Toaster, Toast } from './components/Toaster';
import { buildAppUrl, getCartStorageKey, parseAppRoute } from './utils/router';
import { formatOrderCode, formatUserCode, generateOfflineOrderCode } from './utils/codes';
import { isSideAddonCategory, isSideAddonProduct } from './utils/catalog';
import { getCsrfLabMode, labPost } from './services/csrf-lab';

function loadStoredUser(): User | null {
  try {
    const raw = localStorage.getItem('banhcanh_user');
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

function loadCartForUser(targetUser: Pick<User, 'id'> | null): CartItem[] {
  try {
    const raw = localStorage.getItem(getCartStorageKey(targetUser));
    if (raw) {
      const parsed = JSON.parse(raw) as CartItem[];
      return Array.isArray(parsed) ? parsed.filter((it) => !isSideAddonProduct(it?.product)) : [];
    }
    return [];
  } catch {
    return [];
  }
}

export default function App() {
  const initialRoute = useMemo(
    () => parseAppRoute(window.location.pathname, window.location.search),
    []
  );

  // Auth User — loaded synchronously so URL deep links (/profile?id=..., /orders?orderId=..., /admin) work on reload
  const [user, setUser] = useState<User | null>(() => loadStoredUser());

  // Application tabs: 'home' | 'menu' | 'about' | 'tracking' | 'profile' | 'admin' | 'driver'
  const [activeTab, setActiveTab] = useState<string>(() => initialRoute.tab);
  const [selectedTrackingOrderId, setSelectedTrackingOrderId] = useState<string | null>(
    () => initialRoute.orderId || null
  );
  const [ordersLoaded, setOrdersLoaded] = useState<boolean>(false);
  const pendingUrlGuardRef = useRef(initialRoute);
  const isPopStateNavRef = useRef(false);
  
  // Products, drivers, orders list — NEVER pre-loaded from shared localStorage across accounts
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [productOptions, setProductOptions] = useState<ProductOption[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);

  // In-memory offline fallback order IDs for current session only (cleared on login/logout)
  const [myOrderIds, setMyOrderIds] = useState<string[]>([]);
  const rememberMyOrder = (id: string) => {
    setMyOrderIds(prev => (prev.includes(id) ? prev : [...prev, id]));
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

  // Chỉ hiển thị thông báo kết nối máy chủ API cho quản trị viên (admin / super_admin),
  // khách hàng chỉ nhận các thông báo thao tác thông thường (đặt hàng, giỏ hàng, cảnh báo...).
  const hasNotifiedAdminConnectRef = useRef(false);
  useEffect(() => {
    const isAdmin = !!user && (user.role === 'admin' || user.role === 'super_admin');
    if (!isAdmin) {
      hasNotifiedAdminConnectRef.current = false;
      return;
    }
    if (isBackendConnected && !hasNotifiedAdminConnectRef.current) {
      hasNotifiedAdminConnectRef.current = true;
      showToast('Đã kết nối máy chủ API và đồng bộ dữ liệu quản trị.', 'success', 'Kết nối hệ thống');
    }
  }, [isBackendConnected, user]);

  // Dữ liệu cần đăng nhập: chỉ tải khi đã có user đăng nhập và luôn cô lập theo user.id.
  // Khi đổi tài khoản hoặc đăng xuất, dọn sạch đơn hàng cũ ngay lập tức để không bao giờ lộ đơn user khác.
  useEffect(() => {
    if (!user) {
      setOrders([]);
      setDrivers([]);
      setOrdersLoaded(true);
      return;
    }
    if (!isBackendConnected) {
      setOrdersLoaded(true);
      return;
    }
    let cancelled = false;
    setOrdersLoaded(false);
    setOrders([]);
    ApiService.getDrivers().then(d => { if (!cancelled) setDrivers(d); }).catch(() => {});
    const isStaff = user.role === 'admin' || user.role === 'super_admin' || user.role === 'driver';
    const orderPromise = isStaff
      ? ApiService.getOrders()
      : /^\d+$/.test(String(user.id))
        ? ApiService.getOrdersByUser(user.id)
        : Promise.resolve([] as Order[]);
    orderPromise
      .then(data => {
        if (!cancelled) setOrders(data || []);
      })
      .catch(() => {
        if (!cancelled) setOrders([]);
      })
      .finally(() => {
        if (!cancelled) setOrdersLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [isBackendConnected, user]);

  // Cart State — scoped strictly per user so account switching never shares carts
  const [cartItems, setCartItems] = useState<CartItem[]>(() => loadCartForUser(loadStoredUser()));
  const [cartOpen, setCartOpen] = useState(false);

  // Payment Gateway Simulator Modal State
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState<boolean>(() => initialRoute.showConfirmation);
  const [pendingCheckoutDetails, setPendingCheckoutDetails] = useState<{
    customerName: string;
    phone: string;
    address: string;
    orderType?: 'delivery' | 'pickup';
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
      .filter(c => c.isActive !== false && !isSideAddonCategory(c))
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .map(c => ({ id: String(c.id), label: c.name }))
  ], [categories]);

  const sideAddonProducts = useMemo(
    () => products.filter(p => p.isAvailable && isSideAddonProduct(p, categories)),
    [products, categories]
  );

  const retailProducts = useMemo(
    () => products.filter(p => p.isAvailable && !isSideAddonProduct(p, categories)),
    [products, categories]
  );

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

  // Load reviews from localStorage on bootstrap & clean legacy shared keys
  useEffect(() => {
    localStorage.removeItem('banhcanh_orders');
    localStorage.removeItem('banhcanh_my_order_ids');
    localStorage.removeItem('banhcanh_cart');
    const savedReviews = localStorage.getItem('banhcanh_reviews');
    if (savedReviews) {
      try {
        setReviews(JSON.parse(savedReviews));
      } catch {
        // Ignore malformed local reviews
      }
    }
  }, []);

  // Listen to browser Back / Forward navigation (popstate)
  useEffect(() => {
    const handlePopState = () => {
      const parsed = parseAppRoute(window.location.pathname, window.location.search);
      isPopStateNavRef.current = true;
      pendingUrlGuardRef.current = parsed;
      setShowConfirmation(parsed.showConfirmation);
      setActiveTab(parsed.tab);
      setSelectedTrackingOrderId(parsed.orderId || null);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Route access & ownership guards (profile ?id=, checkout ?userId=, orders ?userId=, admin/driver)
  useEffect(() => {
    const routeCheck = pendingUrlGuardRef.current;
    const params = new URLSearchParams(window.location.search);
    const urlUserId = params.get('userId');

    // 1. Block non-admin from /admin and non-driver from /driver
    if (activeTab === 'admin' && !(user && (user.role === 'admin' || user.role === 'super_admin'))) {
      setActiveTab('home');
      return;
    }
    if (activeTab === 'driver' && user?.role !== 'driver') {
      setActiveTab('home');
      return;
    }

    // 2. Profile route guard: require login & reject viewing another user's ?id=
    if (activeTab === 'profile') {
      if (!user) {
        showToast('Vui lòng đăng nhập để xem hồ sơ tài khoản của bạn.', 'warning', 'Yêu cầu đăng nhập');
        setAuthOpen(true);
        setActiveTab('home');
        return;
      }
      if (routeCheck?.profileUserId && String(routeCheck.profileUserId) !== String(user.id)) {
        showToast('Bạn chỉ có thể truy cập hồ sơ của chính mình.', 'warning', 'Không có quyền truy cập');
      }
      pendingUrlGuardRef.current = { ...routeCheck, profileUserId: undefined };
    }

    // 3. Checkout route guard: require login, own userId & non-empty cart
    if (showConfirmation) {
      if (!user) {
        showToast('Vui lòng đăng nhập để tiến hành thanh toán đơn hàng.', 'warning', 'Yêu cầu đăng nhập');
        setShowConfirmation(false);
        setAuthOpen(true);
        setActiveTab('menu');
        return;
      }
      if (routeCheck?.checkoutUserId && String(routeCheck.checkoutUserId) !== String(user.id)) {
        showToast('Phiên thanh toán này thuộc tài khoản khác và đã bị chặn.', 'warning', 'Bảo mật phiên');
        setShowConfirmation(false);
        setActiveTab('menu');
        pendingUrlGuardRef.current = { ...routeCheck, checkoutUserId: undefined };
        return;
      }
      if (cartItems.length === 0) {
        setShowConfirmation(false);
        setActiveTab('menu');
        return;
      }
      pendingUrlGuardRef.current = { ...routeCheck, checkoutUserId: undefined };
    }

    // 4. Orders route guard: block foreign ?userId= in query string
    if (activeTab === 'tracking' && user && urlUserId && String(urlUserId) !== String(user.id)) {
      showToast('Bạn chỉ có thể theo dõi đơn hàng thuộc tài khoản của mình.', 'warning', 'Bảo mật đơn hàng');
      setSelectedTrackingOrderId(null);
    }
  }, [activeTab, showConfirmation, user, cartItems.length]);

  // Synchronize canonical URL with current view, user ID, and selected order ID
  useEffect(() => {
    const targetUrl = buildAppUrl({
      tab: activeTab,
      showConfirmation,
      user,
      selectedOrderId: activeTab === 'tracking' ? selectedTrackingOrderId : null,
    });
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (currentUrl !== targetUrl) {
      if (isPopStateNavRef.current) {
        window.history.replaceState(null, '', targetUrl);
      } else {
        window.history.pushState(null, '', targetUrl);
      }
    }
    isPopStateNavRef.current = false;
  }, [activeTab, showConfirmation, user, selectedTrackingOrderId]);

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
      } catch (err: any) {
        showToast(err?.message || 'Không thể gửi đánh giá lên hệ thống!', 'warning', 'Lỗi đánh giá');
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

  // Sync state modifications helper (strictly scoped per user)
  const saveCart = (items: CartItem[], targetUser: Pick<User, 'id'> | null = user) => {
    setCartItems(items);
    localStorage.setItem(getCartStorageKey(targetUser), JSON.stringify(items));
    localStorage.removeItem('banhcanh_cart');
  };

  const handleLoginSuccess = (loggedInUser: { id: string; userCode?: string; username: string; email: string; role: string; fullName?: string; phone?: string; address?: string; avatarUrl?: string; isActive?: boolean }) => {
    const userData: User = { ...loggedInUser, userCode: formatUserCode(loggedInUser.id, loggedInUser.userCode), role: loggedInUser.role as User['role'], fullName: loggedInUser.fullName, phone: loggedInUser.phone, address: loggedInUser.address, avatarUrl: loggedInUser.avatarUrl, isActive: loggedInUser.isActive ?? true };

    // Immediately isolate previous session state so no orders/chat/checkout bleed into the new account
    setOrders([]);
    setMyOrderIds([]);
    setChatHistory({});
    setPendingCheckoutDetails(null);
    setPaymentOpen(false);
    setShowConfirmation(false);
    setSelectedTrackingOrderId(null);
    setOrdersLoaded(false);
    localStorage.removeItem('banhcanh_orders');
    localStorage.removeItem('banhcanh_my_order_ids');
    localStorage.removeItem('banhcanh_cart');

    // Load this user's own cart; carry over items added right before login as guest, then wipe guest cart
    const userCart = loadCartForUser(userData);
    const guestCart = loadCartForUser(null);
    if (guestCart.length > 0) {
      const mergedCart = [...userCart, ...guestCart];
      localStorage.removeItem(getCartStorageKey(null));
      saveCart(mergedCart, userData);
    } else {
      setCartItems(userCart);
    }

    setUser(userData);
    localStorage.setItem('banhcanh_user', JSON.stringify(userData));

    if (userData.role === 'admin' || userData.role === 'super_admin') {
      setActiveTab('admin');
    } else if (userData.role === 'driver') {
      setActiveTab('driver');
    }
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
          userCode: formatUserCode(user.id, fresh.userCode ?? user.userCode),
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

  const handleLogout = async () => {
    if (getCsrfLabMode()) {
      try {
        await labPost('/logout');
      } catch {
        // Best-effort session invalidation
      }
    }
    setUser(null);
    localStorage.removeItem('banhcanh_user');
    localStorage.removeItem('banhcanh_orders');
    localStorage.removeItem('banhcanh_my_order_ids');
    localStorage.removeItem('banhcanh_cart');
    localStorage.removeItem('banhcanh_activeTab');
    clearAuthToken();
    pendingUrlGuardRef.current = { tab: 'home', showConfirmation: false };
    setDrivers([]);
    setOrders([]);
    setMyOrderIds([]);
    setCartItems([]);
    setChatHistory({});
    setPendingCheckoutDetails(null);
    setSelectedTrackingOrderId(null);
    setShowConfirmation(false);
    setPaymentOpen(false);
    setCartOpen(false);
    setAuthOpen(false);
    setActiveTab('home');
    if (window.location.pathname !== '/' || window.location.search !== '') {
      window.history.replaceState(null, '', '/');
    }
  };

  // Tự động đăng xuất tức thì nếu máy chủ trả 401 (tài khoản bị xoá, khoá, đổi quyền hoặc thu hồi mật khẩu).
  useEffect(() => {
    const onSessionInvalid = () => {
      if (!localStorage.getItem('banhcanh_user')) return;
      handleLogout();
      setAuthOpen(true);
      showToast(
        'Phiên đăng nhập đã hết hiệu lực hoặc tài khoản đã bị vô hiệu hóa. Vui lòng đăng nhập lại.',
        'warning',
        'Phiên đăng nhập hết hạn'
      );
    };
    window.addEventListener(SESSION_INVALID_EVENT, onSessionInvalid);
    return () => window.removeEventListener(SESSION_INVALID_EVENT, onSessionInvalid);
  }, []);

  // Kiểm tra phiên sống với /api/auth/me khi kết nối backend và định kỳ mỗi 30 giây
  useEffect(() => {
    if (!isBackendConnected || !user || (!getAuthToken() && !getCsrfLabMode())) return;
    let cancelled = false;
    const verifySession = async () => {
      try {
        const live = await ApiService.getMe();
        if (cancelled || !live) return;
        if (live.role && live.role !== user.role) {
          handleUpdateUser({ role: live.role, userCode: formatUserCode(user.id, live.userCode ?? user.userCode) });
        } else if (live.userCode && live.userCode !== user.userCode) {
          handleUpdateUser({ userCode: live.userCode });
        }
      } catch {
        // 401 triggers SESSION_INVALID_EVENT -> automatic immediate logout
      }
    };
    verifySession();
    const timer = setInterval(verifySession, 30000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [isBackendConnected, user?.id]);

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
    if (isSideAddonProduct(product, categories)) {
      showToast('Đồ ăn kèm không bán lẻ — vui lòng chọn kèm trong phần tùy chọn của món chính!', 'warning', 'Chỉ gọi kèm món chính');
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
      localStorage.setItem(getCartStorageKey(user), JSON.stringify(updated));
      localStorage.removeItem('banhcanh_cart');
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
    if (cartItems.some(it => isSideAddonProduct(it.product, categories))) {
      showToast('Đồ ăn kèm không bán lẻ — vui lòng xóa món kèm lẻ và chọn kèm trong món chính.', 'warning', 'Giỏ hàng không hợp lệ');
      return;
    }
    if (!user) {
      setCartOpen(false);
      setAuthOpen(true);
      showToast('Vui lòng đăng nhập để đặt hàng và theo dõi đơn của riêng bạn.', 'info', 'Đăng nhập để đặt món');
      return;
    }
    setShowConfirmation(true);
    setCartOpen(false);
  };

  // Order confirmed from confirmation page
  const handleOrderConfirmed = (details: {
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
            productId: /^\d+$/.test(String(topping.id)) ? Number(topping.id) : undefined,
            productName: `${topping.name} (Ăn kèm ${it.product.name})`,
            quantity: it.quantity,
            price: topping.price,
            subtotal: topping.price * it.quantity,
            optionsText: 'Đồ ăn kèm',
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
    const isNonDelivery = orderType === 'pickup';
    const orderPayload = {
      userId: user?.id && /^\d+$/.test(String(user.id)) ? Number(user.id) : undefined,
      customerName: details.customerName,
      phone: details.phone,
      address: details.address,
      tableId: null,
      tableNumber: null,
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
      setPendingCheckoutDetails({ ...details, orderId: Number(savedOrder.id), totalAmount: savedOrder.totalAmount });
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

    // Voucher consumption is handled atomically server-side inside POST /api/orders (BR-001).
    const consumeAppliedVoucher = async () => {};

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
      setSelectedTrackingOrderId(existingOrderId);
      setActiveTab('tracking');
      showToast(`Đặt hàng thành công! Mã đơn của bạn là ${formatOrderCode(existingOrderId)}.`, 'success', 'Đặt hàng thành công');
      return;
    }

    const mappedItems = mapCartItemsToOrderItems(details.items);
    const subtotal = mappedItems.reduce((sum, item) => sum + item.subtotal, 0);

    const paymentMethodMap: Record<string, 'cod' | 'momo'> = {
      cod: 'cod',
      momo: 'momo'
    };
    const orderType = details.orderType || 'delivery';
    const isNonDelivery = orderType === 'pickup';
    const orderPayload = {
      userId: user?.id && /^\d+$/.test(String(user.id)) ? Number(user.id) : undefined,
      customerName: details.customerName,
      phone: details.phone,
      address: details.address,
      tableId: null,
      tableNumber: null,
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
      } catch (err: any) {
        if (err?.status && err.status >= 400 && err.status < 500) {
          showToast(err.message || 'Đơn hàng không hợp lệ, vui lòng kiểm tra lại.', 'error', 'Không thể đặt hàng');
          return;
        }
        console.error('Không thể lưu lên Spring Boot Backend, lưu offline thay thế:', err);
        showToast('Đường truyền đang tạm gián đoạn. Hệ thống đã lưu tạm đơn hàng của bạn, vui lòng thử lại sau ít phút.', 'warning', 'Kết nối tạm gián đoạn');
        const offlineCode = generateOfflineOrderCode(orders.length + 1);
        savedOrder = {
          ...orderPayload,
          tableId: orderPayload.tableId ?? undefined,
          tableNumber: orderPayload.tableNumber ?? undefined,
          discountId: orderPayload.discountId ?? undefined,
          deliveryAreaId: orderPayload.deliveryAreaId ?? undefined,
          id: offlineCode,
          orderCode: offlineCode,
        };
      }
    } else {
      const offlineCode = generateOfflineOrderCode(orders.length + 1);
      savedOrder = {
        ...orderPayload,
        tableId: orderPayload.tableId ?? undefined,
        tableNumber: orderPayload.tableNumber ?? undefined,
        discountId: orderPayload.discountId ?? undefined,
        deliveryAreaId: orderPayload.deliveryAreaId ?? undefined,
        id: offlineCode,
        orderCode: offlineCode,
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

    // Switch view to Tracking order screen directly with canonical /orders?userId=...&orderId=... URL
    setSelectedTrackingOrderId(savedOrder.id);
    setActiveTab('tracking');
    showToast(`Đặt hàng thành công! Mã đơn của bạn là ${formatOrderCode(savedOrder.id, savedOrder.orderCode)}.`, 'success', 'Đặt hàng thành công');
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

    showToast(`Shipper ${driver.name} đã nhận đơn hàng #${orderId}.`, 'info', 'Đã phân công tài xế');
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
    showToast('Cảm ơn bạn đã xác nhận nhận hàng! Chúc bạn ngon miệng.', 'success', 'Hoàn tất đơn hàng');
  };

  const filteredProducts = useMemo(() => {
    const query = menuSearch.trim().toLowerCase();
    const list = products.filter(p => {
      if (!p.isAvailable) return false;
      if (isSideAddonProduct(p, categories)) return false;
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

  // Cô lập tuyệt đối đơn hàng theo tài khoản đang đăng nhập — không bao giờ gộp myOrderIds của user khác.
  const myOrders = useMemo(() => {
    if (!user) return [];
    if (user.role === 'admin' || user.role === 'super_admin') return orders;
    if (/^\d+$/.test(String(user.id))) {
      const uid = Number(user.id);
      return orders.filter(o => o.userId === uid);
    }
    return orders.filter(o => myOrderIds.includes(o.id));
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
      <MotionConfig reducedMotion="user">
      <div className="min-h-screen surface-parchment text-[#3B2518] transition-colors duration-300 font-sans flex flex-col antialiased">
        
        {/* STANDALONE OWNER PORTAL HEADER — Wood-grain bar matching brand */}
        <header className="surface-wood-bar border-b-2 border-[#C88A2E]/45 px-4 sm:px-6 lg:px-10 xl:px-14 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-md select-none">
          <div className="flex items-center gap-3.5">
            <Logo size="sm" onDarkWood />
            <div className="hidden sm:block h-7 w-px bg-[#C88A2E]/35" aria-hidden="true" />
            <div className="text-center sm:text-left">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#E3B463]">
                Điều Hành Quán Ăn
              </p>
              <p className="text-[11px] text-[#DFCBB2]/85">
                Bán tại chỗ · Xử lý đơn hàng · Giao nhận &amp; Thực đơn
              </p>
            </div>
          </div>
          
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2.5 text-xs">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border ${
              isBackendConnected
                ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                : 'bg-stone-900/70 border-stone-600/50 text-stone-300'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${isBackendConnected ? 'bg-emerald-400 animate-pulse' : 'bg-stone-400'}`} />
              {isBackendConnected ? 'Hệ thống trực tuyến' : 'Chế độ ngoại tuyến'}
            </span>
            <div className="hidden md:block text-right pr-1">
              <p className="font-bold text-[#FAF3E6] text-[11px] leading-tight">
                {user.role === 'super_admin' ? 'SUPER ADMIN' : 'QUẢN LÝ'} · {user.username}
              </p>
              <p className="max-w-[160px] truncate text-[10px] text-[#DFCBB2]/75 font-mono">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab(activeTab === 'profile' ? 'admin' : 'profile')}
              className={`text-[11px] font-bold px-3.5 py-1.5 rounded-lg transition-all cursor-pointer shrink-0 border ${
                activeTab === 'profile'
                  ? 'bg-[#C88A2E] text-[#1D0F0A] border-[#E3B463]'
                  : 'bg-[#3A2013]/85 text-[#FAF3E6] border-[#C88A2E]/40 hover:bg-[#4B2918]'
              }`}
            >
              {activeTab === 'profile' ? 'Quản Lý' : 'Tài Khoản'}
            </button>
            <button 
              type="button"
              onClick={handleLogout}
              className="bg-[#A82A1D] hover:bg-[#8E2217] text-[#FAF3E6] text-[11px] font-bold px-3.5 py-1.5 rounded-lg transition-all cursor-pointer border border-[#E3B463]/35 shadow-xs shrink-0"
            >
              Đăng xuất
            </button>
          </div>
        </header>

        {/* CONTAINER FOR STANDALONE OWNER PORTAL */}
        <main className="flex-1 w-full px-4 sm:px-6 lg:px-10 xl:px-14 py-6">
          {activeTab === 'profile' ? (
            <ProfileSection user={user} isBackendConnected={isBackendConnected} onUpdateUser={handleUpdateUser} onLogout={handleLogout} orderCount={orders.length} />
          ) : (
            <AdminDashboard 
              orders={orders}
              drivers={drivers}
              products={products}
              isBackendConnected={isBackendConnected}
              userRole={user.role}
              currentUserId={user.id}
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
        </main>

        <footer className="surface-wood-bar border-t border-[#C88A2E]/35 py-4 text-center text-[11px] text-[#DFCBB2]/80 select-none">
          Bánh Canh Cá Lóc Miền Trung © 1998 – 2026 · Hệ thống điều hành quán ăn
        </footer>

        {/* TOAST SYSTEM NOTIFICATIONS */}
        <Toaster 
          toasts={toasts}
          onClose={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        />
      </div>
      </MotionConfig>
    );
  }

  const handleNavigateTab = (tab: string) => {
    setShowConfirmation(false);
    setActiveTab(tab);
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen surface-parchment text-[#3B2518] dark:text-[#EADBC7] transition-colors duration-300 font-sans flex flex-col antialiased">
      
      <Navbar 
        user={user}
        onOpenAuth={() => setAuthOpen(true)}
        onLogout={handleLogout}
        cartCount={cartItems.reduce((sum, item) => sum + item.quantity, 0)}
        onOpenCart={() => setCartOpen(true)}
        activeTab={activeTab}
        setActiveTab={handleNavigateTab}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode(prev => !prev)}
      />

      <main className="flex-1 w-full px-4 sm:px-6 lg:px-10 xl:px-14 py-6">
        {getCsrfLabMode() && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D4BC96] bg-[#FDF8EF] dark:bg-[#1E120C] px-5 py-3 text-xs sm:text-sm text-[#6B503B] dark:text-[#CDBB9E]">
            <span>
              CSRF Lab Local · Mode: <strong>{getCsrfLabMode()?.toUpperCase()}</strong> · Session Cookie <code>CSRFLAB_SESSION</code>
            </span>
            <div className="flex flex-wrap items-center gap-4">
              {user && (
                <>
                  <a
                    className="font-bold underline text-[#A82A1D] dark:text-[#E3B463]"
                    href="/__csrf-lab/order-evidence"
                    target="_blank"
                    rel="noopener"
                  >
                    Xem bằng chứng DB ↗
                  </a>
                  <button
                    type="button"
                    className="font-bold text-[#6B503B] dark:text-[#CDBB9E] hover:underline cursor-pointer"
                    onClick={async () => {
                      try {
                        const r = await labPost('/reset');
                        if (!r.ok) throw new Error('Không reset được dữ liệu lab');
                        await handleRefreshOrders();
                        showToast('Đã khôi phục đơn hàng & voucher thử nghiệm của lab.', 'success');
                      } catch {
                        showToast('Không khôi phục được dữ liệu lab.', 'error');
                      }
                    }}
                  >
                    Reset dữ liệu lab
                  </button>
                </>
              )}
              {!user && (
                <button
                  type="button"
                  className="font-bold text-[#A82A1D] dark:text-[#E3B463] cursor-pointer"
                  onClick={() => setAuthOpen(true)}
                >
                  Đăng nhập tài khoản lab →
                </button>
              )}
            </div>
          </div>
        )}
        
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
          <PageTransition pageKey="home" className="space-y-10">
            
            {/* Promotional Hero Banner with traditional dark wood grain */}
            <Hero onOrderNow={() => setActiveTab('menu')} />

            {/* Dải cam kết quán kiểu bảng gỗ mộc nguyên khối — loại bỏ 4 hộp trắng bo tròn AI */}
            <WoodReveal>
              <section aria-label="Giá trị phục vụ của quán" className="bg-[#FDF8EF] dark:bg-[#1E120C] border-y-2 border-[#B8925A]/55 dark:border-[#C88A2E]/35 rounded-xl shadow-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E0CFAF] dark:divide-[#3A2419]">
                  <div className="px-6 py-5 flex items-start gap-4">
                    <ShallotFlameIcon className="w-9 h-9 text-[#9A5B13] dark:text-[#E3B463] shrink-0 mt-0.5" />
                    <div>
                      <h2 className="font-serif font-bold text-[#2B170E] dark:text-[#FAF3E6] text-base">Hương Vị Sánh Thơm</h2>
                      <p className="text-xs text-[#5C4332] dark:text-[#C8B49D] mt-1 leading-relaxed">Sợi bánh xắt mỏng bùi ngậy quyện nước dùng củ nén thơm cay.</p>
                    </div>
                  </div>

                  <div className="px-6 py-5 flex items-start gap-4">
                    <ThermalDeliveryIcon className="w-9 h-9 text-[#9A5B13] dark:text-[#E3B463] shrink-0 mt-0.5" />
                    <div>
                      <h2 className="font-serif font-bold text-[#2B170E] dark:text-[#FAF3E6] text-base">Giao Hàng Thời Gian Thực</h2>
                      <p className="text-xs text-[#5C4332] dark:text-[#C8B49D] mt-1 leading-relaxed">Theo dõi tài xế trực tiếp, để nước dùng riêng giữ nóng trọn vị.</p>
                    </div>
                  </div>

                  <div className="px-6 py-5 flex items-start gap-4">
                    <WoodenTableIcon className="w-9 h-9 text-[#9A5B13] dark:text-[#E3B463] shrink-0 mt-0.5" />
                    <div>
                      <h2 className="font-serif font-bold text-[#2B170E] dark:text-[#FAF3E6] text-base">Mang Về & Dùng Tại Quán</h2>
                      <p className="text-xs text-[#5C4332] dark:text-[#C8B49D] mt-1 leading-relaxed">Đặt mang về không cần chờ, hoặc ghé quán dùng bữa tại bàn gỗ A01–VIP01 (nhân viên phục vụ tận bàn).</p>
                    </div>
                  </div>

                  <div className="px-6 py-5 flex items-start gap-4">
                    <HeritageCoinSealIcon className="w-9 h-9 text-[#9A5B13] dark:text-[#E3B463] shrink-0 mt-0.5" />
                    <div>
                      <h2 className="font-serif font-bold text-[#2B170E] dark:text-[#FAF3E6] text-base">Thanh Toán Linh Hoạt</h2>
                      <p className="text-xs text-[#5C4332] dark:text-[#C8B49D] mt-1 leading-relaxed">Hỗ trợ COD tiền mặt, ví MoMo và tự động tích điểm thành viên.</p>
                    </div>
                  </div>
                </div>
              </section>
            </WoodReveal>

            <CloudDividerDecor label="Món ngon bán chạy" />

            {/* BEST SELLING HIGHLIGHTS */}
            <WoodReveal>
              <div>
                <div className="flex flex-wrap justify-between items-end gap-3 mb-6">
                  <div>
                    <span className="text-[#9A5B13] dark:text-[#E3B463] text-xs font-mono font-bold uppercase tracking-widest block">Nổi bật nhất hôm nay</span>
                    <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#2B170E] dark:text-[#FAF3E6] mt-0.5">Món Ngon Bán Chạy Nhất Quán</h2>
                  </div>
                  <button 
                    type="button"
                    onClick={() => {
                      setSelectedCategory('all');
                      setActiveTab('menu');
                    }}
                    className="text-xs font-bold text-[#A82A1D] dark:text-[#E3B463] hover:underline cursor-pointer"
                  >
                    {isLoadingBackend && products.length === 0 ? 'Đang tải thực đơn...' : `Xem tất cả ${retailProducts.length} Món →`}
                  </button>
                </div>

                {isLoadingBackend && products.length === 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-5 gap-6" role="status" aria-busy="true" aria-label="Đang tải món ngon bán chạy">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <div key={i} className="bg-[#FDF8EF] dark:bg-[#1E120C] rounded-xl border border-[#D9C6A5] dark:border-[#3A2419] overflow-hidden animate-pulse">
                        <div className="aspect-[16/10] bg-[#EFE3CE] dark:bg-[#2A1810]" />
                        <div className="p-4 space-y-3">
                          <div className="h-4 bg-[#EFE3CE] dark:bg-[#2A1810] rounded w-3/4" />
                          <div className="h-3 bg-[#EFE3CE] dark:bg-[#2A1810] rounded w-full" />
                          <div className="h-3 bg-[#EFE3CE] dark:bg-[#2A1810] rounded w-2/3" />
                          <div className="flex justify-between pt-2">
                            <div className="h-5 bg-[#EFE3CE] dark:bg-[#2A1810] rounded w-20" />
                            <div className="h-8 bg-[#EFE3CE] dark:bg-[#2A1810] rounded-lg w-16" />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-5 gap-6">
                    {retailProducts.filter(p => p.isBestSeller).map((product) => (
                      <ProductCard 
                        key={product.id}
                        product={product}
                        onAddToCart={handleAddToCart}
                        reviews={reviews}
                        productOptions={productOptions}
                        sideAddonProducts={sideAddonProducts}
                      />
                    ))}
                  </div>
                )}
              </div>
            </WoodReveal>

            {/* About us snippet display */}
            <div className="pt-2">
              <AboutUs />
            </div>

          </PageTransition>
        )}

        {/* VIEW 2: PRODUCT MENU */}
        {activeTab === 'menu' && (
          <PageTransition pageKey="menu" className="space-y-6">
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
                    sideAddonProducts={sideAddonProducts}
                  />
                ))}
              </div>
            )}

            {/* Highlighted info */}
            <div className="p-4 bg-[#FDF8EF] dark:bg-[#1E120C] rounded-xl border border-[#D4BC96] dark:border-[#3A2419] text-xs text-[#3B2518] dark:text-[#EADBC7] flex items-center gap-3">
              <Info className="w-4 h-4 text-[#9A5B13] dark:text-[#E3B463] shrink-0" aria-hidden="true" />
              <p>
                <strong>Mẹo nhỏ từ bếp:</strong> Sợi bánh canh nặn tay có độ dai tự nhiên. Khi đặt giao xa, hãy chọn chip <em>"Để nước dùng riêng"</em> để khi nhận món vẫn giữ nguyên độ dai nóng hổi!
              </p>
            </div>
          </PageTransition>
        )}

        {/* VIEW 3: ABOUT US DESCRIPTION SECTION */}
        {activeTab === 'about' && (
          <PageTransition pageKey="about" className="space-y-10">
            <AboutUs />
          </PageTransition>
        )}

        {/* VIEW 4: REAL-TIME SECURE SHIPPER TRACKING */}
        {activeTab === 'tracking' && (
          <PageTransition pageKey="tracking" className="w-full">
            {user ? (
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
                selectedOrderId={selectedTrackingOrderId}
                onSelectOrder={(orderId) => setSelectedTrackingOrderId(orderId)}
                ordersLoaded={ordersLoaded}
              />
            ) : (
              <div className="w-full py-14">
                <div className="w-full max-w-2xl mx-auto rounded-2xl border border-[#D4BC96] dark:border-[#3D2518] bg-[#FDF8EF] dark:bg-[#1E120C] overflow-hidden shadow-md">
                  <div className="surface-wood-dark px-6 py-5 border-b border-[#C88A2E]/40 flex items-center justify-center gap-3 text-[#FAF3E6]">
                    <span className="w-10 h-10 rounded-full bg-[#3A2013]/85 border border-[#C88A2E]/50 flex items-center justify-center text-[#E3B463]">
                      <Lock className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <div className="text-left">
                      <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#E3B463]">Theo dõi trực tuyến</p>
                      <h3 className="font-serif text-xl font-bold">Vui lòng đăng nhập</h3>
                    </div>
                  </div>
                  <div className="p-8 text-center space-y-5">
                    <p className="text-sm text-[#6B503B] dark:text-[#CDBB9E] leading-relaxed">
                      Đăng nhập tài khoản để xem tiến độ nấu bánh canh, vị trí tài xế theo thời gian thực và lịch sử các đơn hàng của bạn.
                    </p>
                    <button
                      type="button"
                      onClick={() => setAuthOpen(true)}
                      className="bg-[#A82A1D] hover:bg-[#8E2217] text-[#FAF3E6] font-bold px-7 py-3 rounded-lg text-sm cursor-pointer transition-colors border border-[#E3B463]/40 shadow-sm"
                    >
                      Đăng nhập ngay
                    </button>
                  </div>
                </div>
              </div>
            )}
          </PageTransition>
        )}

        {/* VIEW 5: PROFILE / TÀI KHOẢN */}
        {activeTab === 'profile' && user && (
          <PageTransition pageKey="profile" className="w-full">
            <ProfileSection user={user} isBackendConnected={isBackendConnected} onUpdateUser={handleUpdateUser} onLogout={handleLogout} orderCount={myOrders.length} />
          </PageTransition>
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

      {/* FOOTER — Bảng gỗ gụ vân trầm đồng bộ với Navbar & Hero */}
      <footer className="surface-wood-bar border-t-2 border-[#C88A2E]/45 mt-14 py-9 text-xs text-[#DFCBB2]">
        <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-14 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-6 flex flex-col items-center md:items-start space-y-2.5 text-center md:text-left">
            <Logo size="md" onDarkWood />
            <p className="text-xs text-[#DFCBB2]/85 leading-relaxed">
              Đậm đà tình Trung Bộ — Giao nóng tận nơi • Tự đến lấy • Ăn tại quán (Bàn A01–VIP01).
            </p>
            <div className="flex flex-wrap justify-center md:justify-start gap-x-5 gap-y-1.5 text-[11px] text-[#E7D7C1]/90">
              <span className="inline-flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-[#E3B463]" aria-hidden="true" /> 01 Võ Văn Ngân, Thủ Đức, TP.HCM</span>
              <span className="inline-flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-[#E3B463]" aria-hidden="true" /> 06:30 – 21:30 hằng ngày</span>
              <span className="inline-flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-[#E3B463]" aria-hidden="true" /> 0905 112 233</span>
            </div>
            <p className="pt-1 text-[11px] text-[#DFCBB2]/65 font-mono">© 1998 – 2026 Bánh Canh Cá Lóc Miền Trung.</p>
          </div>
          
          <div className="md:col-span-6 flex flex-wrap justify-center md:justify-end gap-6 text-xs font-semibold text-[#FAF3E6]">
            <button type="button" onClick={() => handleNavigateTab('home')} className="hover:text-[#E3B463] py-1 cursor-pointer transition-colors">Trang Chủ</button>
            <button type="button" onClick={() => handleNavigateTab('menu')} className="hover:text-[#E3B463] py-1 cursor-pointer transition-colors">Thực Đơn</button>
            <button type="button" onClick={() => handleNavigateTab('about')} className="hover:text-[#E3B463] py-1 cursor-pointer transition-colors">Về Chúng Tôi</button>
            <button type="button" onClick={() => handleNavigateTab('tracking')} className="hover:text-[#E3B463] py-1 cursor-pointer transition-colors">Theo Dõi Đơn Hàng</button>
            {user && (user.role === 'admin' || user.role === 'super_admin') && (
              <button type="button" onClick={() => handleNavigateTab('admin')} className="text-[#E3B463] hover:underline py-1 cursor-pointer">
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
    </MotionConfig>
  );
}
