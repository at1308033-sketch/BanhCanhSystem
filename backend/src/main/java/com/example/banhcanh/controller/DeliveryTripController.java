package com.example.banhcanh.controller;

import com.example.banhcanh.model.DeliveryTrip;
import com.example.banhcanh.model.Order;
import com.example.banhcanh.repository.DeliveryTripRepository;
import com.example.banhcanh.repository.DriverRepository;
import com.example.banhcanh.repository.OrderRepository;
import com.example.banhcanh.security.AuthenticatedUser;
import com.example.banhcanh.service.OrderLifecycleService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/delivery-trips")
public class DeliveryTripController {

    @Autowired
    private DeliveryTripRepository repo;

    @Autowired
    private DriverRepository driverRepository;

    @Autowired
    private OrderRepository orderRepository;

    @Autowired
    private OrderLifecycleService orderLifecycleService;

    @GetMapping
    public List<DeliveryTrip> getAll() {
        return repo.findAll();
    }

    @GetMapping("/driver/{driverId}")
    public ResponseEntity<?> getByDriver(@PathVariable String driverId,
                                         @AuthenticationPrincipal AuthenticatedUser principal) {
        if (principal == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Yêu cầu đăng nhập"));
        }
        Long longId;
        try { longId = Long.parseLong(driverId); }
        catch (NumberFormatException e) { return ResponseEntity.badRequest().body(Map.of("error", "ID không hợp lệ")); }
        if (!principal.isAdmin() && !isDriverOwner(longId, principal)) {
            return ResponseEntity.status(403).body(Map.of("error", "Bạn không có quyền xem chuyến giao của tài xế này"));
        }
        return ResponseEntity.ok(repo.findByDriverIdOrderByCreatedAtDesc(longId));
    }

    @GetMapping("/order/{orderId}")
    public ResponseEntity<?> getByOrder(@PathVariable String orderId,
                                        @AuthenticationPrincipal AuthenticatedUser principal) {
        if (principal == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Yêu cầu đăng nhập"));
        }
        Long longId;
        try { longId = Long.parseLong(orderId); }
        catch (NumberFormatException e) { return ResponseEntity.badRequest().body(Map.of("error", "ID không hợp lệ")); }
        Order order = orderRepository.findById(longId).orElse(null);
        if (order == null) {
            return ResponseEntity.notFound().build();
        }
        boolean isOwner = order.getUserId() != null && order.getUserId().equals(principal.userId());
        boolean isAssigned = order.getDriverId() != null && isDriverOwner(order.getDriverId(), principal);
        if (!principal.isAdmin() && !isOwner && !isAssigned) {
            return ResponseEntity.status(403).body(Map.of("error", "Bạn không có quyền xem chuyến giao của đơn hàng này"));
        }
        return ResponseEntity.ok(repo.findByOrderId(longId));
    }

    private boolean isDriverOwner(Long driverId, AuthenticatedUser principal) {
        if (driverId == null || principal == null) return false;
        return driverRepository.findById(driverId)
                .map(d -> principal.userId().equals(d.getUserId()))
                .orElse(false);
    }

    @PostMapping
    public ResponseEntity<?> create(@RequestBody Map<String, Object> body) {
        try {
            Long orderId = Long.valueOf(body.get("orderId").toString());
            Long driverId = Long.valueOf(body.get("driverId").toString());

            boolean hasActiveTrip = repo.findByOrderId(orderId).stream()
                    .anyMatch(t -> !"cancelled".equals(t.getStatus()));
            if (hasActiveTrip) {
                return ResponseEntity.badRequest().body(Map.of("error", "Đơn hàng đã có chuyến giao"));
            }

            Order order = orderRepository.findById(orderId).orElse(null);
            LocalDateTime now = LocalDateTime.now();

            DeliveryTrip trip = new DeliveryTrip();
            trip.setOrderId(orderId);
            trip.setDriverId(driverId);
            trip.setStatus("assigned");
            String startAddr = body.get("startAddress") != null && !body.get("startAddress").toString().isBlank()
                    ? body.get("startAddress").toString()
                    : OrderLifecycleService.SHOP_ADDRESS;
            String endAddr = body.get("endAddress") != null && !body.get("endAddress").toString().isBlank()
                    ? body.get("endAddress").toString()
                    : (order != null ? order.getAddress() : null);
            trip.setStartAddress(startAddr);
            trip.setEndAddress(endAddr);
            trip.setCreatedAt(now);
            trip.setUpdatedAt(now);

            return ResponseEntity.ok(repo.save(trip));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @Transactional
    @PutMapping("/{id}/status")
    public ResponseEntity<?> updateStatus(@PathVariable String id,
                                          @RequestParam String status,
                                          @RequestParam(required = false) Double lat,
                                          @RequestParam(required = false) Double lng,
                                          @AuthenticationPrincipal AuthenticatedUser principal) {
        Long longId;
        try { longId = Long.parseLong(id); }
        catch (NumberFormatException e) { return ResponseEntity.badRequest().body(Map.of("error", "ID không hợp lệ")); }
        if (!OrderLifecycleService.VALID_TRIP_STATUSES.contains(status)) {
            return ResponseEntity.badRequest().body(Map.of("error", "Trạng thái chuyến giao không hợp lệ: " + status));
        }
        return repo.findById(longId).<ResponseEntity<?>>map(trip -> {
            if (!canModifyTrip(trip, principal)) {
                return ResponseEntity.status(403).body(Map.of("error", "Bạn không có quyền cập nhật chuyến giao này"));
            }

            String transitionError = orderLifecycleService.validateTripTransition(trip.getStatus(), status);
            if (transitionError != null) {
                return ResponseEntity.badRequest().body(Map.of("error", transitionError));
            }

            LocalDateTime now = LocalDateTime.now();
            boolean statusChanged = !status.equals(trip.getStatus());

            if (lat != null && lng != null) {
                trip.setCurrentLat(lat);
                trip.setCurrentLng(lng);
                syncDriverLocation(trip.getDriverId(), lat, lng, now);
            }

            if (!statusChanged) {
                trip.setUpdatedAt(now);
                return ResponseEntity.ok(repo.save(trip));
            }

            trip.setStatus(status);
            trip.setUpdatedAt(now);

            switch (status) {
                case "accepted" -> trip.setAcceptedAt(now);
                case "picked_up" -> trip.setPickedUpAt(now);
                case "delivered" -> trip.setDeliveredAt(now);
            }

            DeliveryTrip savedTrip = repo.save(trip);
            Long actorId = principal != null ? principal.userId() : 0L;

            switch (status) {
                case "accepted" -> orderRepository.findById(trip.getOrderId()).ifPresent(order -> {
                    int current = order.getDeliveryProgress() != null ? order.getDeliveryProgress() : 0;
                    order.setDeliveryProgress(Math.max(current, 35));
                    order.setDeliveryStage("Tài xế đã nhận đơn, đang đến quán lấy món");
                    order.setUpdatedAt(now);
                    orderRepository.save(order);
                    orderLifecycleService.saveHistory(order.getId(), order.getStatus(), order.getStatus(),
                            actorId, "Tài xế đã nhận chuyến giao #" + savedTrip.getId());
                });
                case "picked_up" -> orderRepository.findById(trip.getOrderId()).ifPresent(order -> {
                    if (!"completed".equals(order.getStatus()) && !"cancelled".equals(order.getStatus())) {
                        String oldOrderStatus = order.getStatus();
                        int current = order.getDeliveryProgress() != null ? order.getDeliveryProgress() : 0;
                        order.setStatus("shipping");
                        order.setDeliveryProgress(Math.max(current, 65));
                        order.setDeliveryStage("Tài xế đã lấy món nóng hổi, đang trên đường giao");
                        order.setUpdatedAt(now);
                        orderRepository.save(order);
                        orderLifecycleService.saveHistory(order.getId(), oldOrderStatus, "shipping",
                                actorId, "Tài xế đã lấy món nóng hổi, đang trên đường giao");
                    }
                });
                case "delivered" -> {
                    Order order = orderRepository.findById(trip.getOrderId()).orElse(null);
                    if (order != null) {
                        orderLifecycleService.completeOrder(
                                order, actorId,
                                "Tài xế giao hàng thành công (chuyến #" + savedTrip.getId() + ")",
                                trip.getDriverId());
                    } else if (trip.getDriverId() != null) {
                        driverRepository.findById(trip.getDriverId()).ifPresent(driver -> {
                            driver.setStatus("available");
                            driver.setCurrentTripId(null);
                            int count = driver.getTotalDeliveries() != null ? driver.getTotalDeliveries() : 0;
                            driver.setTotalDeliveries(count + 1);
                            driver.setUpdatedAt(now);
                            driverRepository.save(driver);
                        });
                    }
                }
                case "cancelled" -> {
                    Long cancelledDriverId = trip.getDriverId();
                    if (cancelledDriverId != null) {
                        driverRepository.findById(cancelledDriverId).ifPresent(driver -> {
                            driver.setStatus("available");
                            driver.setCurrentTripId(null);
                            driver.setUpdatedAt(now);
                            driverRepository.save(driver);
                        });
                    }
                    orderRepository.findById(trip.getOrderId()).ifPresent(order -> {
                        String oldOrderStatus = order.getStatus();
                        if ("pending".equals(oldOrderStatus) || "preparing".equals(oldOrderStatus)) {
                            order.setDriverId(null);
                            order.setDeliveryStage("Tài xế hủy chuyến, đơn chờ điều phối tài xế khác");
                            order.setUpdatedAt(now);
                            orderRepository.save(order);
                            orderLifecycleService.saveHistory(order.getId(), oldOrderStatus, oldOrderStatus,
                                    actorId, "Tài xế hủy chuyến, đơn chờ điều phối tài xế khác");
                        } else if ("shipping".equals(oldOrderStatus)) {
                            // BR-004: Prevent order getting stuck in shipping when driver cancels after pickup
                            order.setStatus("preparing");
                            order.setDriverId(null);
                            order.setDeliveryProgress(25);
                            order.setDeliveryStage("Tài xế hủy chuyến khi đang giao, đang điều phối tài xế khác");
                            order.setUpdatedAt(now);
                            Order returnedOrder = orderRepository.save(order);
                            orderLifecycleService.saveHistory(returnedOrder.getId(), oldOrderStatus, "preparing",
                                    actorId, "Tài xế hủy chuyến khi đang giao, trả về hàng chờ điều phối lại");
                            orderLifecycleService.autoAssignDriver(returnedOrder, cancelledDriverId);
                        }
                    });
                }
            }

            return ResponseEntity.ok(savedTrip);
        }).orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/{id}/location")
    public ResponseEntity<?> updateLocation(@PathVariable String id,
                                            @RequestParam Double lat,
                                            @RequestParam Double lng,
                                            @AuthenticationPrincipal AuthenticatedUser principal) {
        Long longId;
        try { longId = Long.parseLong(id); }
        catch (NumberFormatException e) { return ResponseEntity.badRequest().body(Map.of("error", "ID không hợp lệ")); }
        return repo.findById(longId).<ResponseEntity<?>>map(trip -> {
            if (!canModifyTrip(trip, principal)) {
                return ResponseEntity.status(403).body(Map.of("error", "Bạn không có quyền cập nhật vị trí chuyến giao này"));
            }
            LocalDateTime now = LocalDateTime.now();
            trip.setCurrentLat(lat);
            trip.setCurrentLng(lng);
            trip.setUpdatedAt(now);
            DeliveryTrip saved = repo.save(trip);
            syncDriverLocation(trip.getDriverId(), lat, lng, now);
            return ResponseEntity.ok(saved);
        }).orElse(ResponseEntity.notFound().build());
    }

    private void syncDriverLocation(Long driverId, Double lat, Double lng, LocalDateTime now) {
        if (driverId == null) return;
        driverRepository.findById(driverId).ifPresent(driver -> {
            driver.setCurrentLat(lat);
            driver.setCurrentLng(lng);
            driver.setLastLocationUpdate(now);
            driverRepository.save(driver);
        });
    }

    private boolean canModifyTrip(DeliveryTrip trip, AuthenticatedUser principal) {
        if (principal == null) {
            return false;
        }
        if (principal.isAdmin()) {
            return true;
        }
        if (trip.getDriverId() == null) {
            return false;
        }
        return driverRepository.findById(trip.getDriverId())
                .map(driver -> principal.userId().equals(driver.getUserId()))
                .orElse(false);
    }
}
