import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { ProductCard } from '../components/ProductCard';
import { Product, ProductOption, ProductReview } from '../types';



const mockProduct: Product = {
  id: '1',
  name: 'Bánh Canh Cá Lóc Đặc Biệt',
  description: 'Tô bánh canh đầy đặn với cá lóc tươi',
  price: 65000,
  categoryName: 'Bánh Canh Cá Lóc',
  isBestSeller: true,
  isAvailable: true,
  imageUrl: '',
  preparationTime: 15,
};

const mockUnavailableProduct: Product = {
  ...mockProduct,
  isAvailable: false,
  isBestSeller: false,
};

const mockReviews: ProductReview[] = [
  { id: 'r1', orderId: 'o1', productName: 'Bánh Canh Cá Lóc Đặc Biệt', customerName: 'Nguyễn Văn A', rating: 5, comment: 'Tuyệt vời!', createdAt: '2024-01-01' },
  { id: 'r2', orderId: 'o2', productName: 'Bánh Canh Cá Lóc Đặc Biệt', customerName: 'Trần Thị B', rating: 4, comment: 'Ngon', createdAt: '2024-01-02' },
];

const mockOptions: ProductOption[] = [
  { id: 1, productId: 1, name: 'Sợi bánh thường', optionGroup: 'noodle', price: 0, isRequired: true, isActive: true, displayOrder: 1 },
  { id: 2, productId: 1, name: 'Sợi bánh gạo lứt', optionGroup: 'noodle', price: 5000, isRequired: true, isActive: true, displayOrder: 2 },
  { id: 3, productId: 1, name: 'Thêm chả cá', optionGroup: 'topping', price: 10000, isRequired: false, isActive: true, displayOrder: 3 },
];

const defaultProps = {
  product: mockProduct,
  onAddToCart: vi.fn(),
  reviews: [],
  productOptions: [],
};

describe('ProductCard', () => {
  it('renders product name and price', () => {
    render(<ProductCard {...defaultProps} />);
    expect(screen.getByText('Bánh Canh Cá Lóc Đặc Biệt')).toBeInTheDocument();
    expect(screen.getByText('65.000 đ')).toBeInTheDocument();
  });

  it('shows best seller badge', () => {
    render(<ProductCard {...defaultProps} />);
    expect(screen.getByText('Bán Chạy')).toBeInTheDocument();
  });

  it('shows out of stock badge for unavailable products', () => {
    render(<ProductCard {...defaultProps} product={mockUnavailableProduct} />);
    expect(screen.getByText('Hết hàng')).toBeInTheDocument();
  });

  it('shows review count and rating', () => {
    render(<ProductCard {...defaultProps} reviews={mockReviews} />);
    expect(screen.getByText('4.5')).toBeInTheDocument();
    expect(screen.getByText('(2 đánh giá)')).toBeInTheDocument();
  });

  it('shows options panel when clicking add for main product', () => {
    render(<ProductCard {...defaultProps} productOptions={mockOptions} />);
    fireEvent.click(screen.getByText('Thêm'));
    expect(screen.getByText('Sợi bánh thường')).toBeInTheDocument();
    expect(screen.getAllByText(/Xác Nhận Thêm/).length).toBeGreaterThan(0);
  });

  it('calls onAddToCart when confirming with required options', () => {
    const onAddToCart = vi.fn();
    render(<ProductCard {...defaultProps} onAddToCart={onAddToCart} productOptions={mockOptions} />);
    fireEvent.click(screen.getByText('Thêm'));
    fireEvent.click(screen.getByText('Sợi bánh thường'));
    fireEvent.click(screen.getAllByText(/Xác Nhận Thêm/)[0]);
    expect(onAddToCart).toHaveBeenCalled();
  });

  it('extracts selected noodleType and toggles quick Bánh Canh note chips cleanly', () => {
    const onAddToCart = vi.fn();
    render(<ProductCard {...defaultProps} onAddToCart={onAddToCart} productOptions={mockOptions} />);
    fireEvent.click(screen.getByText('Thêm'));
    fireEvent.click(screen.getByText('Sợi bánh gạo lứt'));
    fireEvent.click(screen.getByText(/\+ Để nước dùng riêng/));
    fireEvent.click(screen.getByText(/\+ Không hành/));
    // Toggle off Không hành
    fireEvent.click(screen.getByText(/✓ Không hành/));
    fireEvent.click(screen.getByText(/\+ Ít cay/));

    fireEvent.click(screen.getAllByText(/Xác Nhận Thêm/)[0]);

    expect(onAddToCart).toHaveBeenCalledWith(
      mockProduct,
      'Sợi bánh gạo lứt',
      'Để nước dùng riêng, Ít cay',
      [],
      expect.arrayContaining([
        expect.objectContaining({ optionId: 2, name: 'Sợi bánh gạo lứt', optionGroup: 'noodle' }),
      ])
    );
  });

  it('opens an accessible dialog and shows inline validation error when required option is missing', () => {
    const onAddToCart = vi.fn();
    render(<ProductCard {...defaultProps} onAddToCart={onAddToCart} productOptions={mockOptions} />);
    fireEvent.click(screen.getByText('Thêm'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByText(/Xác Nhận Thêm/));
    expect(screen.getByRole('alert')).toHaveTextContent(/Vui lòng chọn: Loại Sợi/);
    expect(onAddToCart).not.toHaveBeenCalled();
  });

  it('never allows standalone Đồ Ăn Kèm product to be added directly to cart', () => {
    const onAddToCart = vi.fn();
    const sideProduct: Product = {
      id: '99',
      name: 'Bánh Quẩy Giòn (2 Cái)',
      description: 'Quẩy chiên giòn',
      price: 6000,
      categoryName: 'Đồ Ăn Kèm',
      isBestSeller: false,
      isAvailable: true,
      imageUrl: '',
      preparationTime: 3,
    };
    render(<ProductCard {...defaultProps} product={sideProduct} onAddToCart={onAddToCart} />);
    expect(screen.getByText('Chỉ gọi kèm món chính')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Thêm/i })).not.toBeInTheDocument();
    expect(onAddToCart).not.toHaveBeenCalled();
  });

  it('allows attaching side add-ons inside main dish customization modal and includes their price', () => {
    const onAddToCart = vi.fn();
    const sideAddons: Product[] = [
      {
        id: '99',
        name: 'Bánh Quẩy Giòn (2 Cái)',
        description: 'Quẩy chiên giòn',
        price: 6000,
        categoryName: 'Đồ Ăn Kèm',
        isBestSeller: false,
        isAvailable: true,
        imageUrl: '',
        preparationTime: 3,
      },
    ];
    render(
      <ProductCard
        {...defaultProps}
        onAddToCart={onAddToCart}
        productOptions={mockOptions}
        sideAddonProducts={sideAddons}
      />
    );
    fireEvent.click(screen.getByText('Thêm'));
    fireEvent.click(screen.getByText('Sợi bánh thường'));
    fireEvent.click(screen.getByText('Bánh Quẩy Giòn (2 Cái)'));
    expect(screen.getByText(/Xác Nhận Thêm \(71\.000 đ\)/)).toBeInTheDocument();
    fireEvent.click(screen.getByText(/Xác Nhận Thêm/));
    expect(onAddToCart).toHaveBeenCalledWith(
      mockProduct,
      'Sợi bánh thường',
      '',
      [sideAddons[0]],
      expect.any(Array)
    );
  });
});
