package com.example.banhcanh.service;

import com.example.banhcanh.model.*;
import com.example.banhcanh.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;

@Service
public class OrderLifecycleService {

    public static final String SHOP_ADDRESS = "Quán Bánh Canh Cá Lóc Miền Trung";

    public static final Set<String> VALID_ORDER_STATUSES = Set.of(
            "pending", "preparing", "shipping", "completed", "cancelled");

    public static final Set<String> VALID_TRIP_STATUSES = Set.of(
            "assigned", "accepted", "picked_up", "delivered", "cancelled");

    private static final Map<String, Set<String>> ORDER_TRANSITIONS = Map.of(
            "pending", Set.of("preparing", "cancelled"),
            "preparing", Set.of("shipping", "completed", "cancelled"),
            "shipping", Set.of("completed", "cancelled")
    );

    private static final Map<String, Set<String>> TRIP_TRANSITIONS = Map.of(
            "assigned", Set.of("accepted", "cancelled"),
            "accepted", Set.of("picked_up", "cancelled"),
            "picked_up", Set.of("delivered", "cancelled")
    );

    @Autowired
    private OrderRepository orderRepository;

    @Autowired
    private DriverRepository driverRepository;

    @Autowired
    private DeliveryTripRepository deliveryTripRepository;

    @Autowired
    private OrderStatusHistoryRepository historyRepository;

    @Autowired
    private InvoiceRepository invoiceRepository;

    @Autowired
    private PaymentTransactionRepository paymentTransactionRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private UserMembershipRepository userMembershipRepository;

    @Autowired
    private MembershipTierRepository membershipTierRepository;

    @Autowired
    private DiningTableRepository diningTableRepository;

    @Autowired
    private PromotionRepository promotionRepository;

    @Autowired
    private MembershipVoucherRepository membershipVoucherRepository;

    public String validateOrderTransition(Order order, String newStatus) {
        String baseError = validateOrderTransition(order.getStatus(), newStatus);
        if (baseError != null) {
            return baseError;
        }
        String current = order.getStatus() != null ? order.getStatus() : "pending";
        if (current.equals(newStatus)) {
            return null;
        }
        // BR-002: Unpaid MoMo orders cannot move into kitchen preparation
        if ("preparing".equals(newStatus)
                && "momo".equalsIgnoreCase(order.getPaymentMethod())
                && !"paid".equalsIgnoreCase(order.getPaymentStatus())) {
            return "Đơn thanh toán MoMo chưa hoàn tất thanh toán, không thể chuyển sang chế biến";
        }
        // BR-004: Delivery orders cannot skip shipping (preparing -> completed is only for pickup/dine-in)
        if ("preparing".equals(current) && "completed".equals(newStatus) && !isNonDeliveryOrder(order)) {
            return "Đơn giao hàng phải qua bước 'Đang giao hàng' trước khi hoàn thành";
        }
        return null;
    }

    public String validateOrderTransition(String currentStatus, String newStatus) {
        if (!VALID_ORDER_STATUSES.contains(newStatus)) {
            return "Trạng thái không hợp lệ: " + newStatus;
        }
        String current = currentStatus != null ? currentStatus : "pending";
        if (current.equals(newStatus)) {
            return null;
        }
        if ("completed".equals(current) || "cancelled".equals(current)) {
            return "Đơn hàng đã kết thúc, không thể đổi trạng thái";
        }
        Set<String> allowed = ORDER_TRANSITIONS.getOrDefault(current, Set.of());
        if (!allowed.contains(newStatus)) {
            return "Không thể chuyển trạng thái đơn hàng từ '" + current + "' sang '" + newStatus + "'";
        }
        return null;
    }

    public String validateTripTransition(String currentStatus, String newStatus) {
        if (!VALID_TRIP_STATUSES.contains(newStatus)) {
            return "Trạng thái chuyến giao không hợp lệ: " + newStatus;
        }
        String current = currentStatus != null ? currentStatus : "assigned";
        if (current.equals(newStatus)) {
            return null;
        }
        if ("delivered".equals(current) || "cancelled".equals(current)) {
            return "Chuyến giao hàng đã kết thúc, không thể đổi trạng thái";
        }
        Set<String> allowed = TRIP_TRANSITIONS.getOrDefault(current, Set.of());
        if (!allowed.contains(newStatus)) {
            return "Không thể chuyển trạng thái chuyến giao từ '" + current + "' sang '" + newStatus + "'";
        }
        return null;
    }

    @Transactional
    public Order transitionOrderStatus(Order order, String newStatus, Long actorUserId, String notes) {
        String oldStatus = order.getStatus() != null ? order.getStatus() : "pending";
        if (oldStatus.equals(newStatus)) {
            return order;
        }
        return switch (newStatus) {
            case "preparing" -> moveToPreparing(order, oldStatus, actorUserId, notes);
            case "shipping" -> moveToShipping(order, oldStatus, actorUserId, notes);
            case "completed" -> completeOrder(order, actorUserId, notes, null);
            case "cancelled" -> cancelOrder(order, actorUserId, notes);
            default -> throw new IllegalArgumentException("Trạng thái không hợp lệ: " + newStatus);
        };
    }

    private Order moveToPreparing(Order order, String oldStatus, Long actorUserId, String notes) {
        LocalDateTime now = LocalDateTime.now();
        int currentProgress = order.getDeliveryProgress() != null ? order.getDeliveryProgress() : 0;
        order.setStatus("preparing");
        order.setDeliveryProgress(Math.max(currentProgress, 25));
        if ("dine-in".equalsIgnoreCase(order.getOrderType())) {
            String tableLabel = order.getTableNumber() != null ? order.getTableNumber() : "";
            order.setDeliveryStage("Bếp đang nấu món cho bàn " + tableLabel);
        } else {
            order.setDeliveryStage("Bếp đang nấu bánh canh cá lóc nóng hổi");
        }
        order.setUpdatedAt(now);
        Order saved = orderRepository.save(order);

        saveHistory(saved.getId(), oldStatus, "preparing", actorUserId,
                notes != null ? notes : "Cập nhật trạng thái");

        if (!isNonDeliveryOrder(saved)) {
            autoAssignDriver(saved);
        }

        return orderRepository.findById(saved.getId()).orElse(saved);
    }

    private Order moveToShipping(Order order, String oldStatus, Long actorUserId, String notes) {
        LocalDateTime now = LocalDateTime.now();
        int currentProgress = order.getDeliveryProgress() != null ? order.getDeliveryProgress() : 0;
        order.setStatus("shipping");
        order.setDeliveryProgress(Math.max(currentProgress, 60));
        order.setDeliveryStage("Tài xế đang giao bánh canh đến bạn");
        order.setUpdatedAt(now);
        Order saved = orderRepository.save(order);

        saveHistory(saved.getId(), oldStatus, "shipping", actorUserId,
                notes != null ? notes : "Cập nhật trạng thái");
        return saved;
    }

    @Transactional
    public Order completeOrder(Order order, Long actorUserId, String notes) {
        return completeOrder(order, actorUserId, notes, null);
    }

    @Transactional
    public Order completeOrder(Order order, Long actorUserId, String notes, Long triggerDriverId) {
        // Guard against double-crediting if already completed
        if ("completed".equals(order.getStatus())) {
            return order;
        }

        LocalDateTime now = LocalDateTime.now();
        String oldStatus = order.getStatus();

        order.setStatus("completed");
        order.setDeliveryProgress(100);
        if ("dine-in".equalsIgnoreCase(order.getOrderType())) {
            String tableLabel = order.getTableNumber() != null ? order.getTableNumber() : "";
            order.setDeliveryStage("Đã thanh toán & hoàn tất phục vụ tại bàn " + tableLabel);
        } else {
            order.setDeliveryStage("Giao hàng thành công — chúc bạn ngon miệng!");
        }
        if ("cod".equalsIgnoreCase(order.getPaymentMethod()) || "cash".equalsIgnoreCase(order.getPaymentMethod())) {
            order.setPaymentStatus("paid");
        }
        order.setUpdatedAt(now);
        Order saved = orderRepository.save(order);

        // Release dining table if linked
        releaseTableForOrder(saved, now);

        // Settle invoices
        for (Invoice invoice : invoiceRepository.findByOrderId(saved.getId())) {
            if (!"cancelled".equals(invoice.getStatus())) {
                invoice.setStatus("paid");
                invoiceRepository.save(invoice);
            }
        }

        // Settle payment transactions
        for (PaymentTransaction txn : paymentTransactionRepository.findByOrderId(saved.getId())) {
            if (!"cancelled".equals(txn.getStatus())) {
                txn.setStatus("completed");
                if (txn.getPaidAt() == null) {
                    txn.setPaidAt(now);
                }
                paymentTransactionRepository.save(txn);
            }
        }

        // Close active trips and collect unique drivers to release + credit
        Set<Long> driverIdsToRelease = new LinkedHashSet<>();
        if (saved.getDriverId() != null) {
            driverIdsToRelease.add(saved.getDriverId());
        }
        if (triggerDriverId != null) {
            driverIdsToRelease.add(triggerDriverId);
        }

        for (DeliveryTrip trip : deliveryTripRepository.findByOrderId(saved.getId())) {
            if (isTripActive(trip.getStatus())) {
                trip.setStatus("delivered");
                if (trip.getDeliveredAt() == null) {
                    trip.setDeliveredAt(now);
                }
                trip.setUpdatedAt(now);
                deliveryTripRepository.save(trip);
                if (trip.getDriverId() != null) {
                    driverIdsToRelease.add(trip.getDriverId());
                }
            }
        }

        for (Long dId : driverIdsToRelease) {
            driverRepository.findById(dId).ifPresent(driver -> {
                driver.setStatus("available");
                driver.setCurrentTripId(null);
                int currentDeliveries = driver.getTotalDeliveries() != null ? driver.getTotalDeliveries() : 0;
                driver.setTotalDeliveries(currentDeliveries + 1);
                driver.setUpdatedAt(now);
                Driver availableDriver = driverRepository.save(driver);
                // BR-004: Immediately dispatch oldest waiting delivery order to newly available driver
                dispatchNextWaitingOrder(availableDriver);
            });
        }

        // Loyalty & Membership Auto-Accrual
        if (saved.getUserId() != null) {
            accrueCustomerLoyalty(saved.getUserId(), saved.getTotalAmount(), now);
        }

        saveHistory(saved.getId(), oldStatus, "completed", actorUserId,
                notes != null ? notes : "Hoàn thành đơn hàng");

        return saved;
    }

    @Transactional
    public Order cancelOrder(Order order, Long actorUserId, String notes) {
        if ("cancelled".equals(order.getStatus())) {
            return order;
        }

        LocalDateTime now = LocalDateTime.now();
        String oldStatus = order.getStatus();

        order.setStatus("cancelled");
        order.setDeliveryStage("Đơn hàng đã bị hủy");
        order.setUpdatedAt(now);
        Order saved = orderRepository.save(order);

        // Release dining table if linked
        releaseTableForOrder(saved, now);

        Set<Long> driverIdsToRelease = new LinkedHashSet<>();
        if (saved.getDriverId() != null) {
            driverIdsToRelease.add(saved.getDriverId());
        }

        for (DeliveryTrip trip : deliveryTripRepository.findByOrderId(saved.getId())) {
            if (isTripActive(trip.getStatus())) {
                trip.setStatus("cancelled");
                trip.setUpdatedAt(now);
                deliveryTripRepository.save(trip);
                if (trip.getDriverId() != null) {
                    driverIdsToRelease.add(trip.getDriverId());
                }
            }
        }

        for (Long dId : driverIdsToRelease) {
            driverRepository.findById(dId).ifPresent(driver -> {
                driver.setStatus("available");
                driver.setCurrentTripId(null);
                driver.setUpdatedAt(now);
                driverRepository.save(driver);
            });
        }

        for (Invoice invoice : invoiceRepository.findByOrderId(saved.getId())) {
            if ("pending".equals(invoice.getStatus())) {
                invoice.setStatus("cancelled");
                invoiceRepository.save(invoice);
            }
        }

        for (PaymentTransaction txn : paymentTransactionRepository.findByOrderId(saved.getId())) {
            if ("pending".equals(txn.getStatus())) {
                txn.setStatus("cancelled");
                paymentTransactionRepository.save(txn);
            }
        }

        // BR-003: Refund promotion usage count and membership voucher when cancelling an order
        if (saved.getDiscountId() != null) {
            promotionRepository.findById(saved.getDiscountId()).ifPresent(promo -> {
                int used = promo.getUsedCount() != null ? promo.getUsedCount() : 0;
                if (used > 0) {
                    promo.setUsedCount(used - 1);
                    promotionRepository.save(promo);
                }
            });
        }
        if (saved.getMembershipVoucherId() != null) {
            membershipVoucherRepository.findById(saved.getMembershipVoucherId()).ifPresent(voucher -> {
                if ("used".equalsIgnoreCase(voucher.getStatus())
                        && (voucher.getExpiresAt() == null || voucher.getExpiresAt().isAfter(now))) {
                    voucher.setStatus("available");
                    voucher.setUsedAt(null);
                    membershipVoucherRepository.save(voucher);
                }
            });
        }

        saveHistory(saved.getId(), oldStatus, "cancelled", actorUserId,
                notes != null ? notes : "Đơn hàng đã bị hủy");

        return saved;
    }

    public void autoAssignDriver(Order order) {
        autoAssignDriver(order, null);
    }

    public void autoAssignDriver(Order order, Long excludeDriverId) {
        if (order.getDriverId() != null || isNonDeliveryOrder(order)) {
            return;
        }

        List<Driver> candidates = driverRepository.findByStatus("available").stream()
                .filter(d -> Boolean.TRUE.equals(d.getIsActive()))
                .filter(d -> excludeDriverId == null || !excludeDriverId.equals(d.getId()))
                .sorted(Comparator
                        .comparingDouble((Driver d) -> d.getRating() != null ? d.getRating() : 5.0).reversed()
                        .thenComparingInt(d -> d.getTotalDeliveries() != null ? d.getTotalDeliveries() : 0)
                        .thenComparingLong(Driver::getId))
                .toList();

        if (candidates.isEmpty()) {
            return;
        }

        assignDriverToOrder(order, candidates.get(0), "Tự động giao tài xế #");
    }

    @Transactional
    public Optional<Order> dispatchNextWaitingOrder(Driver driver) {
        if (driver == null || !Boolean.TRUE.equals(driver.getIsActive()) || !"available".equals(driver.getStatus())) {
            return Optional.empty();
        }
        List<Order> waiting = orderRepository.findByStatusAndDriverIdIsNullOrderByCreatedAtAsc("preparing");
        for (Order candidate : waiting) {
            if (!isNonDeliveryOrder(candidate)) {
                assignDriverToOrder(candidate, driver, "Tự động điều phối đơn chờ cho tài xế #");
                return Optional.of(candidate);
            }
        }
        return Optional.empty();
    }

    private void assignDriverToOrder(Order order, Driver driver, String historyPrefix) {
        LocalDateTime now = LocalDateTime.now();

        DeliveryTrip trip = new DeliveryTrip();
        trip.setOrderId(order.getId());
        trip.setDriverId(driver.getId());
        trip.setStatus("assigned");
        trip.setStartAddress(SHOP_ADDRESS);
        trip.setEndAddress(order.getAddress());
        trip.setCreatedAt(now);
        trip.setUpdatedAt(now);
        DeliveryTrip savedTrip = deliveryTripRepository.save(trip);

        driver.setStatus("busy");
        driver.setCurrentTripId(savedTrip.getId());
        driver.setUpdatedAt(now);
        driverRepository.save(driver);

        order.setDriverId(driver.getId());
        order.setUpdatedAt(now);
        orderRepository.save(order);

        String driverLabel = driver.getName() != null && !driver.getName().isBlank()
                ? driver.getName()
                : ("Tài xế #" + driver.getId());
        saveHistory(order.getId(), order.getStatus(), order.getStatus(), driver.getId(),
                historyPrefix + driver.getId() + " - " + driverLabel);
    }

    public void saveHistory(Long orderId, String oldStatus, String newStatus, Long changedBy, String notes) {
        OrderStatusHistory h = new OrderStatusHistory();
        h.setOrderId(orderId);
        h.setOldStatus(oldStatus);
        h.setNewStatus(newStatus);
        h.setChangedBy(changedBy);
        h.setNotes(notes);
        h.setCreatedAt(LocalDateTime.now());
        historyRepository.save(h);
    }

    private void accrueCustomerLoyalty(Long userId, Double orderTotalAmount, LocalDateTime now) {
        userRepository.findById(userId).ifPresent(user -> {
            double amount = orderTotalAmount != null && orderTotalAmount > 0 ? orderTotalAmount : 0.0;
            double newTotalSpent = (user.getTotalSpent() != null ? user.getTotalSpent() : 0.0) + amount;
            int newTotalOrders = (user.getTotalOrders() != null ? user.getTotalOrders() : 0) + 1;
            long newTierId = resolveMembershipTierId(newTotalSpent, newTotalOrders);

            user.setTotalSpent(newTotalSpent);
            user.setTotalOrders(newTotalOrders);
            user.setMembershipTierId(newTierId);
            user.setUpdatedAt(now);
            userRepository.save(user);

            UserMembership membership = userMembershipRepository.findByUserId(userId).orElseGet(() -> {
                UserMembership m = new UserMembership();
                m.setUserId(userId);
                m.setTierId(1L);
                m.setCurrentPoints(0.0);
                m.setTotalOrders(0);
                m.setUpgradedAt(now);
                return m;
            });

            int earnedPoints = amount > 0 ? Math.max(1, (int) Math.floor(amount / 10000.0)) : 0;
            double currentPoints = membership.getCurrentPoints() != null ? membership.getCurrentPoints() : 0.0;
            membership.setCurrentPoints(currentPoints + earnedPoints);
            membership.setTotalOrders(newTotalOrders);
            if (!Objects.equals(membership.getTierId(), newTierId)) {
                membership.setTierId(newTierId);
                membership.setUpgradedAt(now);
            }
            userMembershipRepository.save(membership);
        });
    }

    private long resolveMembershipTierId(double totalSpent, int totalOrders) {
        List<MembershipTier> activeTiers = membershipTierRepository.findAll().stream()
                .filter(t -> Boolean.TRUE.equals(t.getIsActive()))
                .toList();

        if (!activeTiers.isEmpty()) {
            return activeTiers.stream()
                    .filter(t -> {
                        double minSpent = t.getMinTotalSpent() != null ? t.getMinTotalSpent() : 0.0;
                        int minOrders = t.getMinTotalOrders() != null ? t.getMinTotalOrders() : 0;
                        if (minSpent <= 0.0 && minOrders <= 0) {
                            return true;
                        }
                        return (minSpent > 0.0 && totalSpent >= minSpent)
                                || (minOrders > 0 && totalOrders >= minOrders);
                    })
                    .max(Comparator
                            .comparingDouble((MembershipTier t) -> t.getMinTotalSpent() != null ? t.getMinTotalSpent() : 0.0)
                            .thenComparingInt(t -> t.getMinTotalOrders() != null ? t.getMinTotalOrders() : 0)
                            .thenComparingLong(MembershipTier::getId))
                    .map(MembershipTier::getId)
                    .orElseGet(() -> activeTiers.stream()
                            .mapToLong(MembershipTier::getId)
                            .min()
                            .orElse(1L));
        }

        if (totalSpent >= 3_000_000.0 || totalOrders >= 30) {
            return 4L;
        }
        if (totalSpent >= 1_500_000.0 || totalOrders >= 15) {
            return 3L;
        }
        if (totalSpent >= 500_000.0 || totalOrders >= 5) {
            return 2L;
        }
        return 1L;
    }

    public static boolean isTripActive(String status) {
        return "assigned".equals(status) || "accepted".equals(status) || "picked_up".equals(status);
    }

    public static boolean isNonDeliveryOrder(Order order) {
        if (order == null || order.getOrderType() == null) {
            return false;
        }
        String type = order.getOrderType().trim().toLowerCase();
        return "pickup".equals(type) || "takeaway".equals(type) || "dine-in".equals(type) || "dine_in".equals(type);
    }

    private void releaseTableForOrder(Order order, LocalDateTime now) {
        Set<Long> handledTableIds = new LinkedHashSet<>();
        if (order.getTableId() != null) {
            diningTableRepository.findById(order.getTableId()).ifPresent(table -> {
                if (table.getCurrentOrderId() == null || Objects.equals(table.getCurrentOrderId(), order.getId())) {
                    table.setStatus("available");
                    table.setCurrentOrderId(null);
                    table.setUpdatedAt(now);
                    diningTableRepository.save(table);
                }
                handledTableIds.add(table.getId());
            });
        }
        if (order.getId() != null) {
            diningTableRepository.findByCurrentOrderId(order.getId()).ifPresent(table -> {
                if (!handledTableIds.contains(table.getId())) {
                    table.setStatus("available");
                    table.setCurrentOrderId(null);
                    table.setUpdatedAt(now);
                    diningTableRepository.save(table);
                }
            });
        }
    }
}
