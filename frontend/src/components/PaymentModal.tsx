import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'motion/react';
import { AlertCircle, CheckCircle2, ExternalLink, X } from 'lucide-react';
import { ApiService } from '../services/api';
import { CarvedCorner, HeritageCoinSealIcon } from './CraftIcons';
import { SPRING_MODAL } from './MotionPrimitives';

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPaymentSuccess: () => void;
  orderDetails: {
    orderId: number;
    customerName: string;
    phone: string;
    address: string;
    paymentMethod: 'momo' | 'cod';
    totalAmount: number;
  } | null;
}

export function PaymentModal({
  isOpen,
  onClose,
  onPaymentSuccess,
  orderDetails
}: PaymentModalProps) {
  const [qrUrl, setQrUrl] = useState('');
  const [payUrl, setPayUrl] = useState('');
  const [isLoadingQr, setIsLoadingQr] = useState(false);
  const [isProcessing] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<'pending' | 'completed' | 'failed'>('pending');
  const [errorMsg, setErrorMsg] = useState('');

  const pollStatus = useCallback(async (orderId: number) => {
    const interval = setInterval(async () => {
      try {
        const res = await ApiService.getMoMoPaymentStatus(orderId);
        if (res.status === 'completed') {
          clearInterval(interval);
          setPaymentStatus('completed');
          setTimeout(() => onPaymentSuccess(), 1000);
        } else if (res.status === 'failed') {
          clearInterval(interval);
          setPaymentStatus('failed');
        }
      } catch {
        // Ignore transient poll errors
      }
    }, 2000);
    return () => clearInterval(interval);
  }, [onPaymentSuccess]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !orderDetails || orderDetails.paymentMethod === 'cod') return;
    setQrUrl('');
    setPayUrl('');
    setPaymentStatus('pending');
    setErrorMsg('');
    setIsLoadingQr(true);

    ApiService.createMoMoPayment(orderDetails.orderId, orderDetails.totalAmount)
      .then(data => {
        setQrUrl(data.qrCodeUrl || '');
        setPayUrl(data.payUrl || '');
      })
      .catch(err => setErrorMsg(err.message))
      .finally(() => setIsLoadingQr(false));

    const cleanup = pollStatus(orderDetails.orderId);
    return () => { cleanup.then(fn => fn()); };
  }, [isOpen, orderDetails, pollStatus]);

  if (!isOpen || !orderDetails) return null;

  if (orderDetails.paymentMethod === 'cod') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-[#140A05]/65 backdrop-blur-xs" onClick={onClose} />
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Xác nhận đơn hàng COD"
          initial={{ opacity: 0, scale: 0.95, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={SPRING_MODAL}
          className="relative bg-[#FDF8EF] dark:bg-[#1E120C] rounded-xl border-2 border-[#C88A2E]/55 shadow-2xl max-w-sm w-full overflow-hidden z-10"
        >
          <div className="surface-wood-dark px-5 py-4 border-b border-[#C88A2E]/45 flex items-center justify-between text-[#FAF3E6]">
            <div className="flex items-center gap-2.5">
              <HeritageCoinSealIcon className="w-7 h-7 text-[#E3B463]" />
              <h3 className="font-serif font-bold text-base">Đơn hàng COD</h3>
            </div>
            <button type="button" aria-label="Đóng" onClick={onClose} className="p-1 text-[#DFCBB2] hover:text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-6 text-center space-y-4">
            <div className="p-3.5 bg-[#F4EBDC] dark:bg-[#150C08] rounded-lg border border-[#DECBA9] dark:border-[#3A2419]">
              <p className="text-xs text-[#5C4332] dark:text-[#C8B49D]">
                Thanh toán khi nhận hàng — <strong className="text-[#9A5B13] dark:text-[#E3B463] font-sans tabular-nums font-extrabold text-base">{orderDetails.totalAmount.toLocaleString('vi-VN')}đ</strong>
              </p>
              <p className="text-[11px] text-[#6B5440] dark:text-[#BFA88F] mt-1">
                {orderDetails.customerName} • {orderDetails.phone}
              </p>
            </div>
            <button
              type="button"
              onClick={onPaymentSuccess}
              className="w-full bg-[#A82A1D] hover:bg-[#8E2015] text-[#FAF3E6] font-bold py-3 rounded-lg text-sm border border-[#E3B463]/45 transition-colors cursor-pointer"
            >
              Xác nhận đặt hàng
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[#140A05]/65 backdrop-blur-xs" onClick={onClose} />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Thanh toán MoMo"
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING_MODAL}
        className="relative bg-[#FDF8EF] dark:bg-[#1E120C] rounded-xl border-2 border-[#C88A2E]/55 shadow-2xl max-w-sm w-full overflow-hidden z-10"
      >
        <div className="surface-wood-dark relative px-5 py-4 border-b border-[#C88A2E]/45 flex items-center justify-between text-[#FAF3E6]">
          <CarvedCorner className="w-3.5 h-3.5 text-[#D4A55A]/60 absolute top-1.5 left-1.5 pointer-events-none" />
          <div className="flex items-center gap-2.5">
            <img
              src="https://upload.wikimedia.org/wikipedia/vi/f/fe/MoMo_Logo.png"
              alt="MoMo"
              className="h-7 rounded bg-white p-0.5"
              onError={e => { (e.target as HTMLElement).style.display = 'none'; }}
            />
            <div>
              <span className="font-serif font-bold text-base text-[#FAF3E6] block leading-none">MoMo</span>
              <span className="text-[10px] font-mono text-[#E3B463]">Đơn #{orderDetails.orderId}</span>
            </div>
          </div>
          <button type="button" aria-label="Đóng thanh toán" onClick={onClose} className="p-1 text-[#DFCBB2] hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 text-center space-y-4">
          <div className="bg-[#F4EBDC] dark:bg-[#150C08] py-3 px-4 rounded-lg border border-[#DECBA9] dark:border-[#3A2419]">
            <p className="text-[11px] uppercase tracking-wider font-mono text-[#6B5440] dark:text-[#BFA88F]">Số tiền cần thanh toán</p>
            <p className="text-2xl font-sans tabular-nums font-black text-[#A82A1D] dark:text-[#E3B463] mt-0.5">
              {orderDetails.totalAmount.toLocaleString('vi-VN')}đ
            </p>
          </div>

          {errorMsg && (
            <div role="alert" className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 p-2.5 rounded-lg flex items-center justify-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {paymentStatus === 'completed' ? (
            <div className="py-5 space-y-2">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
              <p className="font-serif font-bold text-base text-emerald-700 dark:text-emerald-400">Thanh toán thành công!</p>
            </div>
          ) : paymentStatus === 'failed' ? (
            <div className="py-5 space-y-2">
              <AlertCircle className="w-12 h-12 text-[#A82A1D] mx-auto" />
              <p className="font-serif font-bold text-base text-[#A82A1D]">Thanh toán thất bại</p>
              <button type="button" onClick={onClose} className="mt-2 text-xs font-bold text-[#9A5B13] underline cursor-pointer">
                Thử lại
              </button>
            </div>
          ) : (
            <>
              {isLoadingQr && !qrUrl && (
                <div className="w-48 h-48 mx-auto rounded-lg bg-[#EFE3CE] dark:bg-[#2A1810] animate-pulse border border-[#D4BC96]" />
              )}

              {qrUrl && (
                <div className="flex justify-center">
                  <div className="p-2 bg-white rounded-lg border-2 border-[#C88A2E]/60 shadow-xs">
                    <img src={qrUrl} alt="QR thanh toán" className="w-44 h-44 object-contain" />
                  </div>
                </div>
              )}

              {payUrl && (
                <a
                  href={payUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 w-full bg-[#A82A1D] hover:bg-[#8E2015] text-[#FAF3E6] font-bold py-3 rounded-lg text-xs border border-[#E3B463]/45 transition-colors"
                >
                  <span>Mở MoMo App để thanh toán</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}

              <button
                type="button"
                onClick={onPaymentSuccess}
                className="w-full bg-[#2A1810] hover:bg-[#3E2216] text-[#FAF3E6] font-bold py-2.5 rounded-lg text-xs border border-[#D4A55A]/40 transition-colors cursor-pointer"
                disabled={isProcessing}
              >
                {isProcessing ? 'Đang xử lý...' : 'Đã thanh toán xong (mô phỏng)'}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onClose}
            className="text-xs font-semibold text-[#6B5440] hover:text-[#A82A1D] underline cursor-pointer"
          >
            {paymentStatus === 'completed' ? 'Đóng' : 'Huỷ giao dịch'}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
