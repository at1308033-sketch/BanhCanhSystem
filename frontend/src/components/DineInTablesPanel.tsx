import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { DiningTable, Order, Product } from '../types';
import { ApiService } from '../services/api';
import { formatOrderCode } from '../utils/codes';
import {
  UtensilsCrossed,
  RefreshCw,
  Plus,
  Users,
  ArrowRightLeft,
  CreditCard,
  Trash2,
  Edit3,
  Check,
  X,
  ShoppingBag,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';

export interface DineInTablesPanelProps {
  orders: Order[];
  products: Product[];
  isBackendConnected: boolean;
  onRefreshOrders?: () => void | Promise<void>;
  onShowToast?: (message: string, type?: 'success' | 'info' | 'warning' | 'error', title?: string) => void;
}

interface DraftOrderItem {
  key: string;
  productId?: number;
  productName: string;
  price: number;
  quantity: number;
  noodleType?: string;
  notes?: string;
}

const DEFAULT_SAMPLE_TABLES: DiningTable[] = [
  { id: 1, tableNumber: 'A01', capacity: 4, position: 'Khu A - Trong nhà', status: 'available', currentOrderId: null, isActive: true },
  { id: 2, tableNumber: 'A02', capacity: 4, position: 'Khu A - Trong nhà', status: 'available', currentOrderId: null, isActive: true },
  { id: 3, tableNumber: 'A03', capacity: 2, position: 'Khu A - Trong nhà', status: 'available', currentOrderId: null, isActive: true },
  { id: 4, tableNumber: 'A04', capacity: 4, position: 'Khu A - Trong nhà', status: 'available', currentOrderId: null, isActive: true },
  { id: 5, tableNumber: 'B01', capacity: 6, position: 'Khu B - Sân vườn', status: 'available', currentOrderId: null, isActive: true },
  { id: 6, tableNumber: 'B02', capacity: 4, position: 'Khu B - Sân vườn', status: 'available', currentOrderId: null, isActive: true },
  { id: 7, tableNumber: 'B03', capacity: 4, position: 'Khu B - Sân vườn', status: 'available', currentOrderId: null, isActive: true },
  { id: 8, tableNumber: 'B04', capacity: 6, position: 'Khu B - Sân vườn', status: 'available', currentOrderId: null, isActive: true },
  { id: 9, tableNumber: 'VIP01', capacity: 10, position: 'Phòng VIP', status: 'available', currentOrderId: null, isActive: true },
];

const NOODLE_TYPES = ['', 'Bột gạo', 'Bột lọc', 'Bột mì'] as const;

const STATUS_META: Record<
  DiningTable['status'],
  { label: string; badge: string; cardBorder: string; dot: string }
> = {
  available: {
    label: 'Bàn trống',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    cardBorder: 'border-emerald-200 hover:border-emerald-400 bg-white',
    dot: 'bg-emerald-500',
  },
  occupied: {
    label: 'Đang phục vụ',
    badge: 'bg-amber-100 text-amber-800 border-amber-300',
    cardBorder: 'border-[#D97706] bg-amber-50/60',
    dot: 'bg-[#D97706]',
  },
  reserved: {
    label: 'Đã đặt trước',
    badge: 'bg-sky-100 text-sky-800 border-sky-200',
    cardBorder: 'border-sky-300 bg-sky-50/40',
    dot: 'bg-sky-500',
  },
  cleaning: {
    label: 'Đang dọn',
    badge: 'bg-stone-200 text-stone-700 border-stone-300',
    cardBorder: 'border-stone-300 bg-stone-50',
    dot: 'bg-stone-500',
  },
};

export function DineInTablesPanel({
  orders,
  products,
  isBackendConnected,
  onRefreshOrders,
  onShowToast,
}: DineInTablesPanelProps) {
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedTableId, setSelectedTableId] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | DiningTable['status']>('all');
  const [tableSearch, setTableSearch] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState('');

  // Local cache for orders freshly created/appended via POS before parent orders refresh
  const [localOrdersById, setLocalOrdersById] = useState<Record<number, Order>>({});

  // Add/Edit table form state
  const [showTableForm, setShowTableForm] = useState(false);
  const [editingTableId, setEditingTableId] = useState<number | null>(null);
  const [tableForm, setTableForm] = useState({
    tableNumber: '',
    capacity: 4,
    position: 'Khu A - Trong nhà',
  });

  // POS order builder state
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [itemQuantity, setItemQuantity] = useState<number>(1);
  const [itemNoodleType, setItemNoodleType] = useState<string>('');
  const [itemNotes, setItemNotes] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>('');
  const [orderNotes, setOrderNotes] = useState<string>('');
  const [draftItems, setDraftItems] = useState<DraftOrderItem[]>([]);

  // Transfer & checkout state
  const [transferTargetId, setTransferTargetId] = useState<string>('');
  const [checkoutMethod, setCheckoutMethod] = useState<'cod' | 'momo'>('cod');

  const availableProducts = useMemo(
    () => products.filter((p) => p.isAvailable !== false),
    [products]
  );

  useEffect(() => {
    if (availableProducts.length > 0 && !selectedProductId) {
      setSelectedProductId(availableProducts[0].id);
    }
  }, [availableProducts, selectedProductId]);

  const loadTables = useCallback(async () => {
    if (!isBackendConnected) {
      setTables((prev) => (prev.length > 0 ? prev : DEFAULT_SAMPLE_TABLES));
      return;
    }
    setLoading(true);
    try {
      const data = await ApiService.getTables();
      setTables(data);
    } catch {
      setTables((prev) => (prev.length > 0 ? prev : DEFAULT_SAMPLE_TABLES));
    } finally {
      setLoading(false);
    }
  }, [isBackendConnected]);

  useEffect(() => {
    loadTables();
  }, [loadTables]);

  const selectedTable = useMemo(
    () => tables.find((t) => t.id === selectedTableId) || null,
    [tables, selectedTableId]
  );

  const findActiveOrderForTable = useCallback(
    (table: DiningTable): Order | undefined => {
      if (!table.currentOrderId) return undefined;
      const fromProps = orders.find((o) => Number(o.id) === Number(table.currentOrderId));
      if (fromProps) return fromProps;
      return localOrdersById[Number(table.currentOrderId)];
    },
    [orders, localOrdersById]
  );

  const activeOrder = useMemo(
    () => (selectedTable ? findActiveOrderForTable(selectedTable) : undefined),
    [selectedTable, findActiveOrderForTable]
  );

  // Reset per-table form inputs when switching selected table
  useEffect(() => {
    setActionError('');
    setDraftItems([]);
    setItemQuantity(1);
    setItemNoodleType('');
    setItemNotes('');
    setCustomerName('');
    setOrderNotes('');
    setTransferTargetId('');
    setCheckoutMethod('cod');
  }, [selectedTableId]);

  const groupedTables = useMemo(() => {
    const groups = new Map<string, DiningTable[]>();
    const q = tableSearch.trim().toLowerCase();
    for (const table of tables.filter((t) => t.isActive !== false)) {
      if (statusFilter !== 'all' && table.status !== statusFilter) continue;
      if (q) {
        const hay = `${table.tableNumber} ${table.position || ''}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      const area = table.position?.trim() || 'Khu vực chung';
      if (!groups.has(area)) groups.set(area, []);
      groups.get(area)!.push(table);
    }
    return Array.from(groups.entries());
  }, [tables, statusFilter, tableSearch]);

  const counts = useMemo(() => {
    const active = tables.filter((t) => t.isActive !== false);
    const totalSeats = active.reduce((s, t) => s + (t.capacity || 0), 0);
    const occupiedSeats = active
      .filter((t) => t.status === 'occupied')
      .reduce((s, t) => s + (t.capacity || 0), 0);
    return {
      total: active.length,
      available: active.filter((t) => t.status === 'available').length,
      occupied: active.filter((t) => t.status === 'occupied').length,
      reserved: active.filter((t) => t.status === 'reserved').length,
      cleaning: active.filter((t) => t.status === 'cleaning').length,
      totalSeats,
      occupiedSeats,
    };
  }, [tables]);

  const activeDineInTotal = useMemo(() => {
    return tables
      .filter((t) => t.isActive !== false && t.status === 'occupied')
      .reduce((sum, t) => {
        const ord = findActiveOrderForTable(t);
        return sum + (ord?.totalAmount || 0);
      }, 0);
  }, [tables, findActiveOrderForTable]);

  const availableTransferTargets = useMemo(
    () =>
      tables.filter(
        (t) => t.isActive !== false && t.status === 'available' && t.id !== selectedTableId
      ),
    [tables, selectedTableId]
  );

  const draftTotal = useMemo(
    () => draftItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [draftItems]
  );

  const handleAddDraftItem = () => {
    const product = availableProducts.find((p) => p.id === selectedProductId);
    if (!product || itemQuantity <= 0) return;

    const noodle = itemNoodleType.trim() || undefined;
    const notes = itemNotes.trim() || undefined;
    const key = `${product.id}|${noodle || ''}|${notes || ''}`;
    const productId = /^\d+$/.test(String(product.id)) ? Number(product.id) : undefined;

    setDraftItems((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) =>
          i.key === key ? { ...i, quantity: i.quantity + itemQuantity } : i
        );
      }
      return [
        ...prev,
        {
          key,
          productId,
          productName: product.name,
          price: product.price,
          quantity: itemQuantity,
          noodleType: noodle,
          notes,
        },
      ];
    });
    setItemQuantity(1);
    setItemNotes('');
  };

  const handleUpdateDraftQty = (key: string, delta: number) => {
    setDraftItems((prev) =>
      prev
        .map((i) => (i.key === key ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0)
    );
  };

  const handleSubmitTableOrder = async () => {
    if (!selectedTable || draftItems.length === 0) return;
    setActionLoading(true);
    setActionError('');
    const payload = {
      customerName: customerName.trim() || `Khách bàn ${selectedTable.tableNumber}`,
      paymentMethod: 'cod',
      notes: orderNotes.trim() || undefined,
      items: draftItems.map((it) => ({
        productId: it.productId,
        productName: it.productName,
        quantity: it.quantity,
        price: it.price,
        noodleType: it.noodleType,
        notes: it.notes,
        subtotal: it.price * it.quantity,
      })),
    };

    try {
      if (isBackendConnected) {
        const updatedOrder = await ApiService.createOrAppendTableOrder(selectedTable.id, payload);
        const orderIdNum = Number(updatedOrder.id);
        if (!Number.isNaN(orderIdNum)) {
          setLocalOrdersById((prev) => ({ ...prev, [orderIdNum]: updatedOrder }));
        }
        setTables((prev) =>
          prev.map((t) =>
            t.id === selectedTable.id
              ? { ...t, status: 'occupied', currentOrderId: Number.isNaN(orderIdNum) ? t.currentOrderId : orderIdNum }
              : t
          )
        );
        await onRefreshOrders?.();
      } else {
        const existing = findActiveOrderForTable(selectedTable);
        const orderIdNum = existing ? Number(existing.id) : Date.now();
        const mergedItems = [...(existing?.items || []), ...payload.items];
        const total = mergedItems.reduce((s, i) => s + i.subtotal, 0);
        const localOrder: Order = {
          id: String(orderIdNum),
          customerName: existing?.customerName || payload.customerName,
          phone: existing?.phone || '',
          address: `Tại bàn ${selectedTable.tableNumber}`,
          tableId: selectedTable.id,
          tableNumber: selectedTable.tableNumber,
          orderType: 'dine-in',
          subtotal: total,
          discountAmount: 0,
          shippingFee: 0,
          totalAmount: total,
          paymentMethod: 'cod',
          paymentStatus: 'pending',
          status: 'preparing',
          notes: payload.notes || existing?.notes,
          items: mergedItems,
          createdAt: existing?.createdAt || new Date().toISOString(),
        };
        setLocalOrdersById((prev) => ({ ...prev, [orderIdNum]: localOrder }));
        setTables((prev) =>
          prev.map((t) =>
            t.id === selectedTable.id ? { ...t, status: 'occupied', currentOrderId: orderIdNum } : t
          )
        );
      }

      setDraftItems([]);
      setOrderNotes('');
      onShowToast?.(
        selectedTable.status === 'occupied'
          ? `Đã gọi thêm món cho bàn ${selectedTable.tableNumber}`
          : `Đã mở bàn ${selectedTable.tableNumber} và gửi bếp`,
        'success',
        'Bán tại chỗ'
      );
    } catch (err: any) {
      const msg = err?.message || 'Không thể gửi order cho bàn';
      setActionError(msg);
      onShowToast?.(msg, 'error', 'Bán tại chỗ');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCheckoutTable = async () => {
    if (!selectedTable) return;
    setActionLoading(true);
    setActionError('');
    try {
      if (isBackendConnected) {
        const res = await ApiService.checkoutTable(selectedTable.id, checkoutMethod);
        setTables((prev) => prev.map((t) => (t.id === selectedTable.id ? res.table : t)));
        await onRefreshOrders?.();
        onShowToast?.(res.message || `Đã thanh toán & trả bàn ${selectedTable.tableNumber}`, 'success', 'Thanh toán bàn');
      } else {
        setTables((prev) =>
          prev.map((t) =>
            t.id === selectedTable.id ? { ...t, status: 'available', currentOrderId: null } : t
          )
        );
        onShowToast?.(`Đã thanh toán & trả bàn ${selectedTable.tableNumber}`, 'success', 'Thanh toán bàn');
      }
    } catch (err: any) {
      const msg = err?.message || 'Không thể thanh toán trả bàn';
      setActionError(msg);
      onShowToast?.(msg, 'error', 'Thanh toán bàn');
    } finally {
      setActionLoading(false);
    }
  };

  const handleTransferTable = async () => {
    if (!selectedTable || !transferTargetId) return;
    const targetId = Number(transferTargetId);
    if (Number.isNaN(targetId)) return;
    setActionLoading(true);
    setActionError('');
    try {
      if (isBackendConnected) {
        const res = await ApiService.transferTable(selectedTable.id, targetId);
        const orderIdNum = Number(res.order.id);
        if (!Number.isNaN(orderIdNum)) {
          setLocalOrdersById((prev) => ({ ...prev, [orderIdNum]: res.order }));
        }
        setTables((prev) =>
          prev.map((t) => {
            if (t.id === res.fromTable.id) return res.fromTable;
            if (t.id === res.toTable.id) return res.toTable;
            return t;
          })
        );
        setSelectedTableId(res.toTable.id);
        await onRefreshOrders?.();
        onShowToast?.(res.message || `Đã chuyển sang bàn ${res.toTable.tableNumber}`, 'success', 'Chuyển bàn');
      } else {
        const target = tables.find((t) => t.id === targetId);
        if (!target) return;
        const movingOrderId = selectedTable.currentOrderId || null;
        setTables((prev) =>
          prev.map((t) => {
            if (t.id === selectedTable.id) return { ...t, status: 'available', currentOrderId: null };
            if (t.id === targetId) return { ...t, status: 'occupied', currentOrderId: movingOrderId };
            return t;
          })
        );
        setSelectedTableId(targetId);
        onShowToast?.(`Đã chuyển bàn ${selectedTable.tableNumber} → ${target.tableNumber}`, 'success', 'Chuyển bàn');
      }
      setTransferTargetId('');
    } catch (err: any) {
      const msg = err?.message || 'Không thể chuyển bàn';
      setActionError(msg);
      onShowToast?.(msg, 'error', 'Chuyển bàn');
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleOrderServed = async (served: boolean) => {
    if (!selectedTable || !activeOrder) return;
    setActionLoading(true);
    setActionError('');
    try {
      if (isBackendConnected) {
        const res = await ApiService.markTableOrderServed(selectedTable.id, served);
        setLocalOrdersById((prev) => ({ ...prev, [Number(res.order.id)]: res.order }));
        onShowToast?.(res.message, served ? 'success' : 'info', 'Tình trạng món tại bàn');
        await onRefreshOrders?.();
      } else {
        const updatedOrder: Order = {
          ...activeOrder,
          deliveryProgress: served ? 80 : 25,
          deliveryStage: served
            ? `Đã mang món ra bàn ${selectedTable.tableNumber} — chờ tính tiền`
            : `Bếp đang nấu món cho bàn ${selectedTable.tableNumber}`,
        };
        setLocalOrdersById((prev) => ({ ...prev, [Number(activeOrder.id)]: updatedOrder }));
        onShowToast?.(
          served ? `Đã mang món ra bàn ${selectedTable.tableNumber}` : `Bếp đang nấu món cho bàn ${selectedTable.tableNumber}`,
          served ? 'success' : 'info',
          'Tình trạng món tại bàn'
        );
      }
    } catch (err: any) {
      const msg = err?.message || 'Không thể cập nhật tình trạng ra món';
      setActionError(msg);
      onShowToast?.(msg, 'error', 'Tình trạng món tại bàn');
    } finally {
      setActionLoading(false);
    }
  };

  const handleQuickStatusChange = async (table: DiningTable, status: DiningTable['status']) => {
    setActionLoading(true);
    setActionError('');
    try {
      if (isBackendConnected) {
        const updated = await ApiService.updateTableStatus(table.id, status);
        setTables((prev) => prev.map((t) => (t.id === table.id ? updated : t)));
      } else {
        setTables((prev) => prev.map((t) => (t.id === table.id ? { ...t, status } : t)));
      }
      onShowToast?.(`Bàn ${table.tableNumber}: ${STATUS_META[status].label}`, 'info', 'Trạng thái bàn');
    } catch (err: any) {
      const msg = err?.message || 'Không thể cập nhật trạng thái bàn';
      setActionError(msg);
      onShowToast?.(msg, 'error', 'Trạng thái bàn');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveTableForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = tableForm.tableNumber.trim().toUpperCase();
    if (!num || tableForm.capacity < 1) return;
    setActionLoading(true);
    setActionError('');
    try {
      if (editingTableId !== null) {
        if (isBackendConnected) {
          const updated = await ApiService.updateTable(editingTableId, {
            tableNumber: num,
            capacity: Number(tableForm.capacity),
            position: tableForm.position.trim() || undefined,
          });
          setTables((prev) => prev.map((t) => (t.id === editingTableId ? updated : t)));
        } else {
          setTables((prev) =>
            prev.map((t) =>
              t.id === editingTableId
                ? { ...t, tableNumber: num, capacity: Number(tableForm.capacity), position: tableForm.position.trim() || undefined }
                : t
            )
          );
        }
        onShowToast?.(`Đã cập nhật bàn ${num}`, 'success', 'Quản lý bàn');
      } else {
        if (isBackendConnected) {
          const created = await ApiService.createTable({
            tableNumber: num,
            capacity: Number(tableForm.capacity),
            position: tableForm.position.trim() || undefined,
          });
          setTables((prev) => [...prev, created]);
        } else {
          const nextId = Math.max(0, ...tables.map((t) => t.id)) + 1;
          setTables((prev) => [
            ...prev,
            {
              id: nextId,
              tableNumber: num,
              capacity: Number(tableForm.capacity),
              position: tableForm.position.trim() || 'Khu A - Trong nhà',
              status: 'available',
              currentOrderId: null,
              isActive: true,
            },
          ]);
        }
        onShowToast?.(`Đã thêm bàn ${num}`, 'success', 'Quản lý bàn');
      }
      setTableForm({ tableNumber: '', capacity: 4, position: 'Khu A - Trong nhà' });
      setEditingTableId(null);
      setShowTableForm(false);
    } catch (err: any) {
      const msg = err?.message || 'Không thể lưu thông tin bàn';
      setActionError(msg);
      onShowToast?.(msg, 'error', 'Quản lý bàn');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteTable = async (table: DiningTable) => {
    if (table.status === 'occupied') {
      setActionError('Không thể xóa bàn đang có khách phục vụ.');
      return;
    }
    if (!window.confirm(`Bạn có chắc chắn muốn xóa bàn ${table.tableNumber}?`)) return;
    setActionLoading(true);
    setActionError('');
    try {
      if (isBackendConnected) {
        await ApiService.deleteTable(table.id);
      }
      setTables((prev) => prev.filter((t) => t.id !== table.id));
      if (selectedTableId === table.id) setSelectedTableId(null);
      onShowToast?.(`Đã xóa bàn ${table.tableNumber}`, 'success', 'Quản lý bàn');
    } catch (err: any) {
      const msg = err?.message || 'Không thể xóa bàn';
      setActionError(msg);
      onShowToast?.(msg, 'error', 'Quản lý bàn');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-serif font-bold text-[#2B170E] flex items-center gap-2">
            <UtensilsCrossed className="w-5 h-5 text-[#9A5B13]" />
            Quản Lý Bán Tại Chỗ • Sơ Đồ Bàn
          </h3>
          <p className="text-xs text-[#6B503B]">
            Chọn bàn để mở bàn, gọi thêm món, chuyển bàn hoặc thanh toán trả bàn trực tiếp.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              loadTables();
              onRefreshOrders?.();
            }}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-[#FDF8EF] hover:bg-[#F3E7D3] text-[#2B170E] border border-[#D4BC96] transition-all cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingTableId(null);
              setTableForm({ tableNumber: '', capacity: 4, position: 'Khu A - Trong nhà' });
              setShowTableForm((prev) => !prev);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-[#A82A1D] hover:bg-[#8E2217] text-[#FAF3E6] shadow-xs transition-all cursor-pointer border border-[#E3B463]/35"
          >
            <Plus className="w-3.5 h-3.5" />
            Thêm bàn mới
          </button>
        </div>
      </div>

      {/* Actionable Floor-Map Filter & Occupancy Bar (replaces static AI KPI boxes) */}
      <div className="rounded-xl border border-[#D4BC96] bg-[#FDF8EF] px-4 py-3 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        {/* Interactive Status Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Lọc trạng thái bàn">
          {[
            { key: 'all' as const, label: 'Tất cả', count: counts.total, dot: 'bg-[#2B170E]' },
            { key: 'available' as const, label: 'Bàn trống', count: counts.available, dot: 'bg-emerald-500' },
            { key: 'occupied' as const, label: 'Đang phục vụ', count: counts.occupied, dot: 'bg-[#C88A2E]' },
            { key: 'reserved' as const, label: 'Đã đặt trước', count: counts.reserved, dot: 'bg-sky-500' },
            { key: 'cleaning' as const, label: 'Đang dọn', count: counts.cleaning, dot: 'bg-stone-500' },
          ].map((item) => {
            const active = statusFilter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setStatusFilter(item.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer border ${
                  active
                    ? 'bg-[#2B170E] text-[#FAF3E6] border-[#C88A2E]/60 shadow-xs'
                    : 'bg-white text-[#4F3727] border-[#E2CFAF] hover:border-[#C88A2E]'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${active ? 'bg-[#E3B463]' : item.dot}`} />
                <span>{item.label}</span>
                <span className={`font-mono text-[11px] px-1.5 py-0.2 rounded ${
                  active ? 'bg-[#C88A2E]/25 text-[#E3B463]' : 'bg-[#F3E7D3] text-[#6B503B]'
                }`}>
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Live Occupancy Meter + Search */}
        <div className="flex flex-wrap items-center gap-3 xl:justify-end">
          <div className="flex items-center gap-2.5 text-xs text-[#4F3727] bg-white border border-[#E2CFAF] rounded-lg px-3 py-1.5">
            <span className="font-semibold text-[#6B503B]">Công suất:</span>
            <span className="font-mono font-bold text-[#2B170E]">
              {counts.occupied}/{counts.total} bàn
            </span>
            <div className="w-16 h-1.5 rounded-full bg-[#EFE3CE] overflow-hidden" aria-hidden="true">
              <div
                className="h-full bg-[#A82A1D] transition-all duration-300"
                style={{ width: `${counts.total > 0 ? Math.round((counts.occupied / counts.total) * 100) : 0}%` }}
              />
            </div>
            {activeDineInTotal > 0 && (
              <>
                <span className="text-[#D4BC96]">|</span>
                <span className="font-semibold text-[#9A5B13]">
                  Tạm tính: {activeDineInTotal.toLocaleString('vi-VN')} đ
                </span>
              </>
            )}
          </div>
          <input
            type="text"
            value={tableSearch}
            onChange={(e) => setTableSearch(e.target.value)}
            placeholder="Tìm mã bàn (A01, VIP...)"
            aria-label="Tìm mã bàn hoặc khu vực"
            className="text-xs px-3 py-1.5 rounded-lg border border-[#D4BC96] bg-white text-[#2B170E] placeholder:text-[#9C8269] focus:outline-none focus:border-[#9A5B13] w-44"
          />
        </div>
      </div>

      {/* Add / Edit Table Inline Form */}
      {showTableForm && (
        <form
          onSubmit={handleSaveTableForm}
          className="bg-[#FAF8F5] border border-[#E5E1D8] rounded-2xl p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#2D241E]">
              {editingTableId !== null ? 'Chỉnh sửa thông tin bàn' : 'Thêm bàn mới vào sơ đồ'}
            </h4>
            <button
              type="button"
              onClick={() => {
                setShowTableForm(false);
                setEditingTableId(null);
              }}
              className="text-[#8B7E74] hover:text-[#2D241E]"
              aria-label="Đóng form bàn"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-[#8B7E74] mb-1">Số bàn *</label>
              <input
                type="text"
                required
                value={tableForm.tableNumber}
                onChange={(e) => setTableForm((prev) => ({ ...prev, tableNumber: e.target.value }))}
                placeholder="VD: C01"
                className="w-full text-xs p-2 rounded-xl border border-[#E5E1D8] bg-white text-[#2D241E] focus:outline-[#D97706]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-[#8B7E74] mb-1">Sức chứa (ghế) *</label>
              <input
                type="number"
                min={1}
                max={30}
                required
                value={tableForm.capacity}
                onChange={(e) =>
                  setTableForm((prev) => ({ ...prev, capacity: Number(e.target.value) || 2 }))
                }
                className="w-full text-xs p-2 rounded-xl border border-[#E5E1D8] bg-white text-[#2D241E] focus:outline-[#D97706]"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-[#8B7E74] mb-1">Khu vực</label>
              <input
                type="text"
                value={tableForm.position}
                onChange={(e) => setTableForm((prev) => ({ ...prev, position: e.target.value }))}
                placeholder="VD: Khu A - Trong nhà"
                className="w-full text-xs p-2 rounded-xl border border-[#E5E1D8] bg-white text-[#2D241E] focus:outline-[#D97706]"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={actionLoading}
                className="w-full bg-[#2D241E] hover:bg-[#D97706] text-white text-xs font-bold py-2 px-4 rounded-xl transition-all cursor-pointer"
              >
                {editingTableId !== null ? 'Lưu thay đổi' : 'Lưu bàn mới'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Main Split Layout: Floor Map + Interactive Action Drawer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Floor Map */}
        <div className={selectedTable ? 'lg:col-span-7 space-y-5' : 'lg:col-span-12 space-y-5'}>
          {groupedTables.length === 0 ? (
            <div className="bg-[#FDF8EF] border border-[#D4BC96] rounded-xl p-8 text-center text-xs text-[#6B503B]">
              {statusFilter !== 'all' || tableSearch.trim()
                ? 'Không có bàn nào khớp bộ lọc hiện tại.'
                : 'Chưa có bàn nào trong sơ đồ. Bấm "Thêm bàn mới" để khởi tạo.'}
            </div>
          ) : (
            groupedTables.map(([areaName, areaTables]) => (
              <div
                key={areaName}
                className="bg-[#FDF8EF] border border-[#D4BC96] rounded-xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between pb-2 border-b border-[#E2CFAF]">
                  <h4 className="text-xs font-black uppercase tracking-wider text-[#2B170E]">
                    {areaName}
                  </h4>
                  <span className="text-[11px] font-semibold text-[#6B503B] font-mono">
                    {areaTables.filter((t) => t.status === 'occupied').length}/{areaTables.length} đang dùng
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {areaTables.map((table) => {
                    const meta = STATUS_META[table.status] || STATUS_META.available;
                    const tableOrder = findActiveOrderForTable(table);
                    const itemCount = tableOrder
                      ? tableOrder.items.reduce((s, it) => s + it.quantity, 0)
                      : 0;
                    const isSelected = selectedTableId === table.id;

                    return (
                      <button
                        key={table.id}
                        type="button"
                        onClick={() => setSelectedTableId(table.id)}
                        className={`text-left p-3.5 rounded-2xl border-2 transition-all cursor-pointer ${meta.cardBorder} ${
                          isSelected ? 'ring-2 ring-[#D97706] shadow-md scale-[1.01]' : 'shadow-2xs'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-base font-black text-[#2D241E]">
                            {table.tableNumber}
                          </span>
                          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${meta.dot}`} />
                        </div>

                        <div className="mt-1.5 flex items-center gap-1 text-[10px] text-[#8B7E74] font-medium">
                          <Users className="w-3 h-3" />
                          <span>{table.capacity} ghế</span>
                        </div>

                        <div className="mt-2">
                          <span
                            className={`inline-block text-[9px] font-bold px-2 py-0.5 rounded-full border ${meta.badge}`}
                          >
                            {meta.label}
                          </span>
                        </div>

                        {table.status === 'occupied' && (
                          <div className="mt-2.5 pt-2 border-t border-amber-200/80 text-[10px] space-y-1">
                            {tableOrder ? (
                              <>
                                <div className="flex items-center justify-between text-[#8B7E74] font-mono">
                                  <span>{formatOrderCode(tableOrder.id, tableOrder.orderCode)}</span>
                                  <span>{itemCount} món</span>
                                </div>
                                <p className="font-black text-[#D97706] text-xs">
                                  {tableOrder.totalAmount.toLocaleString('vi-VN')}đ
                                </p>
                                <div className="flex flex-wrap gap-1 pt-0.5">
                                  <span
                                    className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${
                                      (tableOrder.deliveryProgress ?? 0) >= 80
                                        ? 'bg-sky-50 text-sky-800 border-sky-200'
                                        : 'bg-amber-100/80 text-amber-900 border-amber-300'
                                    }`}
                                  >
                                    {(tableOrder.deliveryProgress ?? 0) >= 80 ? 'Đã ra bàn' : 'Bếp đang nấu'}
                                  </span>
                                  <span
                                    className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${
                                      tableOrder.paymentStatus === 'paid'
                                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                        : 'bg-rose-50 text-rose-700 border-rose-200'
                                    }`}
                                  >
                                    {tableOrder.paymentStatus === 'paid' ? 'Đã tính tiền' : 'Chưa tính tiền'}
                                  </span>
                                </div>
                              </>
                            ) : (
                              <p className="text-amber-700 font-semibold">
                                Đơn #{table.currentOrderId || '—'}
                              </p>
                            )}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Table Action Drawer */}
        {selectedTable && (
          <div className="lg:col-span-5 bg-white border-2 border-[#E5E1D8] rounded-2xl p-4 shadow-sm space-y-4">
            {/* Drawer Header */}
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#F3F0E9]">
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-base font-black text-[#2D241E]">
                    Bàn {selectedTable.tableNumber}
                  </h4>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      (STATUS_META[selectedTable.status] || STATUS_META.available).badge
                    }`}
                  >
                    {(STATUS_META[selectedTable.status] || STATUS_META.available).label}
                  </span>
                </div>
                <p className="text-[11px] text-[#8B7E74] mt-0.5">
                  {selectedTable.capacity} ghế
                  {selectedTable.position ? ` • ${selectedTable.position}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  title="Sửa bàn"
                  onClick={() => {
                    setEditingTableId(selectedTable.id);
                    setTableForm({
                      tableNumber: selectedTable.tableNumber,
                      capacity: selectedTable.capacity,
                      position: selectedTable.position || '',
                    });
                    setShowTableForm(true);
                  }}
                  className="p-1.5 rounded-lg hover:bg-[#F3F0E9] text-[#8B7E74] hover:text-[#2D241E]"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Xóa bàn"
                  disabled={selectedTable.status === 'occupied' || actionLoading}
                  onClick={() => handleDeleteTable(selectedTable)}
                  className="p-1.5 rounded-lg hover:bg-red-50 text-[#8B7E74] hover:text-red-600 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTableId(null)}
                  className="p-1.5 rounded-lg hover:bg-[#F3F0E9] text-[#8B7E74] hover:text-[#2D241E]"
                  aria-label="Đóng chi tiết bàn"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {actionError && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{actionError}</span>
              </div>
            )}

            {/* Quick Status Actions (for non-occupied tables) */}
            {selectedTable.status !== 'occupied' && (
              <div className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#8B7E74]">
                  Đổi trạng thái nhanh
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(['available', 'reserved', 'cleaning'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={selectedTable.status === st || actionLoading}
                      onClick={() => handleQuickStatusChange(selectedTable, st)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer disabled:opacity-50 ${
                        selectedTable.status === st
                          ? 'bg-[#2D241E] text-white border-[#2D241E]'
                          : 'bg-[#FAF8F5] hover:bg-[#F3F0E9] text-[#2D241E] border-[#E5E1D8]'
                      }`}
                    >
                      {st === 'available' ? 'Sẵn sàng' : st === 'reserved' ? 'Đặt trước' : 'Đang dọn'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Active Bill Section */}
            {selectedTable.status === 'occupied' && (
              <div className="bg-[#FAF8F5] border border-[#E5E1D8] rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <h5 className="text-xs font-black uppercase tracking-wider text-[#2D241E] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#D97706]" />
                    Bill Bàn Hiện Tại {activeOrder ? `(${formatOrderCode(activeOrder.id, activeOrder.orderCode)})` : ''}
                  </h5>
                  {activeOrder && (
                    <span className="text-[10px] font-semibold text-[#8B7E74]">
                      {activeOrder.customerName}
                    </span>
                  )}
                </div>
                {activeOrder && activeOrder.items.length > 0 ? (
                  <>
                    {/* Tình trạng món ra bàn & trạng thái thanh toán */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E5E1D8]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            (activeOrder.deliveryProgress ?? 0) >= 80
                              ? 'bg-sky-100 text-sky-800 border-sky-300'
                              : 'bg-amber-100 text-amber-900 border-amber-300'
                          }`}
                        >
                          {(activeOrder.deliveryProgress ?? 0) >= 80 ? '✓ Đã mang món ra bàn' : '⏳ Bếp đang nấu'}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            activeOrder.paymentStatus === 'paid'
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                              : 'bg-rose-100 text-rose-800 border-rose-300'
                          }`}
                        >
                          {activeOrder.paymentStatus === 'paid' ? 'Đã tính tiền' : 'Chưa tính tiền'}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => handleToggleOrderServed((activeOrder.deliveryProgress ?? 0) < 80)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer border disabled:opacity-50 ${
                          (activeOrder.deliveryProgress ?? 0) >= 80
                            ? 'bg-white text-[#6B503B] border-[#D4BC96] hover:bg-[#F3E7D3]'
                            : 'bg-sky-600 hover:bg-sky-700 text-white border-sky-600'
                        }`}
                      >
                        {(activeOrder.deliveryProgress ?? 0) >= 80
                          ? 'Chuyển lại: Bếp đang nấu'
                          : 'Xác nhận đã ra bàn'}
                      </button>
                    </div>

                    <div className="divide-y divide-[#E5E1D8] max-h-44 overflow-y-auto pr-1">
                      {activeOrder.items.map((it, idx) => (
                        <div key={idx} className="py-1.5 flex items-start justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <p className="font-bold text-[#2D241E] truncate">
                              <span className="text-[#D97706] font-mono mr-1">{it.quantity}x</span>
                              {it.productName}
                            </p>
                            {it.noodleType && (
                              <span className="text-[10px] text-[#8B7E74] mr-2">Sợi: {it.noodleType}</span>
                            )}
                            {it.notes && (
                              <span className="text-[10px] text-[#8B7E74] italic">({it.notes})</span>
                            )}
                          </div>
                          <span className="font-bold text-[#2D241E] shrink-0">
                            {(it.subtotal || it.price * it.quantity).toLocaleString('vi-VN')}đ
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="pt-2 border-t border-[#E5E1D8] flex items-center justify-between text-xs">
                      <span className="font-bold text-[#8B7E74]">Tạm tính hiện tại:</span>
                      <span className="font-black text-base text-[#D97706]">
                        {activeOrder.totalAmount.toLocaleString('vi-VN')}đ
                      </span>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-[#8B7E74] italic">
                    Bàn đang có đơn #{selectedTable.currentOrderId || '—'}. Bấm "Làm mới" nếu chưa thấy món.
                  </p>
                )}
              </div>
            )}

            {/* POS Order Builder (Open Table or Add Items) */}
            <div className="bg-[#FAF8F5] border border-[#E5E1D8] rounded-xl p-3 space-y-2.5">
              <h5 className="text-xs font-black uppercase tracking-wider text-[#2D241E] flex items-center gap-1.5">
                <ShoppingBag className="w-3.5 h-3.5 text-[#D97706]" />
                {selectedTable.status === 'occupied' ? 'Gọi Thêm Món' : 'Mở Bàn & Gọi Món'}
              </h5>

              {selectedTable.status !== 'occupied' && (
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={`Tên khách (mặc định: Khách bàn ${selectedTable.tableNumber})`}
                  className="w-full text-xs p-2 rounded-lg border border-[#E5E1D8] bg-white text-[#2D241E] focus:outline-[#D97706]"
                />
              )}

              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-8">
                  <label className="block text-[10px] font-bold text-[#8B7E74] mb-0.5">Chọn món</label>
                  <select
                    aria-label="Chọn món"
                    value={selectedProductId}
                    onChange={(e) => setSelectedProductId(e.target.value)}
                    className="w-full text-xs p-2 rounded-lg border border-[#E5E1D8] bg-white text-[#2D241E] focus:outline-[#D97706]"
                  >
                    {availableProducts.length === 0 ? (
                      <option value="">Không có món khả dụng</option>
                    ) : (
                      availableProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.price.toLocaleString('vi-VN')}đ)
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div className="col-span-4">
                  <label className="block text-[10px] font-bold text-[#8B7E74] mb-0.5">SL</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    aria-label="Số lượng món"
                    value={itemQuantity}
                    onChange={(e) => setItemQuantity(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full text-xs p-2 rounded-lg border border-[#E5E1D8] bg-white text-[#2D241E] focus:outline-[#D97706]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-5">
                  <label className="block text-[10px] font-bold text-[#8B7E74] mb-0.5">Loại sợi</label>
                  <select
                    aria-label="Loại sợi"
                    value={itemNoodleType}
                    onChange={(e) => setItemNoodleType(e.target.value)}
                    className="w-full text-xs p-2 rounded-lg border border-[#E5E1D8] bg-white text-[#2D241E] focus:outline-[#D97706]"
                  >
                    {NOODLE_TYPES.map((nt) => (
                      <option key={nt || 'none'} value={nt}>
                        {nt || 'Mặc định'}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-7">
                  <label className="block text-[10px] font-bold text-[#8B7E74] mb-0.5">Ghi chú món</label>
                  <input
                    type="text"
                    value={itemNotes}
                    onChange={(e) => setItemNotes(e.target.value)}
                    placeholder="VD: Để nước riêng, ít hành"
                    className="w-full text-xs p-2 rounded-lg border border-[#E5E1D8] bg-white text-[#2D241E] focus:outline-[#D97706]"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleAddDraftItem}
                disabled={availableProducts.length === 0}
                className="w-full py-1.5 rounded-lg text-xs font-bold bg-[#2D241E] hover:bg-[#3E2F26] text-white transition-all cursor-pointer disabled:opacity-40"
              >
                + Thêm vào danh sách gọi
              </button>

              {draftItems.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[#E5E1D8]">
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {draftItems.map((it) => (
                      <div
                        key={it.key}
                        className="flex items-center justify-between gap-2 bg-white p-2 rounded-lg border border-[#E5E1D8] text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-[#2D241E] truncate">{it.productName}</p>
                          <p className="text-[10px] text-[#8B7E74]">
                            {it.noodleType ? `${it.noodleType} • ` : ''}
                            {it.notes ? `${it.notes} • ` : ''}
                            {(it.price * it.quantity).toLocaleString('vi-VN')}đ
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleUpdateDraftQty(it.key, -1)}
                            className="w-6 h-6 rounded bg-[#F3F0E9] hover:bg-[#E5E1D8] font-bold text-xs"
                          >
                            -
                          </button>
                          <span className="w-5 text-center font-mono font-bold">{it.quantity}</span>
                          <button
                            type="button"
                            onClick={() => handleUpdateDraftQty(it.key, 1)}
                            className="w-6 h-6 rounded bg-[#F3F0E9] hover:bg-[#E5E1D8] font-bold text-xs"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <input
                    type="text"
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    placeholder="Ghi chú chung cho bếp..."
                    className="w-full text-xs p-2 rounded-lg border border-[#E5E1D8] bg-white text-[#2D241E] focus:outline-[#D97706]"
                  />

                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={handleSubmitTableOrder}
                    className="w-full py-2.5 rounded-xl text-xs font-bold bg-[#D97706] hover:bg-[#B45309] text-white shadow-xs transition-all cursor-pointer disabled:opacity-50"
                  >
                    {selectedTable.status === 'occupied'
                      ? `Gọi thêm món • +${draftTotal.toLocaleString('vi-VN')}đ`
                      : `Mở bàn & Gọi món • ${draftTotal.toLocaleString('vi-VN')}đ`}
                  </button>
                </div>
              )}
            </div>

            {/* Transfer & Checkout Actions (only when occupied) */}
            {selectedTable.status === 'occupied' && (
              <div className="space-y-3 pt-1">
                {/* Transfer Table */}
                <div className="bg-[#FAF8F5] border border-[#E5E1D8] rounded-xl p-3 space-y-2">
                  <h5 className="text-xs font-black uppercase tracking-wider text-[#2D241E] flex items-center gap-1.5">
                    <ArrowRightLeft className="w-3.5 h-3.5 text-[#D97706]" />
                    Chuyển Bàn
                  </h5>
                  {availableTransferTargets.length === 0 ? (
                    <p className="text-[11px] text-[#8B7E74]">Không còn bàn trống để chuyển.</p>
                  ) : (
                    <div className="flex gap-2">
                      <select
                        aria-label="Chọn bàn đích"
                        value={transferTargetId}
                        onChange={(e) => setTransferTargetId(e.target.value)}
                        className="flex-1 text-xs p-2 rounded-lg border border-[#E5E1D8] bg-white text-[#2D241E] focus:outline-[#D97706]"
                      >
                        <option value="">-- Chọn bàn trống --</option>
                        {availableTransferTargets.map((t) => (
                          <option key={t.id} value={String(t.id)}>
                            Bàn {t.tableNumber} ({t.capacity} ghế{t.position ? ` - ${t.position}` : ''})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={!transferTargetId || actionLoading}
                        onClick={handleTransferTable}
                        className="px-3.5 py-2 rounded-lg text-xs font-bold bg-[#2D241E] hover:bg-[#D97706] text-white transition-all cursor-pointer disabled:opacity-40"
                      >
                        Chuyển bàn
                      </button>
                    </div>
                  )}
                </div>

                {/* Checkout & Free Table */}
                <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 space-y-2.5">
                  <h5 className="text-xs font-black uppercase tracking-wider text-emerald-900 flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-emerald-700" />
                    Thanh Toán & Trả Bàn
                  </h5>
                  {activeOrder && (activeOrder.deliveryProgress ?? 0) < 80 && (
                    <p className="text-[10px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                      Lưu ý: Món tại bàn vẫn đang báo "Bếp đang nấu" — hãy kiểm tra đã ra đủ món trước khi thu tiền.
                    </p>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setCheckoutMethod('cod')}
                      className={`py-2 px-2.5 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                        checkoutMethod === 'cod'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-[#2D241E] border-emerald-200 hover:border-emerald-400'
                      }`}
                    >
                      💵 Tiền mặt
                    </button>
                    <button
                      type="button"
                      onClick={() => setCheckoutMethod('momo')}
                      className={`py-2 px-2.5 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                        checkoutMethod === 'momo'
                          ? 'bg-pink-600 text-white border-pink-600'
                          : 'bg-white text-[#2D241E] border-emerald-200 hover:border-pink-400'
                      }`}
                    >
                      🎀 MoMo
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={handleCheckoutTable}
                    className="w-full py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Check className="w-4 h-4" />
                    Thanh toán & Trả bàn
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
