import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DineInTablesPanel } from '../components/DineInTablesPanel';
import { ApiService } from '../services/api';
import { DiningTable, Order, Product } from '../types';

vi.mock('../services/api', () => ({
  ApiService: {
    getTables: vi.fn(),
    createTable: vi.fn(),
    updateTable: vi.fn(),
    updateTableStatus: vi.fn(),
    deleteTable: vi.fn(),
    createOrAppendTableOrder: vi.fn(),
    markTableOrderServed: vi.fn(),
    checkoutTable: vi.fn(),
    transferTable: vi.fn(),
  },
}));

const sampleTables: DiningTable[] = [
  { id: 1, tableNumber: 'A01', capacity: 4, position: 'Khu A - Trong nhà', status: 'occupied', currentOrderId: 101, isActive: true },
  { id: 2, tableNumber: 'B02', capacity: 4, position: 'Khu B - Sân vườn', status: 'available', currentOrderId: null, isActive: true },
  { id: 3, tableNumber: 'B03', capacity: 6, position: 'Khu B - Sân vườn', status: 'reserved', currentOrderId: null, isActive: true },
];

const sampleOrders: Order[] = [
  {
    id: '101',
    customerName: 'Khách bàn A01',
    phone: '',
    address: 'Tại bàn A01',
    tableId: 1,
    tableNumber: 'A01',
    orderType: 'dine-in',
    subtotal: 130000,
    discountAmount: 0,
    shippingFee: 0,
    totalAmount: 130000,
    paymentMethod: 'cod',
    paymentStatus: 'pending',
    status: 'preparing',
    items: [
      { productId: 1, productName: 'Bánh Canh Cá Lóc', quantity: 2, price: 65000, noodleType: 'Bột gạo', subtotal: 130000 },
    ],
    createdAt: '2026-04-01T10:00:00Z',
  },
];

const sampleProducts: Product[] = [
  { id: '1', name: 'Bánh Canh Cá Lóc', description: 'Đậm vị', price: 65000, isBestSeller: true, isAvailable: true, imageUrl: '', preparationTime: 10 },
  { id: '2', name: 'Chả Cá Thác Lác', description: 'Dai ngon', price: 35000, isBestSeller: false, isAvailable: true, imageUrl: '', preparationTime: 5 },
  { id: '3', name: 'Món Hết Hàng', description: '', price: 40000, isBestSeller: false, isAvailable: false, imageUrl: '', preparationTime: 5 },
];

describe('DineInTablesPanel', () => {
  const onRefreshOrders = vi.fn();
  const onShowToast = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(ApiService.getTables).mockResolvedValue(sampleTables);
  });

  it('renders floor map grouped by area with A01, B02, B03 and status badges', async () => {
    render(
      <DineInTablesPanel
        orders={sampleOrders}
        products={sampleProducts}
        isBackendConnected={true}
        onRefreshOrders={onRefreshOrders}
        onShowToast={onShowToast}
      />
    );

    await waitFor(() => expect(ApiService.getTables).toHaveBeenCalledTimes(1));

    expect(screen.getByText('Khu A - Trong nhà')).toBeInTheDocument();
    expect(screen.getByText('Khu B - Sân vườn')).toBeInTheDocument();
    expect(screen.getByText('A01')).toBeInTheDocument();
    expect(screen.getByText('B02')).toBeInTheDocument();
    expect(screen.getByText('B03')).toBeInTheDocument();
    expect(screen.getAllByText('Đang phục vụ').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Bàn trống').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Đã đặt trước').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('130.000đ')).toBeInTheDocument();
  });

  it('shows active bill for an occupied table and supports checkoutTable & transferTable', async () => {
    const transferredFrom: DiningTable = { ...sampleTables[0], status: 'available', currentOrderId: null };
    const transferredTo: DiningTable = { ...sampleTables[1], status: 'occupied', currentOrderId: 101 };
    const movedOrder: Order = { ...sampleOrders[0], tableId: 2, tableNumber: 'B02' };

    vi.mocked(ApiService.transferTable).mockResolvedValue({
      message: 'Đã chuyển bàn A01 sang B02',
      fromTable: transferredFrom,
      toTable: transferredTo,
      order: movedOrder,
    });

    vi.mocked(ApiService.checkoutTable).mockResolvedValue({
      message: 'Thanh toán thành công',
      order: { ...movedOrder, status: 'completed', paymentStatus: 'paid', paymentMethod: 'momo' },
      table: { ...transferredTo, status: 'available', currentOrderId: null },
    });

    render(
      <DineInTablesPanel
        orders={sampleOrders}
        products={sampleProducts}
        isBackendConnected={true}
        onRefreshOrders={onRefreshOrders}
        onShowToast={onShowToast}
      />
    );

    await waitFor(() => expect(screen.getByText('A01')).toBeInTheDocument());

    // Select occupied table A01
    fireEvent.click(screen.getByText('A01'));
    expect(screen.getByText('Bàn A01')).toBeInTheDocument();
    expect(screen.getByText(/Bill Bàn Hiện Tại/)).toBeInTheDocument();
    expect(screen.getByText('Bánh Canh Cá Lóc')).toBeInTheDocument();

    // Transfer A01 -> B02
    fireEvent.change(screen.getByLabelText('Chọn bàn đích'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Chuyển bàn' }));

    await waitFor(() => {
      expect(ApiService.transferTable).toHaveBeenCalledWith(1, 2);
      expect(onRefreshOrders).toHaveBeenCalled();
    });

    // Now B02 is selected and occupied — checkout with MoMo
    await waitFor(() => expect(screen.getByText('Bàn B02')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /MoMo/ }));
    fireEvent.click(screen.getByRole('button', { name: /Thanh toán & Trả bàn/ }));

    await waitFor(() => {
      expect(ApiService.checkoutTable).toHaveBeenCalledWith(2, 'momo');
      expect(onRefreshOrders).toHaveBeenCalledTimes(2);
    });
  });

  it('opens an available table and submits dishes via createOrAppendTableOrder', async () => {
    const newOrder: Order = {
      id: '202',
      customerName: 'Anh Nam',
      phone: '',
      address: 'Tại bàn B02',
      tableId: 2,
      tableNumber: 'B02',
      orderType: 'dine-in',
      subtotal: 130000,
      discountAmount: 0,
      shippingFee: 0,
      totalAmount: 130000,
      paymentMethod: 'cod',
      paymentStatus: 'pending',
      status: 'preparing',
      items: [
        { productId: 1, productName: 'Bánh Canh Cá Lóc', quantity: 2, price: 65000, noodleType: 'Bột lọc', notes: 'Để nước riêng', subtotal: 130000 },
      ],
      createdAt: '2026-04-01T11:00:00Z',
    };
    vi.mocked(ApiService.createOrAppendTableOrder).mockResolvedValue(newOrder);

    render(
      <DineInTablesPanel
        orders={sampleOrders}
        products={sampleProducts}
        isBackendConnected={true}
        onRefreshOrders={onRefreshOrders}
        onShowToast={onShowToast}
      />
    );

    await waitFor(() => expect(screen.getByText('B02')).toBeInTheDocument());

    fireEvent.click(screen.getByText('B02'));
    fireEvent.change(screen.getByPlaceholderText(/Tên khách/), { target: { value: 'Anh Nam' } });
    fireEvent.change(screen.getByLabelText('Số lượng món'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('Loại sợi'), { target: { value: 'Bột lọc' } });
    fireEvent.change(screen.getByPlaceholderText(/Để nước riêng/), { target: { value: 'Để nước riêng' } });
    fireEvent.click(screen.getByRole('button', { name: /\+ Thêm vào danh sách gọi/ }));

    fireEvent.click(screen.getByRole('button', { name: /Mở bàn & Gọi món/ }));

    await waitFor(() => {
      expect(ApiService.createOrAppendTableOrder).toHaveBeenCalledWith(
        2,
        expect.objectContaining({
          customerName: 'Anh Nam',
          items: [
            expect.objectContaining({
              productId: 1,
              productName: 'Bánh Canh Cá Lóc',
              quantity: 2,
              price: 65000,
              noodleType: 'Bột lọc',
              notes: 'Để nước riêng',
              subtotal: 130000,
            }),
          ],
        })
      );
      expect(onRefreshOrders).toHaveBeenCalled();
    });
  });

  it('adds a new dining table via createTable', async () => {
    const createdTable: DiningTable = {
      id: 10,
      tableNumber: 'VIP01',
      capacity: 10,
      position: 'Phòng VIP',
      status: 'available',
      currentOrderId: null,
      isActive: true,
    };
    vi.mocked(ApiService.createTable).mockResolvedValue(createdTable);

    render(
      <DineInTablesPanel
        orders={sampleOrders}
        products={sampleProducts}
        isBackendConnected={true}
        onRefreshOrders={onRefreshOrders}
        onShowToast={onShowToast}
      />
    );

    await waitFor(() => expect(ApiService.getTables).toHaveBeenCalled());

    fireEvent.click(screen.getByRole('button', { name: /Thêm bàn mới/ }));
    fireEvent.change(screen.getByPlaceholderText('VD: C01'), { target: { value: 'VIP01' } });
    fireEvent.change(screen.getByPlaceholderText('VD: Khu A - Trong nhà'), { target: { value: 'Phòng VIP' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu bàn mới' }));

    await waitFor(() => {
      expect(ApiService.createTable).toHaveBeenCalledWith({
        tableNumber: 'VIP01',
        capacity: 4,
        position: 'Phòng VIP',
      });
      expect(screen.getByText('VIP01')).toBeInTheDocument();
      expect(screen.getByText('Phòng VIP')).toBeInTheDocument();
    });
  });

  it('tracks kitchen-to-table served status and unpaid status on occupied table', async () => {
    const servedOrder: Order = {
      ...sampleOrders[0],
      deliveryProgress: 80,
      deliveryStage: 'Đã mang món ra bàn A01 — chờ tính tiền',
    };
    vi.mocked(ApiService.markTableOrderServed).mockResolvedValue({
      message: 'Đã mang món ra bàn A01',
      served: true,
      order: servedOrder,
      table: sampleTables[0],
    });

    render(
      <DineInTablesPanel
        orders={sampleOrders}
        products={sampleProducts}
        isBackendConnected={true}
        onRefreshOrders={onRefreshOrders}
        onShowToast={onShowToast}
      />
    );

    await waitFor(() => expect(screen.getByText('A01')).toBeInTheDocument());

    // Floor tile displays cooking & unpaid badges before serving
    expect(screen.getByText('Bếp đang nấu')).toBeInTheDocument();
    expect(screen.getByText('Chưa tính tiền')).toBeInTheDocument();

    // Open A01 bill drawer and confirm dishes served to table
    fireEvent.click(screen.getByText('A01'));
    const serveBtn = screen.getByRole('button', { name: 'Xác nhận đã ra bàn' });
    fireEvent.click(serveBtn);

    await waitFor(() => {
      expect(ApiService.markTableOrderServed).toHaveBeenCalledWith(1, true);
      expect(onRefreshOrders).toHaveBeenCalled();
    });
  });
});
