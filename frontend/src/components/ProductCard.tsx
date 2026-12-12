import React, { useState, useMemo, useEffect } from 'react';
import { motion } from 'motion/react';
import { Product, ProductReview, ProductOption } from '../types';
import { Plus, Star, MessageSquare, Check, Clock, X, AlertCircle } from 'lucide-react';
import { ImageService } from '../services/api';
import { SPRING_MODAL } from './MotionPrimitives';
import { isSideAddonProduct } from '../utils/catalog';

interface ProductCardProps {
  key?: string;
  product: Product;
  onAddToCart: (
    product: Product,
    noodleType?: string,
    notes?: string,
    toppings?: Product[],
    selectedOptions?: { optionId: number; name: string; optionGroup: string; price: number }[]
  ) => void;
  reviews?: ProductReview[];
  productOptions?: ProductOption[];
  sideAddonProducts?: Product[];
}

const QUICK_NOTE_CHIPS = ['Để nước dùng riêng', 'Không hành', 'Ít cay', 'Thêm ớt xanh'];

const OPTION_GROUP_LABELS: Record<string, string> = {
  noodle: 'Loại Sợi',
  topping: 'Topping Thêm',
  size: 'Chọn Size',
  sugar: 'Đường',
  ice: 'Đá',
  coffee_type: 'Loại Cà Phê',
};

export function ProductCard({
  product,
  onAddToCart,
  reviews = [],
  productOptions = [],
  sideAddonProducts = [],
}: ProductCardProps) {
  const [showOptions, setShowOptions] = useState(false);
  const [showReviewsPanel, setShowReviewsPanel] = useState(false);
  const [notes, setNotes] = useState('');
  const [validationError, setValidationError] = useState('');
  const [selectedSideIds, setSelectedSideIds] = useState<string[]>([]);

  const productReviews = reviews.filter(r => r.productName === product.name);
  const avgRating = productReviews.length > 0
    ? (productReviews.reduce((sum, r) => sum + r.rating, 0) / productReviews.length).toFixed(1)
    : null;

  const formatPrice = (price: number) => price.toLocaleString('vi-VN') + ' đ';

  const thisOptions = useMemo(
    () =>
      productOptions
        .filter(o => o.productId === Number(product.id) && o.isActive)
        .sort((a, b) => a.displayOrder - b.displayOrder),
    [productOptions, product.id]
  );

  const groupedOptions = useMemo(() => {
    const groups: Record<string, ProductOption[]> = {};
    thisOptions.forEach(o => {
      if (!groups[o.optionGroup]) groups[o.optionGroup] = [];
      groups[o.optionGroup].push(o);
    });
    const preferredOrder = ['noodle', 'size', 'topping', 'sugar', 'ice', 'coffee_type'];
    return Object.entries(groups).sort(([a], [b]) => {
      const ia = preferredOrder.indexOf(a);
      const ib = preferredOrder.indexOf(b);
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    });
  }, [thisOptions]);

  const [selectedOptions, setSelectedOptions] = useState<Record<string, number[]>>({});
  const NONE_OPTION_ID = -1;

  // Close open dialogs on Escape
  useEffect(() => {
    if (!showOptions && !showReviewsPanel) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowOptions(false);
        setShowReviewsPanel(false);
        setValidationError('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showOptions, showReviewsPanel]);

  const toggleOption = (groupId: string, optionId: number) => {
    setValidationError('');
    setSelectedOptions(prev => {
      const current = (prev[groupId] || []).filter(id => id !== NONE_OPTION_ID);
      if (current.includes(optionId)) {
        return { ...prev, [groupId]: current.filter(id => id !== optionId) };
      }
      return { ...prev, [groupId]: [...current, optionId] };
    });
  };

  const toggleSingleOption = (groupId: string, optionId: number) => {
    setValidationError('');
    setSelectedOptions(prev => ({ ...prev, [groupId]: [optionId] }));
  };

  const selectNoneOption = (groupId: string) => {
    setValidationError('');
    setSelectedOptions(prev => ({ ...prev, [groupId]: [NONE_OPTION_ID] }));
  };

  const isSideAddon = isSideAddonProduct(product);
  const isMain = product.categoryName === 'Bánh Canh Cá Lóc' || product.categoryId === 1;
  const canAttachSideAddons = isMain || product.categoryName === 'Combo';
  const availableSideAddons = useMemo(
    () => (canAttachSideAddons ? sideAddonProducts.filter(s => s.isAvailable && s.id !== product.id) : []),
    [canAttachSideAddons, sideAddonProducts, product.id]
  );

  const toggleSideAddon = (sideId: string) => {
    setSelectedSideIds(prev => (prev.includes(sideId) ? prev.filter(id => id !== sideId) : [...prev, sideId]));
  };

  const getSelectedPrice = () => {
    let extra = 0;
    Object.values(selectedOptions).forEach(ids => {
      ids.forEach(id => {
        const opt = thisOptions.find(o => o.id === id);
        if (opt) extra += opt.price;
      });
    });
    selectedSideIds.forEach(sideId => {
      const side = availableSideAddons.find(s => s.id === sideId);
      if (side) extra += side.price;
    });
    return extra;
  };

  const getSelectedDetails = () => {
    const details: { optionId: number; name: string; optionGroup: string; price: number }[] = [];
    Object.values(selectedOptions).forEach(ids => {
      ids.forEach(id => {
        const opt = thisOptions.find(o => o.id === id);
        if (opt) details.push({ optionId: opt.id, name: opt.name, optionGroup: opt.optionGroup, price: opt.price });
      });
    });
    return details;
  };

  const isOutOfStock = !product.isAvailable;
  const hasOptions = thisOptions.length > 0 || availableSideAddons.length > 0;

  const [signedImageUrl, setSignedImageUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!product.imageUrl) return;
    if (
      !product.imageUrl.includes('storageapi.dev') &&
      !product.imageUrl.includes('storage.supabase.co') &&
      !product.imageUrl.match(/^(product|avatar|review|category|payment)_Image\//)
    ) {
      setSignedImageUrl(product.imageUrl);
      return;
    }
    ImageService.getPresignedUrl(product.imageUrl)
      .then(url => setSignedImageUrl(url || product.imageUrl))
      .catch(() => setSignedImageUrl(product.imageUrl));
  }, [product.imageUrl]);

  const handleQuickAdd = () => {
    if (!product.isAvailable || isSideAddon) return;
    if (isMain || hasOptions) {
      setValidationError('');
      setShowOptions(true);
    } else {
      onAddToCart(product, '', '');
    }
  };

  const isChipActive = (chip: string) =>
    notes.split(',').map(s => s.trim().toLowerCase()).includes(chip.toLowerCase());

  const toggleNoteChip = (chip: string) => {
    const parts = notes.split(',').map(s => s.trim()).filter(Boolean);
    const existsIdx = parts.findIndex(p => p.toLowerCase() === chip.toLowerCase());
    if (existsIdx >= 0) {
      parts.splice(existsIdx, 1);
    } else {
      parts.push(chip);
    }
    setNotes(parts.join(', '));
  };

  const handleConfirmAdd = () => {
    if (!product.isAvailable || isSideAddon) return;

    const missingRequired: string[] = [];
    groupedOptions.forEach(([group, opts]) => {
      if (opts.some(o => o.isRequired)) {
        const groupSelected = selectedOptions[group] || [];
        if (groupSelected.length === 0) {
          missingRequired.push(
            OPTION_GROUP_LABELS[group] || group.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
          );
        }
      }
    });
    if (missingRequired.length > 0) {
      setValidationError(`Vui lòng chọn: ${missingRequired.join(', ')}`);
      return;
    }

    const details = getSelectedDetails();
    const selectedNoodle = details.find(d => d.optionGroup === 'noodle')?.name || '';
    const chosenSides = availableSideAddons.filter(s => selectedSideIds.includes(s.id));
    onAddToCart(product, selectedNoodle, notes.trim(), chosenSides, details);
    setShowOptions(false);
    setSelectedOptions({});
    setSelectedSideIds([]);
    setNotes('');
    setValidationError('');
  };

  const getCategoryLabel = (p: Product): string => {
    if (p.categoryName === 'Bánh Canh Cá Lóc') return 'Món Chính';
    if (p.categoryName === 'Đồ Ăn Kèm') return 'Topping Thêm';
    if (p.categoryName === 'Đồ Uống') return 'Giải Nhiệt';
    if (p.categoryName === 'Tráng Miệng') return 'Tráng Miệng';
    if (p.categoryName === 'Combo') return 'Combo';
    return p.categoryName || 'Khác';
  };

  const displayImage = signedImageUrl || product.imageUrl || '';
  const hasImage = !!displayImage;

  return (
    <>
      <article
        className={`bg-[#FDF8EF] dark:bg-[#1E120C] rounded-xl border border-[#D9C6A5] dark:border-[#3A2419] hover:border-[#A82A1D]/60 hover:shadow-md transition-all duration-200 flex flex-col overflow-hidden relative group ${
          isOutOfStock ? 'opacity-65' : ''
        }`}
      >
        {/* Top badges */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 z-10">
          {product.isBestSeller && (
            <span className="bg-[#A82A1D] text-[#FAF3E6] text-[10px] font-bold uppercase px-2.5 py-1 rounded-[4px] tracking-wider border border-[#E3B463]/50 shadow-xs">
              Bán Chạy
            </span>
          )}
          <span className="bg-[#24130C]/85 text-[#F5E6CC] text-[10px] font-semibold px-2.5 py-1 rounded-[4px] border border-[#D4A55A]/40">
            {getCategoryLabel(product)}
          </span>
        </div>

        {/* Media */}
        <div className="aspect-[16/10] bg-[#F3EFE6] dark:bg-[#231917] flex items-center justify-center relative select-none border-b border-[#E5E1D8] dark:border-[#2D2321] overflow-hidden">
          {hasImage ? (
            <img
              src={displayImage}
              alt={product.name}
              loading="lazy"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              referrerPolicy="no-referrer"
              onError={e => {
                (e.target as HTMLImageElement).style.display = 'none';
                const p = (e.currentTarget as HTMLElement).parentElement;
                if (p) p.innerText = '🍲';
              }}
            />
          ) : (
            <span className="text-5xl text-[#D97706]/50" aria-hidden="true">🍲</span>
          )}

          {product.preparationTime > 0 && (
            <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 text-[11px] font-medium bg-[#1C1311]/75 text-white px-2 py-0.5 rounded-md backdrop-blur-xs">
              <Clock className="w-3 h-3 text-amber-300" aria-hidden="true" />
              ~{product.preparationTime} phút
            </span>
          )}
        </div>

        {/* Body */}
        <div className="p-4 flex-1 flex flex-col">
          <h3 className="font-bold text-[#2D241E] dark:text-[#FAF8F5] text-base leading-snug mb-1.5 group-hover:text-[#B45309] dark:group-hover:text-amber-400 transition-colors">
            {product.name}
          </h3>

          <div className="flex items-center gap-2 mb-2 min-h-[20px]">
            {avgRating ? (
              <div className="flex items-center text-amber-600 dark:text-amber-400 gap-1 text-xs font-bold">
                <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                <span>{avgRating}</span>
                <span className="text-[#6B5E54] dark:text-[#B2A496] text-[11px] font-normal">
                  ({productReviews.length} đánh giá)
                </span>
              </div>
            ) : (
              <span className="text-[#6B5E54] dark:text-[#B2A496] text-[11px]">Món mới lên kệ</span>
            )}

            {productReviews.length > 0 && (
              <button
                type="button"
                onClick={() => setShowReviewsPanel(true)}
                className="text-[11px] text-[#B45309] dark:text-amber-400 hover:underline flex items-center gap-1 ml-auto font-semibold cursor-pointer"
              >
                <MessageSquare className="w-3 h-3" aria-hidden="true" />
                Xem nhận xét
              </button>
            )}
          </div>

          <p className="text-xs text-[#6B5E54] dark:text-[#B2A496] leading-relaxed mb-4 flex-1 line-clamp-2">
            {product.description}
          </p>

          <div className="flex justify-between items-center mt-auto pt-3 border-t border-[#E6D6BC] dark:border-[#3A2419]">
            <span className="text-base sm:text-lg font-extrabold text-[#9A5B13] dark:text-[#E3B463]">
              {formatPrice(product.price)}
            </span>
            {isOutOfStock ? (
              <span className="bg-[#6B5E54] text-white text-xs font-bold px-3 py-2 rounded-lg">
                Hết hàng
              </span>
            ) : isSideAddon ? (
              <span className="bg-[#EFE3CE] dark:bg-[#2A1810] text-[#7A3F0E] dark:text-[#E3B463] text-[11px] font-bold px-2.5 py-1.5 rounded-lg border border-[#D4BC96] dark:border-[#4A2E1E]">
                Chỉ gọi kèm món chính
              </span>
            ) : (
              <button
                type="button"
                onClick={handleQuickAdd}
                className="bg-[#2A1810] dark:bg-[#3A2216] hover:bg-[#A82A1D] dark:hover:bg-[#A82A1D] text-[#FAF3E6] px-3.5 py-2 rounded-lg transition-colors flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer border border-[#C88A2E]/45"
                title="Thêm vào giỏ"
                id={`add-btn-${product.id}`}
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Thêm</span>
              </button>
            )}
          </div>
        </div>
      </article>

      {/* Customization Modal Dialog */}
      {showOptions && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#140A05]/65 backdrop-blur-xs"
          onClick={() => {
            setShowOptions(false);
            setSelectedOptions({});
            setValidationError('');
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`opt-title-${product.id}`}
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={SPRING_MODAL}
            onClick={e => e.stopPropagation()}
            className="bg-[#FDF8EF] dark:bg-[#1E120C] w-full max-w-lg max-h-[88vh] rounded-xl border-2 border-[#C88A2E]/55 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Modal Header gỗ gụ */}
            <div className="surface-wood-dark p-5 border-b border-[#C88A2E]/45 flex items-center gap-3.5 text-[#FAF3E6]">
              {hasImage && (
                <img
                  src={displayImage}
                  alt={product.name}
                  className="w-14 h-14 rounded-lg object-cover border border-[#D4A55A]/50 shrink-0"
                  referrerPolicy="no-referrer"
                />
              )}
              <div className="flex-1 min-w-0">
                <h3 id={`opt-title-${product.id}`} className="font-serif font-bold text-base text-[#FAF3E6] truncate">
                  Tùy chọn {product.name}
                </h3>
                <p className="text-xs font-mono font-bold text-[#E3B463] mt-0.5">
                  Giá gốc: {formatPrice(product.price)}
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng hộp tùy chọn"
                onClick={() => {
                  setShowOptions(false);
                  setSelectedOptions({});
                  setSelectedSideIds([]);
                  setValidationError('');
                }}
                className="p-2 rounded-lg text-[#DFCBB2] hover:text-[#FAF3E6] hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-5 flex-1">
              {validationError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-300 text-xs font-semibold flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{validationError}</span>
                </div>
              )}

              {groupedOptions.map(([group, opts]) => {
                const isGroupRequired = opts.some(o => o.isRequired);
                const groupSelected = selectedOptions[group] || [];
                return (
                  <div key={group}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-[#2D241E] dark:text-[#FAF8F5] uppercase tracking-wide">
                        {OPTION_GROUP_LABELS[group] || group.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
                      </span>
                      {isGroupRequired ? (
                        <span className="text-[11px] font-semibold text-red-600 dark:text-red-400">* Bắt buộc</span>
                      ) : (
                        <span className="text-[11px] text-[#6B5E54] dark:text-[#B2A496]">Chọn nhiều</span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {isGroupRequired && (
                        <button
                          type="button"
                          onClick={() => selectNoneOption(group)}
                          className={`flex items-center gap-2 p-2.5 rounded-xl border text-left transition-colors text-xs cursor-pointer ${
                            groupSelected.includes(NONE_OPTION_ID)
                              ? 'bg-amber-50 dark:bg-amber-950/30 text-[#B45309] dark:text-amber-300 border-[#D97706]'
                              : 'bg-[#FAF8F5] dark:bg-[#231917] text-[#3E2F26] dark:text-[#EAE3D2] border-[#E5E1D8] dark:border-[#2D2321] hover:border-[#D97706]/50'
                          }`}
                        >
                          <span className="font-semibold truncate flex-1">Không</span>
                          <span
                            className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                              groupSelected.includes(NONE_OPTION_ID)
                                ? 'bg-[#D97706] border-[#D97706] text-white'
                                : 'border-[#CFC7BA] dark:border-[#4A3B36]'
                            }`}
                          >
                            {groupSelected.includes(NONE_OPTION_ID) && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                          </span>
                        </button>
                      )}

                      {opts.map(opt => {
                        const isSelected = groupSelected.includes(opt.id);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => (group === 'topping' ? toggleOption(group, opt.id) : toggleSingleOption(group, opt.id))}
                            className={`flex items-center gap-2 p-2.5 rounded-xl border text-left transition-colors text-xs cursor-pointer ${
                              isSelected
                                ? 'bg-amber-50 dark:bg-amber-950/30 text-[#B45309] dark:text-amber-300 border-[#D97706]'
                                : 'bg-[#FAF8F5] dark:bg-[#231917] text-[#3E2F26] dark:text-[#EAE3D2] border-[#E5E1D8] dark:border-[#2D2321] hover:border-[#D97706]/50'
                            }`}
                          >
                            <div className="truncate flex-1 min-w-0">
                              <p className="font-semibold truncate">{opt.name}</p>
                              {opt.price > 0 && (
                                <p className="text-[11px] text-[#6B5E54] dark:text-[#B2A496] mt-0.5">
                                  +{formatPrice(opt.price)}
                                </p>
                              )}
                            </div>
                            <span
                              className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                isSelected
                                  ? 'bg-[#D97706] border-[#D97706] text-white'
                                  : 'border-[#CFC7BA] dark:border-[#4A3B36]'
                              }`}
                            >
                              {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* Đồ Ăn Kèm (chỉ gọi kèm món chính, không bán lẻ) */}
              {availableSideAddons.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-[#2D241E] dark:text-[#FAF8F5] uppercase tracking-wide">
                      Đồ Ăn Kèm (Gọi kèm món này)
                    </span>
                    <span className="text-[11px] text-[#6B5E54] dark:text-[#B2A496]">Chọn nhiều</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {availableSideAddons.map(side => {
                      const isSelected = selectedSideIds.includes(side.id);
                      return (
                        <button
                          key={side.id}
                          type="button"
                          onClick={() => toggleSideAddon(side.id)}
                          className={`flex items-center gap-2 p-2.5 rounded-xl border text-left transition-colors text-xs cursor-pointer ${
                            isSelected
                              ? 'bg-amber-50 dark:bg-amber-950/30 text-[#B45309] dark:text-amber-300 border-[#D97706]'
                              : 'bg-[#FAF8F5] dark:bg-[#231917] text-[#3E2F26] dark:text-[#EAE3D2] border-[#E5E1D8] dark:border-[#2D2321] hover:border-[#D97706]/50'
                          }`}
                        >
                          <div className="truncate flex-1 min-w-0">
                            <p className="font-semibold truncate">{side.name}</p>
                            <p className="text-[11px] text-[#6B5E54] dark:text-[#B2A496] mt-0.5">
                              +{formatPrice(side.price)}
                            </p>
                          </div>
                          <span
                            className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'bg-[#D97706] border-[#D97706] text-white'
                                : 'border-[#CFC7BA] dark:border-[#4A3B36]'
                            }`}
                          >
                            {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Quick notes + custom notes */}
              <div>
                <label
                  htmlFor={`note-input-${product.id}`}
                  className="text-xs font-bold text-[#2D241E] dark:text-[#FAF8F5] uppercase tracking-wide block mb-2"
                >
                  Ghi chú cho bếp
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2.5">
                  {QUICK_NOTE_CHIPS.map(chip => {
                    const active = isChipActive(chip);
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => toggleNoteChip(chip)}
                        className={`text-xs font-semibold px-3 py-1.5 rounded-full border transition-colors cursor-pointer ${
                          active
                            ? 'bg-amber-50 dark:bg-amber-950/30 text-[#B45309] dark:text-amber-300 border-[#D97706]'
                            : 'bg-[#FAF8F5] dark:bg-[#231917] text-[#3E2F26] dark:text-[#EAE3D2] border-[#E5E1D8] dark:border-[#2D2321] hover:border-[#D97706]/60'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}
                        {chip}
                      </button>
                    );
                  })}
                </div>
                <input
                  id={`note-input-${product.id}`}
                  type="text"
                  placeholder="Ví dụ: Ít cay, không lấy đầu cá..."
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-[#E5E1D8] dark:border-[#2D2321] bg-[#FAF8F5] dark:bg-[#150F0D] text-[#2D241E] dark:text-[#FAF8F5]"
                />
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-[#D9C6A5] dark:border-[#3A2419] bg-[#F4EBDC] dark:bg-[#150C08] flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowOptions(false);
                  setSelectedOptions({});
                  setSelectedSideIds([]);
                  setValidationError('');
                }}
                className="px-4 py-3 rounded-lg border border-[#D4BC96] dark:border-[#3A2419] bg-white dark:bg-[#1E120C] text-xs font-bold text-[#3B2518] dark:text-[#EADBC7] hover:bg-[#EFE3CE] dark:hover:bg-[#2A1810] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleConfirmAdd}
                className="flex-1 bg-[#A82A1D] hover:bg-[#8E2015] text-[#FAF3E6] font-bold py-3 px-4 rounded-lg text-sm border border-[#E3B463]/45 flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Xác Nhận Thêm ({formatPrice(product.price + getSelectedPrice())})</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Reviews Modal Dialog */}
      {showReviewsPanel && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1311]/60 backdrop-blur-xs"
          onClick={() => setShowReviewsPanel(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Đánh giá món ${product.name}`}
            onClick={e => e.stopPropagation()}
            className="bg-white dark:bg-[#1C1311] w-full max-w-md max-h-[80vh] rounded-2xl border border-[#E5E1D8] dark:border-[#2D2321] shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="p-4 border-b border-[#E5E1D8] dark:border-[#2D2321] flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-[#2D241E] dark:text-[#FAF8F5]">
                  Đánh giá ({productReviews.length})
                </h3>
                <p className="text-xs text-[#6B5E54] dark:text-[#B2A496]">{product.name}</p>
              </div>
              <button
                type="button"
                aria-label="Đóng danh sách đánh giá"
                onClick={() => setShowReviewsPanel(false)}
                className="p-2 rounded-lg text-[#6B5E54] hover:text-[#2D241E] dark:hover:text-[#FAF8F5] hover:bg-[#F3EFE6] dark:hover:bg-[#251A18] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-3 flex-1">
              {productReviews.map(rev => (
                <div
                  key={rev.id}
                  className="bg-[#FAF8F5] dark:bg-[#150F0D] p-3.5 rounded-xl border border-[#E5E1D8] dark:border-[#2D2321]"
                >
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="font-bold text-xs text-[#2D241E] dark:text-[#FAF8F5]">{rev.customerName}</span>
                    <div className="flex items-center gap-0.5 text-amber-500" aria-label={`${rev.rating} trên 5 sao`}>
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3 h-3 ${i < rev.rating ? 'fill-current' : 'text-[#CFC7BA] dark:text-[#3D312C]'}`}
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-xs text-[#3E2F26] dark:text-[#D5C9BC] leading-relaxed">{rev.comment}</p>
                  {rev.adminReply && (
                    <div className="mt-2 pt-2 border-t border-[#E5E1D8] dark:border-[#2D2321] text-[11px] text-[#B45309] dark:text-amber-400">
                      <strong>Phản hồi từ quán:</strong> {rev.adminReply}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
