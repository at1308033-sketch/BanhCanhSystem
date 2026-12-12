package com.example.banhcanh.controller;

import com.example.banhcanh.model.*;
import com.example.banhcanh.repository.*;
import com.example.banhcanh.security.AuthenticatedUser;
import com.example.banhcanh.service.OrderLifecycleService;
import com.example.banhcanh.util.CodeFormatUtil;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    @Autowired
    private OrderRepository orderRepository;

    @Autowired
    private DriverRepository driverRepository;

    @Autowired
    private InvoiceRepository invoiceRepository;

    @Autowired
    private InvoiceDetailRepository invoiceDetailRepository;

    @Autowired
    private PaymentTransactionRepository paymentTransactionRepository;

    @Autowired
    private DeliveryTripRepository deliveryTripRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private PromotionRepository promotionRepository;

    @Autowired
    private OrderLifecycleService orderLifecycleService;

    @Autowired
    private DiningTableRepository diningTableRepository;

    @Autowired
    private DeliveryAreaRepository deliveryAreaRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private MembershipTierRepository membershipTierRepository;

    @Autowired
    private MembershipVoucherRepository membershipVoucherRepository;

    private static final double FREE_SHIP_THRESHOLD = 150000.0;
    private static final double DEFAULT_SHIPPING_FEE = 15000.0;

    @GetMapping
    public List<Order> getAllOrders() {
        return orderRepository.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getById(@PathVariable String id,
                                     @AuthenticationPrincipal AuthenticatedUser principal) {
        if (principal == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Yêu cầu đăng nhập"));
        }
        String normalizedCode = CodeFormatUtil.normalizeOrderCode(id);
        Optional<Order> orderOpt = Optional.empty();
        if (CodeFormatUtil.isOrderCodeFormat(normalizedCode)) {
            orderOpt = orderRepository.findByOrderCodeIgnoreCase(normalizedCode);
            if (orderOpt.isEmpty()) {
                Long extractedId = CodeFormatUtil.extractOrderIdFromCode(normalizedCode);
                if (extractedId != null) {
                    orderOpt = orderRepository.findById(extractedId);
                }
            }
        } else {
            try {
                long longId = Long.parseLong(id.trim());
                orderOpt = orderRepository.findById(longId);
            } catch (NumberFormatException e) {
                return ResponseEntity.badRequest().body(Map.of("error", "Mã đơn hàng không hợp lệ: '" + id + "' (dùng số hoặc chuẩn BCHxxxxxx)"));
            }
        }
        return orderOpt.<ResponseEntity<?>>map(order -> {
            if (!canViewOrder(order, principal)) {
                return ResponseEntity.status(403).body(Map.of("error", "Bạn không có quyền xem đơn hàng này"));
            }
            return ResponseEntity.ok(order);
        }).orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/user/{userId}")
    public ResponseEntity<?> getByUser(@PathVariable String userId, @AuthenticationPrincipal AuthenticatedUser principal) {
        if (principal == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Yêu cầu đăng nhập"));
        }
        Long longUserId = null;
        String trimmed = userId != null ? userId.trim() : "";
        Optional<User> byCode = userRepository.findByUserCode(trimmed);
        if (byCode.isPresent()) {
            longUserId = byCode.get().getId();
        } else {
            try {
                long parsed = Long.parseLong(trimmed);
                if (userRepository.existsById(parsed)) {
                    longUserId = parsed;
                } else if (parsed > CodeFormatUtil.USER_CODE_OFFSET) {
                    long candidate = parsed - CodeFormatUtil.USER_CODE_OFFSET;
                    longUserId = userRepository.existsById(candidate) ? candidate : parsed;
                } else {
                    longUserId = parsed;
                }
            } catch (NumberFormatException e) {
                return ResponseEntity.badRequest().body(Map.of("error", "ID người dùng không hợp lệ: '" + userId + "' phải là số"));
            }
        }
        if (!principal.isAdmin() && !principal.userId().equals(longUserId)) {
            return ResponseEntity.status(403).body(Map.of("error", "Bạn không có quyền xem đơn hàng của người dùng khác"));
        }
        return ResponseEntity.ok(orderRepository.findByUserIdOrderByCreatedAtDesc(longUserId));
    }

    @GetMapping("/stats")
    public Map<String, Object> getOrderStats() {
        List<Order> allOrders = orderRepository.findAll();
        long totalOrders = allOrders.size();
        double totalRevenue = allOrders.stream()
                .filter(o -> "completed".equals(o.getStatus()))
                .mapToDouble(o -> o.getTotalAmount() != null ? o.getTotalAmount() : 0.0)
                .sum();
        long completedOrders = allOrders.stream().filter(o -> "completed".equals(o.getStatus())).count();
        long pendingOrders = allOrders.stream().filter(o -> "pending".equals(o.getStatus())).count();
        return Map.of(
            "totalOrders", totalOrders,
            "totalRevenue", totalRevenue,
            "completedOrders", completedOrders,
            "pendingOrders", pendingOrders
        );
    }

    @Transactional
    @PostMapping
    public ResponseEntity<?> createOrder(@RequestBody Order order, @AuthenticationPrincipal AuthenticatedUser principal) {
        String rawOrderType = order.getOrderType();
        String orderType = (rawOrderType == null || rawOrderType.isBlank())
                ? "delivery"
                : rawOrderType.trim().toLowerCase();
        if ("dine_in".equals(orderType)) {
            orderType = "dine-in";
        }
        if (!"delivery".equals(orderType)
                && !"pickup".equals(orderType)
                && !"takeaway".equals(orderType)
                && !"dine-in".equals(orderType)) {
            return ResponseEntity.badRequest().body(Map.of("error", "Loại đơn hàng không hợp lệ: " + orderType));
        }
        order.setOrderType(orderType);

        DiningTable selectedTable = null;
        if ("dine-in".equals(orderType)) {
            if (principal == null || !principal.isAdmin()) {
                return ResponseEntity.status(403).body(Map.of(
                        "error", "Đặt món ăn tại bàn chỉ do quản lý hoặc nhân viên quán xác nhận trực tiếp tại quầy"));
            }
            if (order.getTableId() == null && (order.getTableNumber() == null || order.getTableNumber().isBlank())) {
                return ResponseEntity.badRequest().body(Map.of("error", "Vui lòng chọn bàn để đặt ăn tại quán"));
            }
            if (order.getTableId() != null) {
                selectedTable = diningTableRepository.findById(order.getTableId()).orElse(null);
            } else {
                selectedTable = diningTableRepository.findByTableNumberIgnoreCase(order.getTableNumber().trim()).orElse(null);
            }
            if (selectedTable == null) {
                return ResponseEntity.badRequest().body(Map.of("error", "Không tìm thấy bàn được chọn"));
            }
            if (Boolean.FALSE.equals(selectedTable.getIsActive())) {
                return ResponseEntity.badRequest().body(Map.of(
                        "error", "Bàn " + selectedTable.getTableNumber() + " hiện không hoạt động"));
            }
            if ("occupied".equalsIgnoreCase(selectedTable.getStatus()) || selectedTable.getCurrentOrderId() != null) {
                return ResponseEntity.badRequest().body(Map.of(
                        "error", "Bàn " + selectedTable.getTableNumber() + " đang có khách phục vụ"));
            }

            order.setTableId(selectedTable.getId());
            order.setTableNumber(selectedTable.getTableNumber());
            if (order.getAddress() == null || order.getAddress().isBlank()) {
                order.setAddress("Tại bàn " + selectedTable.getTableNumber());
            }
            if (order.getCustomerName() == null || order.getCustomerName().isBlank()) {
                order.setCustomerName("Khách bàn " + selectedTable.getTableNumber());
            }
            if (order.getPhone() == null || order.getPhone().isBlank()) {
                order.setPhone("Tại quán");
            }
        } else {
            if (order.getCustomerName() == null || order.getCustomerName().isBlank()) {
                return ResponseEntity.badRequest().body(Map.of("error", "Vui lòng nhập tên khách hàng"));
            }
            if (order.getPhone() == null || order.getPhone().isBlank()) {
                return ResponseEntity.badRequest().body(Map.of("error", "Vui lòng nhập số điện thoại"));
            }
            if ("delivery".equals(orderType) && (order.getAddress() == null || order.getAddress().isBlank())) {
                return ResponseEntity.badRequest().body(Map.of("error", "Vui lòng nhập địa chỉ giao hàng"));
            }
            order.setTableId(null);
            order.setTableNumber(null);
        }

        if (order.getItems() == null || order.getItems().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Đơn hàng phải có ít nhất một món ăn"));
        }

        LocalDateTime now = LocalDateTime.now();
        boolean isAdminCaller = principal != null && principal.isAdmin();
        boolean hasMainOrRetailDish = false;
        boolean hasStandaloneSideAddon = false;
        double computedItemsSubtotal = 0.0;
        for (OrderItem item : order.getItems()) {
            if (item.getQuantity() == null || item.getQuantity() <= 0) {
                return ResponseEntity.badRequest().body(Map.of("error", "Số lượng món ăn phải lớn hơn 0"));
            }
            boolean isAttachedOptionLine = item.getOptionsText() != null && !item.getOptionsText().isBlank();
            boolean itemIsSideAddon = false;
            if (item.getProductId() != null) {
                Product product = productRepository.findById(item.getProductId()).orElse(null);
                if (product != null) {
                    if (Boolean.FALSE.equals(product.getIsAvailable())) {
                        return ResponseEntity.badRequest().body(Map.of(
                                "error", "Món '" + product.getName() + "' hiện đã hết hàng"));
                    }
                    itemIsSideAddon = isSideAddonProduct(product);
                    if (item.getProductName() == null || item.getProductName().isBlank()) {
                        item.setProductName(product.getName());
                    }
                    // BR-001: Authoritative server-side unit price from Product table
                    item.setPrice(product.getPrice());
                }
            }
            if (itemIsSideAddon) {
                if (!isAttachedOptionLine) {
                    hasStandaloneSideAddon = true;
                }
            } else if (!isAttachedOptionLine) {
                hasMainOrRetailDish = true;
            }
            if (item.getProductName() == null || item.getProductName().isBlank()) {
                return ResponseEntity.badRequest().body(Map.of("error", "Tên món ăn không được để trống"));
            }
            if (item.getPrice() == null || item.getPrice() < 0) {
                return ResponseEntity.badRequest().body(Map.of("error", "Đơn giá món ăn không hợp lệ"));
            }
            double itemSub = item.getPrice() * item.getQuantity();
            item.setSubtotal(itemSub);
            computedItemsSubtotal += itemSub;
        }

        if (!isAdminCaller && (hasStandaloneSideAddon || !hasMainOrRetailDish)) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Đồ ăn kèm không bán lẻ — vui lòng chọn kèm trong phần tùy chọn của món chính!"));
        }

        // If authenticated, always bind to JWT userId; if guest, force null so userId cannot be forged.
        if (principal != null) {
            order.setUserId(principal.userId());
        } else {
            order.setUserId(null);
        }
        order.setId(null);
        order.setDriverId(null);
        order.setStatus("pending");
        // Never mark non-COD orders as "paid" before payment gateway confirmation.
        order.setPaymentStatus("pending");
        if (order.getPaymentMethod() == null || order.getPaymentMethod().isBlank()) {
            order.setPaymentMethod("cod");
        }

        double subtotal = Math.max(0.0, computedItemsSubtotal);

        // BR-001: Server-side shipping fee calculation
        boolean isNoShipping = "pickup".equals(orderType) || "takeaway".equals(orderType) || "dine-in".equals(orderType);
        double shipping;
        if (isNoShipping || subtotal >= FREE_SHIP_THRESHOLD) {
            shipping = 0.0;
        } else if (order.getDeliveryAreaId() != null) {
            DeliveryArea area = deliveryAreaRepository.findById(order.getDeliveryAreaId())
                    .filter(a -> Boolean.TRUE.equals(a.getIsActive()))
                    .orElse(null);
            shipping = (area != null && area.getBaseFee() != null) ? Math.max(0.0, area.getBaseFee()) : DEFAULT_SHIPPING_FEE;
        } else {
            shipping = DEFAULT_SHIPPING_FEE;
        }
        order.setShippingFee(shipping);
        order.setDeliveryFee(shipping);

        // BR-001: Server-side promotion validation & discount calculation
        double promoDiscount = 0.0;
        if (order.getDiscountId() != null) {
            Promotion promo = promotionRepository.findById(order.getDiscountId()).orElse(null);
            if (promo == null) {
                return ResponseEntity.badRequest().body(Map.of("error", "Mã khuyến mãi không tồn tại"));
            }
            if (Boolean.FALSE.equals(promo.getIsActive())) {
                return ResponseEntity.badRequest().body(Map.of("error", "Mã khuyến mãi hiện không còn hiệu lực"));
            }
            if ((promo.getStartDate() != null && now.isBefore(promo.getStartDate()))
                    || (promo.getEndDate() != null && now.isAfter(promo.getEndDate()))) {
                return ResponseEntity.badRequest().body(Map.of("error", "Mã khuyến mãi đã hết hạn hoặc chưa áp dụng"));
            }
            int usedCount = promo.getUsedCount() != null ? promo.getUsedCount() : 0;
            if (promo.getUsageLimit() != null && promo.getUsageLimit() > 0 && usedCount >= promo.getUsageLimit()) {
                return ResponseEntity.badRequest().body(Map.of("error", "Mã khuyến mãi đã hết lượt sử dụng"));
            }
            double minOrder = promo.getMinOrderAmount() != null ? promo.getMinOrderAmount() : 0.0;
            if (minOrder > 0 && subtotal < minOrder) {
                return ResponseEntity.badRequest().body(Map.of("error", "Đơn hàng chưa đạt giá trị tối thiểu để áp dụng mã khuyến mãi"));
            }

            if ("FREESHIP".equalsIgnoreCase(promo.getCode())) {
                promoDiscount = shipping;
            } else if ("percentage".equalsIgnoreCase(promo.getDiscountType())) {
                double pct = promo.getDiscountValue() != null ? promo.getDiscountValue() : 0.0;
                promoDiscount = Math.round(subtotal * pct / 100.0);
                if (promo.getMaxDiscount() != null && promo.getMaxDiscount() > 0 && promoDiscount > promo.getMaxDiscount()) {
                    promoDiscount = promo.getMaxDiscount();
                }
            } else {
                promoDiscount = promo.getDiscountValue() != null ? Math.max(0.0, promo.getDiscountValue()) : 0.0;
            }
            promo.setUsedCount(usedCount + 1);
            promotionRepository.save(promo);
        }

        // BR-001: Server-side membership tier auto-discount
        double membershipDiscount = 0.0;
        if (principal != null) {
            User buyer = userRepository.findById(principal.userId()).orElse(null);
            if (buyer != null && buyer.getMembershipTierId() != null) {
                MembershipTier tier = membershipTierRepository.findById(buyer.getMembershipTierId())
                        .filter(t -> Boolean.TRUE.equals(t.getIsActive()))
                        .orElse(null);
                if (tier != null && tier.getAutoDiscountPercent() != null && tier.getAutoDiscountPercent() > 0) {
                    membershipDiscount = Math.round(subtotal * tier.getAutoDiscountPercent() / 100.0);
                }
            }
        }

        // BR-001: Server-side membership voucher ownership, validation & atomic consumption
        double voucherDiscount = 0.0;
        if (order.getMembershipVoucherId() != null) {
            if (principal == null) {
                return ResponseEntity.status(401).body(Map.of("error", "Cần đăng nhập để sử dụng voucher thành viên"));
            }
            MembershipVoucher voucher = membershipVoucherRepository.findById(order.getMembershipVoucherId()).orElse(null);
            if (voucher == null) {
                return ResponseEntity.badRequest().body(Map.of("error", "Không tìm thấy voucher thành viên"));
            }
            if (!principal.userId().equals(voucher.getUserId())) {
                return ResponseEntity.status(403).body(Map.of("error", "Voucher không thuộc tài khoản của bạn"));
            }
            if (!"available".equalsIgnoreCase(voucher.getStatus())) {
                return ResponseEntity.badRequest().body(Map.of("error", "Voucher đã được sử dụng hoặc không còn khả dụng"));
            }
            if (voucher.getExpiresAt() != null && now.isAfter(voucher.getExpiresAt())) {
                return ResponseEntity.badRequest().body(Map.of("error", "Voucher đã hết hạn sử dụng"));
            }
            double minOrder = voucher.getMinOrderAmount() != null ? voucher.getMinOrderAmount() : 0.0;
            if (minOrder > 0 && subtotal < minOrder) {
                return ResponseEntity.badRequest().body(Map.of("error", "Đơn hàng chưa đạt giá trị tối thiểu để sử dụng voucher"));
            }
            double pct = voucher.getDiscountPercent() != null ? voucher.getDiscountPercent() : 0.0;
            voucherDiscount = Math.round(subtotal * pct / 100.0);
            if (voucher.getMaxDiscount() != null && voucher.getMaxDiscount() > 0 && voucherDiscount > voucher.getMaxDiscount()) {
                voucherDiscount = voucher.getMaxDiscount();
            }
            voucher.setStatus("used");
            voucher.setUsedAt(now);
            membershipVoucherRepository.save(voucher);
        }

        double totalDiscount = promoDiscount + voucherDiscount;
        order.setSubtotal(subtotal);
        order.setDiscountAmount(totalDiscount);
        order.setMembershipDiscount(membershipDiscount);
        order.setTotalAmount(Math.max(0.0, subtotal + shipping - totalDiscount - membershipDiscount));

        order.setDeliveryProgress(10);
        if ("dine-in".equals(orderType) && selectedTable != null) {
            order.setDeliveryStage("Khách đặt ăn tại bàn " + selectedTable.getTableNumber());
        } else if ("pickup".equals(orderType) || "takeaway".equals(orderType)) {
            order.setDeliveryStage("Đã nhận đơn tự đến lấy, đang chờ bếp xác nhận");
        } else {
            order.setDeliveryStage("Đã nhận đơn, đang chờ quán xác nhận");
        }

        order.setCreatedAt(now);
        order.setUpdatedAt(now);
        Order saved = orderRepository.save(order);
        if (saved.getRawOrderCode() == null || saved.getRawOrderCode().isBlank()) {
            saved.setOrderCode(CodeFormatUtil.formatOrderCode(saved.getId()));
            saved = orderRepository.save(saved);
        }
        if (selectedTable != null) {
            selectedTable.setStatus("occupied");
            selectedTable.setCurrentOrderId(saved.getId());
            selectedTable.setUpdatedAt(now);
            diningTableRepository.save(selectedTable);
        }
        orderLifecycleService.saveHistory(saved.getId(), null, "pending",
                principal != null ? principal.userId() : 0L, "Đơn hàng được tạo");

        Invoice invoice = new Invoice();
        invoice.setOrderId(saved.getId());
        invoice.setInvoiceNumber("INV-" + saved.getId() + "-" + System.currentTimeMillis());
        invoice.setTotalAmount(saved.getTotalAmount());
        invoice.setCustomerName(saved.getCustomerName());
        invoice.setCustomerPhone(saved.getPhone());
        invoice.setAddress(saved.getAddress());
        invoice.setPaymentMethod(saved.getPaymentMethod());
        invoice.setSubtotal(saved.getSubtotal());
        invoice.setDiscountAmount(saved.getDiscountAmount());
        invoice.setMembershipDiscount(saved.getMembershipDiscount());
        invoice.setShippingFee(saved.getShippingFee());
        invoice.setDeliveryFee(saved.getDeliveryFee());
        invoice.setTaxAmount(0.0);
        invoice.setStatus("pending");
        invoice.setIssuedAt(now);
        invoice.setCreatedAt(now);
        Invoice savedInvoice = invoiceRepository.save(invoice);

        for (OrderItem item : saved.getItems()) {
            InvoiceDetail detail = new InvoiceDetail();
            detail.setInvoiceId(savedInvoice.getId());
            detail.setProductName(item.getProductName());
            detail.setQuantity(item.getQuantity());
            detail.setUnitPrice(item.getPrice());
            detail.setTotalPrice(item.getSubtotal());
            invoiceDetailRepository.save(detail);
        }

        PaymentTransaction txn = new PaymentTransaction();
        txn.setOrderId(saved.getId());
        txn.setTransactionCode("TXN-" + saved.getId() + "-" + System.currentTimeMillis());
        txn.setPaymentMethod(saved.getPaymentMethod());
        txn.setAmount(saved.getTotalAmount());
        txn.setStatus(saved.getPaymentStatus());
        txn.setCreatedAt(now);
        paymentTransactionRepository.save(txn);

        return ResponseEntity.ok(saved);
    }

    @Transactional
    @PutMapping("/{id}/status")
    public ResponseEntity<?> updateStatus(@PathVariable String id,
                                          @RequestParam String status,
                                          @AuthenticationPrincipal AuthenticatedUser principal) {
        Long longId;
        try {
            longId = Long.parseLong(id);
        } catch (NumberFormatException e) {
            return ResponseEntity.badRequest().body(Map.of("error", "ID đơn hàng không hợp lệ: '" + id + "' phải là số"));
        }
        if (!OrderLifecycleService.VALID_ORDER_STATUSES.contains(status)) {
            return ResponseEntity.badRequest().body(Map.of("error", "Trạng thái không hợp lệ: " + status));
        }
        if (principal == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Yêu cầu đăng nhập"));
        }

        return orderRepository.findById(longId).<ResponseEntity<?>>map(order -> {
            if (!canUpdateStatus(order, status, principal)) {
                return ResponseEntity.status(403).body(Map.of("error", "Bạn không có quyền cập nhật trạng thái đơn hàng này"));
            }

            String transitionError = orderLifecycleService.validateOrderTransition(order, status);
            if (transitionError != null) {
                return ResponseEntity.badRequest().body(Map.of("error", transitionError));
            }

            Order updated = orderLifecycleService.transitionOrderStatus(
                    order, status, principal.userId(), "Cập nhật trạng thái");
            return ResponseEntity.ok(updated);
        }).orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/{id}/progress")
    public ResponseEntity<?> updateProgress(@PathVariable String id,
                                            @RequestParam Integer progress,
                                            @RequestParam(required = false) String stage) {
        Long longId;
        try {
            longId = Long.parseLong(id);
        } catch (NumberFormatException e) {
            return ResponseEntity.badRequest().body(Map.of("error", "ID đơn hàng không hợp lệ: '" + id + "' phải là số"));
        }
        if (progress < 0 || progress > 100) {
            return ResponseEntity.badRequest().body(Map.of("error", "Tiến trình phải nằm trong khoảng 0-100"));
        }
        return orderRepository.findById(longId).<ResponseEntity<?>>map(order -> {
            int current = order.getDeliveryProgress() != null ? order.getDeliveryProgress() : 0;
            if (progress < current) {
                return ResponseEntity.badRequest().body(Map.of(
                    "error", "Không thể giảm tiến trình giao hàng (hiện tại " + current + "%, yêu cầu " + progress + "%)"));
            }
            order.setDeliveryProgress(progress);
            if (stage != null && !stage.isBlank()) order.setDeliveryStage(stage);
            order.setUpdatedAt(LocalDateTime.now());
            Order saved = orderRepository.save(order);
        if (saved.getRawOrderCode() == null || saved.getRawOrderCode().isBlank()) {
            saved.setOrderCode(CodeFormatUtil.formatOrderCode(saved.getId()));
            saved = orderRepository.save(saved);
        }
            return ResponseEntity.ok(saved);
        }).orElse(ResponseEntity.notFound().build());
    }

    @Transactional
    @PutMapping("/{id}/assign-driver/{driverId}")
    public ResponseEntity<?> assignDriver(@PathVariable String id, @PathVariable String driverId) {
        Long longId, longDriverId;
        try {
            longId = Long.parseLong(id);
        } catch (NumberFormatException e) {
            return ResponseEntity.badRequest().body(Map.of("error", "ID đơn hàng không hợp lệ: '" + id + "' phải là số"));
        }
        try {
            longDriverId = Long.parseLong(driverId);
        } catch (NumberFormatException e) {
            return ResponseEntity.badRequest().body(Map.of("error", "ID tài xế không hợp lệ: '" + driverId + "' phải là số"));
        }
        return orderRepository.findById(longId).<ResponseEntity<?>>map(order -> {
            if ("dine-in".equalsIgnoreCase(order.getOrderType()) || "dine_in".equalsIgnoreCase(order.getOrderType())) {
                return ResponseEntity.badRequest().body(Map.of("error", "Đơn ăn tại bàn không cần phân công tài xế"));
            }
            if ("pickup".equalsIgnoreCase(order.getOrderType()) || "takeaway".equalsIgnoreCase(order.getOrderType())) {
                return ResponseEntity.badRequest().body(Map.of("error", "Đơn tự đến lấy không cần phân công tài xế"));
            }
            if (order.getDriverId() != null) {
                return ResponseEntity.badRequest().body(Map.of(
                    "error", "Đơn hàng đã được phân công cho tài xế #" + order.getDriverId()));
            }
            if ("completed".equals(order.getStatus()) || "cancelled".equals(order.getStatus()) || "delivered".equals(order.getStatus())) {
                return ResponseEntity.badRequest().body(Map.of("error", "Đơn hàng đã kết thúc, không thể phân công tài xế"));
            }
            Driver driver = driverRepository.findById(longDriverId).orElse(null);
            if (driver == null) {
                return ResponseEntity.badRequest().body(Map.of("error", "Không tìm thấy tài xế #" + longDriverId));
            }
            if (Boolean.FALSE.equals(driver.getIsActive())) {
                return ResponseEntity.badRequest().body(Map.of("error", "Tài xế đang bị vô hiệu hóa"));
            }
            if (!"available".equals(driver.getStatus())) {
                return ResponseEntity.badRequest().body(Map.of(
                    "error", "Tài xế " + driver.getName() + " không ở trạng thái sẵn sàng (hiện tại: " + driver.getStatus() + ")"));
            }
            LocalDateTime now = LocalDateTime.now();
            DeliveryTrip trip = new DeliveryTrip();
            trip.setOrderId(longId);
            trip.setDriverId(longDriverId);
            trip.setStatus("assigned");
            trip.setStartAddress(OrderLifecycleService.SHOP_ADDRESS);
            trip.setEndAddress(order.getAddress());
            trip.setCreatedAt(now);
            trip.setUpdatedAt(now);
            DeliveryTrip savedTrip = deliveryTripRepository.save(trip);

            order.setDriverId(longDriverId);
            order.setUpdatedAt(now);
            driver.setStatus("busy");
            driver.setCurrentTripId(savedTrip.getId());
            driver.setUpdatedAt(now);
            driverRepository.save(driver);
            Order saved = orderRepository.save(order);
        if (saved.getRawOrderCode() == null || saved.getRawOrderCode().isBlank()) {
            saved.setOrderCode(CodeFormatUtil.formatOrderCode(saved.getId()));
            saved = orderRepository.save(saved);
        }
            orderLifecycleService.saveHistory(saved.getId(), order.getStatus(), order.getStatus(),
                    longDriverId, "Giao tài xế #" + longDriverId);

            return ResponseEntity.ok(saved);
        }).orElse(ResponseEntity.notFound().build());
    }

    private boolean isSideAddonCategoryNameOrSlug(String name, String slug) {
        if (slug != null) {
            String s = slug.trim().toLowerCase();
            if ("do-an-kem".equals(s) || "topping".equals(s) || "toppings".equals(s)
                    || "an-kem".equals(s) || "side-dish".equals(s)) {
                return true;
            }
        }
        if (name != null) {
            String n = name.trim().toLowerCase();
            if (n.equals("đồ ăn kèm") || n.equals("do an kem")
                    || n.equals("món ăn kèm") || n.equals("mon an kem")
                    || n.equals("topping") || n.equals("topping thêm")) {
                return true;
            }
        }
        return false;
    }

    private boolean isSideAddonProduct(Product product) {
        if (product == null) return false;
        if (isSideAddonCategoryNameOrSlug(product.getCategoryName(), null)) {
            return true;
        }
        if (product.getCategoryId() != null) {
            return categoryRepository.findById(product.getCategoryId())
                    .map(c -> isSideAddonCategoryNameOrSlug(c.getName(), c.getSlug()))
                    .orElse(false);
        }
        return false;
    }

    private boolean isAssignedDriver(Order order, AuthenticatedUser principal) {
        if (order.getDriverId() == null || principal == null) {
            return false;
        }
        return driverRepository.findById(order.getDriverId())
                .map(d -> principal.userId().equals(d.getUserId()))
                .orElse(false);
    }

    private boolean canViewOrder(Order order, AuthenticatedUser principal) {
        if (principal.isAdmin()) {
            return true;
        }
        if (order.getUserId() != null && order.getUserId().equals(principal.userId())) {
            return true;
        }
        return isAssignedDriver(order, principal);
    }

    private boolean canUpdateStatus(Order order, String newStatus, AuthenticatedUser principal) {
        if (principal.isAdmin()) {
            return true;
        }
        if (isAssignedDriver(order, principal)) {
            return "shipping".equals(newStatus) || "completed".equals(newStatus);
        }
        if (order.getUserId() != null && order.getUserId().equals(principal.userId())) {
            String orderType = order.getOrderType() != null ? order.getOrderType().trim().toLowerCase() : "delivery";
            if ("dine-in".equals(orderType) || "dine_in".equals(orderType)) {
                return false;
            }
            String current = order.getStatus();
            if ("cancelled".equals(newStatus) && "pending".equals(current)) {
                return true;
            }
            if ("completed".equals(newStatus) && "shipping".equals(current) && "delivery".equals(orderType)) {
                return true;
            }
            return false;
        }
        return false;
    }
}
