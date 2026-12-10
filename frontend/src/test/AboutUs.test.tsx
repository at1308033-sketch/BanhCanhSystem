import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { AboutUs } from '../components/AboutUs';

describe('AboutUs', () => {
  it('renders the section with id', () => {
    const { container } = render(<AboutUs />);
    expect(container.querySelector('#about-section')).toBeInTheDocument();
  });

  it('renders main heading', () => {
    render(<AboutUs />);
    expect(screen.getByText(/Hành Trình Gửi Gắm/)).toBeInTheDocument();
  });

  it('renders all 4 highlights', () => {
    render(<AboutUs />);
    expect(screen.getByText('Hương Vị Củ Nén Đặc Trưng')).toBeInTheDocument();
    expect(screen.getByText('Cá Lóc Đồng Sạch Sẽ')).toBeInTheDocument();
    expect(screen.getByText('Lựa Chọn Sợi Bánh Độc Bản')).toBeInTheDocument();
    expect(screen.getByText('Tự hào Thương hiệu Việt')).toBeInTheDocument();
  });

  it('renders story section', () => {
    render(<AboutUs />);
    expect(screen.getByText(/Bảo tồn cốt cách/)).toBeInTheDocument();
  });

  it('renders real dining spaces and eatery contact instead of fake AI stat numbers', () => {
    render(<AboutUs />);
    expect(screen.getByText('Không Gian Quán Gỗ Thủ Đức')).toBeInTheDocument();
    expect(screen.getByText('Bàn A01 – A04')).toBeInTheDocument();
    expect(screen.getByText('Bàn B01 – B04')).toBeInTheDocument();
    expect(screen.getByText(/Phòng VIP01/)).toBeInTheDocument();
    expect(screen.queryByText('5.000+')).not.toBeInTheDocument();
    expect(screen.queryByText('15+')).not.toBeInTheDocument();
  });

  it('renders the quote', () => {
    render(<AboutUs />);
    expect(screen.getByText(/húp muỗng súp nóng/)).toBeInTheDocument();
  });
});
