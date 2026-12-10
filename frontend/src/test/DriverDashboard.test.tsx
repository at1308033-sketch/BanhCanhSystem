import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DriverDashboard } from '../components/DriverDashboard';
import { Order, Driver, DeliveryTrip } from '../types';
import { ApiService } from '../services/api';

vi.mock('../services/api', () => ({
  ApiService: {
    getDriverTrips: vi.fn().mockResolvedValue([]),
    getDriverStats: vi.fn().mockResolvedValue(null),
    updateDriverLocation: vi.fn().mockResolvedValue({}),
    updateDeliveryTripLocation: vi.fn().mockResolvedValue({}),
    updateDriverStatus: vi.fn().mockResolvedValue({}),
    updateDeliveryTripStatus: vi.fn().mockResolvedValue({}),
  },
}));

const mockOrders: Order[] = [
  { id: '101', customerName: 'Nguyễn Văn A', phone: '0909123456', address: '123 Đường ABC', orderType: 'delivery', subtotal: 65000, discountAmount: 0, shippingFee: 10000, totalAmount: 75000, paymentMethod: 'cod', paymentStatus: 'pending', status: 'pending', items: [], createdAt: '2024-01-01T10:00:00Z' },
];

const mockDrivers: Driver[] = [
  { id: '1', userId: 1, name: 'Lê Văn C', phone: '0909777888', vehicle: 'Xe máy', status: 'available', isActive: true },
];

const currentUser = {
  id: '1',
  username: 'driver1',
  email: 'driver@test.com',
  role: 'driver',
  fullName: 'Lê Văn C',
  phone: '0909777888',
};

const defaultProps = {
  orders: mockOrders,
  drivers: mockDrivers,
  currentUser,
  onUpdateOrderStatus: vi.fn(),
  onUpdateDriverStatus: vi.fn(),
  onLogout: vi.fn(),
  isBackendConnected: false,
};

describe('DriverDashboard', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('shows loading state initially', () => {
    render(<DriverDashboard {...defaultProps} />);
    expect(screen.getByText('Đang tải dữ liệu...')).toBeInTheDocument();
  });

  it('shows driver greeting after loading', async () => {
    render(<DriverDashboard {...defaultProps} />);
    expect(await screen.findByText('Xin chào, Lê Văn C!')).toBeInTheDocument();
  });

  it('shows driver vehicle info', async () => {
    render(<DriverDashboard {...defaultProps} />);
    expect(await screen.findByText('Xe máy')).toBeInTheDocument();
  });

  it('shows new orders tab with empty state', async () => {
    render(<DriverDashboard {...defaultProps} />);
    expect(await screen.findByText('Không có đơn hàng mới')).toBeInTheDocument();
  });

  it('switches to delivering tab', async () => {
    render(<DriverDashboard {...defaultProps} />);
    expect(await screen.findByText('Xin chào, Lê Văn C!')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Đang Giao'));
    expect(screen.getByText('Không có đơn đang giao')).toBeInTheDocument();
  });

  it('switches to history tab', async () => {
    render(<DriverDashboard {...defaultProps} />);
    expect(await screen.findByText('Xin chào, Lê Văn C!')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Lịch Sử'));
    expect(screen.getByText('Chưa có lịch sử giao hàng')).toBeInTheDocument();
  });

  it('switches to profile tab', async () => {
    render(<DriverDashboard {...defaultProps} />);
    expect(await screen.findByText('Xin chào, Lê Văn C!')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Cá Nhân'));
    const nameElements = screen.getAllByText('Lê Văn C');
    expect(nameElements.length).toBeGreaterThan(0);
  });

  it('calls onLogout when logout clicked', async () => {
    const onLogout = vi.fn();
    render(<DriverDashboard {...defaultProps} onLogout={onLogout} />);
    expect(await screen.findByText('Xin chào, Lê Văn C!')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Cá Nhân'));
    const logoutButtons = screen.getAllByText('Đăng xuất');
    fireEvent.click(logoutButtons[0]);
    expect(onLogout).toHaveBeenCalledOnce();
  });

  it('shows COD cash collection badge and allows driver to decline an assigned trip with confirmation', async () => {
    const assignedTrip: DeliveryTrip = {
      id: 10,
      orderId: 101,
      driverId: 1,
      status: 'assigned',
      createdAt: '2024-01-01T10:00:00Z',
      updatedAt: '2024-01-01T10:00:00Z',
    };
    const codOrder: Order = {
      ...mockOrders[0],
      notes: 'Gọi trước khi giao',
      items: [{ productName: 'Bánh Canh Cá Lóc', quantity: 1, price: 65000, subtotal: 65000, noodleType: 'Sợi bột lọc', notes: 'Không hành' }],
    };

    vi.mocked(ApiService.getDriverTrips).mockResolvedValueOnce([assignedTrip]);
    vi.mocked(ApiService.updateDeliveryTripStatus).mockResolvedValueOnce({ ...assignedTrip, status: 'cancelled' });

    const onRefreshOrders = vi.fn();
    const onUpdateOrderStatus = vi.fn();
    render(
      <DriverDashboard
        {...defaultProps}
        orders={[codOrder]}
        isBackendConnected={true}
        onRefreshOrders={onRefreshOrders}
        onUpdateOrderStatus={onUpdateOrderStatus}
      />
    );

    expect(await screen.findByText(/Thu hộ COD: 75\.000đ/)).toBeInTheDocument();
    expect(screen.getByText(/Sợi bột lọc/)).toBeInTheDocument();
    expect(screen.getByText(/Gọi trước khi giao/)).toBeInTheDocument();

    fireEvent.click(screen.getByText('Từ chối / Hủy chuyến'));
    fireEvent.click(screen.getByText('Xác nhận hủy chuyến'));

    await waitFor(() => {
      expect(ApiService.updateDeliveryTripStatus).toHaveBeenCalledWith(10, 'cancelled');
    });
    expect(onRefreshOrders).toHaveBeenCalledTimes(1);
    expect(onUpdateOrderStatus).not.toHaveBeenCalled();
  });

  it('shows online paid badge for prepaid MoMo orders', async () => {
    const assignedTrip: DeliveryTrip = {
      id: 11,
      orderId: 102,
      driverId: 1,
      status: 'assigned',
      createdAt: '2024-01-01T10:00:00Z',
      updatedAt: '2024-01-01T10:00:00Z',
    };
    const paidOrder: Order = {
      ...mockOrders[0],
      id: '102',
      paymentMethod: 'momo',
      paymentStatus: 'paid',
    };

    vi.mocked(ApiService.getDriverTrips).mockResolvedValueOnce([assignedTrip]);

    render(<DriverDashboard {...defaultProps} orders={[paidOrder]} />);
    expect(await screen.findByText('Đã thanh toán online')).toBeInTheDocument();
  });
});
