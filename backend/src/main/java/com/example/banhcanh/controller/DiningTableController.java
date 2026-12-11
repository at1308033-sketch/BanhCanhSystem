package com.example.banhcanh.controller;

import com.example.banhcanh.model.*;
import com.example.banhcanh.repository.*;
import com.example.banhcanh.security.AuthenticatedUser;
import com.example.banhcanh.service.OrderLifecycleService;
import com.example.banhcanh.util.CodeFormatUtil;
import lombok.Data;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/tables")
public class DiningTableController {

    public static final Set<String> VALID_TABLE_STATUSES = Set.of(
            "available", "occupied", "reserved", "cleaning");

    private static final Set<String> VALID_CHECKOUT_METHODS = Set.of(
            "cod", "cash", "momo");

    @Autowired
    private DiningTableRepository diningTableRepository;

    @Autowired
    private OrderRepository orderRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private InvoiceRepository invoiceRepository;

    @Autowired
    private InvoiceDetailRepository invoiceDetailRepository;

    @Autowired
    private PaymentTransactionRepository paymentTransactionRepository;

    @Autowired
    private OrderLifecycleService orderLifecycleService;

    @Data
    public static class TableOrderRequest {
        private String customerName;
        private String phone;
        private String paymentMethod;
        private String notes;
        private List<OrderItem> items;
    }

    @GetMapping
    public List<DiningTable> getAllTables() {
        return diningTableRepository.findAllByOrderByTableNumberAsc();
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getTableById(@PathVariable String id) {
        Long longId = parseId(id);
        if (longId == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "ID bàn không hợp lệ: '" + id + "' phải là số"));
        }
        return diningTableRepository.findById(longId)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/{id}/current-order")
    public ResponseEntity<?> getCurrentOrder(@PathVariable String id) {
        Long longId = parseId(id);
        if (longId == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "ID bàn không hợp lệ: '" + id + "' phải là số"));
        }
        DiningTable table = diningTableRepository.findById(longId).orElse(null);
        if (table == null) {
            return ResponseEntity.notFound().build();
        }
        if (table.getCurrentOrderId() == null) {
            return ResponseEntity.status(404).body(Map.of(
                    "error", "Bàn " + table.getTableNumber() + " hiện chưa có đơn hàng đang phục vụ"));
        }
        return orderRepository.findById(table.getCurrentOrderId())
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElse(ResponseEntity.status(404).body(Map.of(
                        "error", "Không tìm thấy đơn hàng hiện tại của bàn " + table.getTableNumber())));
    }

    @PostMapping
    public ResponseEntity<?> createTable(@RequestBody DiningTable table) {
        if (table.getTableNumber() == null || table.getTableNumber().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Số bàn không được để trống"));
        }
        String normalizedNumber = table.getTableNumber().trim().toUpperCase();
        if (diningTableRepository.findByTableNumberIgnoreCase(normalizedNumber).isPresent()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Số bàn '" + normalizedNumber + "' đã tồn tại"));
        }

        int capacity = table.getCapacity() != null ? table.getCapacity() : 4;
        if (capacity <= 0) {
            return ResponseEntity.badRequest().body(Map.of("error", "Sức chứa của bàn phải lớn hơn 0"));
        }

        String status = (table.getStatus() == null || table.getStatus().isBlank())
                ? "available"
                : table.getStatus().trim().toLowerCase();
        if (!VALID_TABLE_STATUSES.contains(status)) {
            return ResponseEntity.badRequest().body(Map.of("error", "Trạng thái bàn không hợp lệ: " + status));
        }

        LocalDateTime now = LocalDateTime.now();
        DiningTable newTable = new DiningTable();
        newTable.setTableNumber(normalizedNumber);
        newTable.setCapacity(capacity);
        newTable.setPosition(table.getPosition() != null ? table.getPosition().trim() : null);
        newTable.setStatus(status);
        newTable.setCurrentOrderId(null);
        newTable.setIsActive(table.getIsActive() != null ? table.getIsActive() : true);
        newTable.setCreatedAt(now);
        newTable.setUpdatedAt(now);

        return ResponseEntity.ok(diningTableRepository.save(newTable));
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> updateTable(@PathVariable String id, @RequestBody DiningTable payload) {
        Long longId = parseId(id);
        if (longId == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "ID bàn không hợp lệ: '" + id + "' phải là số"));
        }
        DiningTable existing = diningTableRepository.findById(longId).orElse(null);
        if (existing == null) {
            return ResponseEntity.notFound().build();
        }

        if (payload.getTableNumber() != null && !payload.getTableNumber().isBlank()) {
            String normalizedNumber = payload.getTableNumber().trim().toUpperCase();
            Optional<DiningTable> duplicate = diningTableRepository.findByTableNumberIgnoreCase(normalizedNumber);
            if (duplicate.isPresent() && !duplicate.get().getId().equals(existing.getId())) {
                return ResponseEntity.badRequest().body(Map.of("error", "Số bàn '" + normalizedNumber + "' đã tồn tại"));
            }
            existing.setTableNumber(normalizedNumber);
        }

        if (payload.getCapacity() != null) {
            if (payload.getCapacity() <= 0) {
                return ResponseEntity.badRequest().body(Map.of("error", "Sức chứa của bàn phải lớn hơn 0"));
            }
            existing.setCapacity(payload.getCapacity());
        }

        if (payload.getPosition() != null) {
            existing.setPosition(payload.getPosition().trim());
        }

        if (payload.getStatus() != null && !payload.getStatus().isBlank()) {
            String normalizedStatus = payload.getStatus().trim().toLowerCase();
            if (!VALID_TABLE_STATUSES.contains(normalizedStatus)) {
                return ResponseEntity.badRequest().body(Map.of("error", "Trạng thái bàn không hợp lệ: " + normalizedStatus));
            }
            existing.setStatus(normalizedStatus);
            if ("available".equals(normalizedStatus) || "cleaning".equals(normalizedStatus)) {
                existing.setCurrentOrderId(null);
            }
        }

        if (payload.getIsActive() != null) {
            existing.setIsActive(payload.getIsActive());
        }

        existing.setUpdatedAt(LocalDateTime.now());
        return ResponseEntity.ok(diningTableRepository.save(existing));
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<?> updateTableStatus(@PathVariable String id, @RequestParam String status) {
        Long longId = parseId(id);
        if (longId == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "ID bàn không hợp lệ: '" + id + "' phải là số"));
        }
        String normalizedStatus = status != null ? status.trim().toLowerCase() : "";
        if (!VALID_TABLE_STATUSES.contains(normalizedStatus)) {
            return ResponseEntity.badRequest().body(Map.of("error", "Trạng thái bàn không hợp lệ: " + status));
        }
        DiningTable table = diningTableRepository.findById(longId).orElse(null);
        if (table == null) {
            return ResponseEntity.notFound().build();
        }
        table.setStatus(normalizedStatus);
        if ("available".equals(normalizedStatus) || "cleaning".equals(normalizedStatus)) {
            table.setCurrentOrderId(null);
        }
        table.setUpdatedAt(LocalDateTime.now());
        return ResponseEntity.ok(diningTableRepository.save(table));
    }

    @Transactional
    @PostMapping("/{id}/order")
    public ResponseEntity<?> createOrAppendTableOrder(@PathVariable String id,
                                                      @RequestBody TableOrderRequest request,
                                                      @AuthenticationPrincipal AuthenticatedUser principal) {
        Long longId = parseId(id);
        if (longId == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "ID bàn không hợp lệ: '" + id + "' phải là số"));
        }
        DiningTable table = diningTableRepository.findById(longId).orElse(null);
        if (table == null) {
            return ResponseEntity.notFound().build();
        }
        if (Boolean.FALSE.equals(table.getIsActive())) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Bàn " + table.getTableNumber() + " hiện không hoạt động"));
        }
        if (request == null || request.getItems() == null || request.getItems().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Đơn hàng phải có ít nhất một món ăn"));
        }

        List<OrderItem> validatedItems = new ArrayList<>();
        double addedSubtotal = 0.0;
        for (OrderItem rawItem : request.getItems()) {
            if (rawItem.getQuantity() == null || rawItem.getQuantity() <= 0) {
                return ResponseEntity.badRequest().body(Map.of("error", "Số lượng món ăn phải lớn hơn 0"));
            }

            OrderItem item = new OrderItem();
            item.setProductId(rawItem.getProductId());
            item.setProductName(rawItem.getProductName());
            item.setQuantity(rawItem.getQuantity());
            item.setPrice(rawItem.getPrice());
            item.setOptionsText(rawItem.getOptionsText());
            item.setNoodleType(rawItem.getNoodleType());
            item.setNotes(rawItem.getNotes());

            if (item.getProductId() != null) {
                Product product = productRepository.findById(item.getProductId()).orElse(null);
                if (product != null) {
                    if (Boolean.FALSE.equals(product.getIsAvailable())) {
                        return ResponseEntity.badRequest().body(Map.of(
                                "error", "Món '" + product.getName() + "' hiện đã hết hàng"));
                    }
                    if (item.getProductName() == null || item.getProductName().isBlank()) {
                        item.setProductName(product.getName());
                    }
                    if (item.getPrice() == null) {
                        item.setPrice(product.getPrice());
                    }
                }
            }

            if (item.getProductName() == null || item.getProductName().isBlank()) {
                return ResponseEntity.badRequest().body(Map.of("error", "Tên món ăn không được để trống"));
            }
            if (item.getPrice() == null || item.getPrice() < 0) {
                return ResponseEntity.badRequest().body(Map.of("error", "Đơn giá món ăn không hợp lệ"));
            }
            double itemSub = (rawItem.getSubtotal() != null && rawItem.getSubtotal() > 0)
                    ? rawItem.getSubtotal()
                    : (item.getPrice() * item.getQuantity());
            item.setSubtotal(itemSub);
            addedSubtotal += itemSub;
            validatedItems.add(item);
        }

        LocalDateTime now = LocalDateTime.now();
        Long actorId = principal != null ? principal.userId() : 0L;

        // Case B: Table is already occupied with an active order -> append items ("Gọi thêm món")
        if ("occupied".equalsIgnoreCase(table.getStatus()) && table.getCurrentOrderId() != null) {
            Order existingOrder = orderRepository.findById(table.getCurrentOrderId()).orElse(null);
            if (existingOrder != null
                    && !"completed".equals(existingOrder.getStatus())
                    && !"cancelled".equals(existingOrder.getStatus())) {
                if (existingOrder.getItems() == null) {
                    existingOrder.setItems(new ArrayList<>());
                }
                existingOrder.getItems().addAll(validatedItems);

                double newSubtotal = existingOrder.getItems().stream()
                        .mapToDouble(i -> i.getSubtotal() != null ? i.getSubtotal() : 0.0)
                        .sum();
                double shipping = existingOrder.getShippingFee() != null ? existingOrder.getShippingFee() : 0.0;
                double discount = existingOrder.getDiscountAmount() != null ? existingOrder.getDiscountAmount() : 0.0;
                double membershipDiscount = existingOrder.getMembershipDiscount() != null
                        ? existingOrder.getMembershipDiscount() : 0.0;
                double newTotal = Math.max(0.0, newSubtotal + shipping - discount - membershipDiscount);

                existingOrder.setSubtotal(newSubtotal);
                existingOrder.setTotalAmount(newTotal);
                existingOrder.setDeliveryProgress(25);
                existingOrder.setDeliveryStage("Bếp đang nấu món gọi thêm cho bàn " + table.getTableNumber());
                if (request.getNotes() != null && !request.getNotes().isBlank()) {
                    String currentNotes = existingOrder.getNotes();
                    existingOrder.setNotes(currentNotes == null || currentNotes.isBlank()
                            ? request.getNotes().trim()
                            : currentNotes + " | " + request.getNotes().trim());
                }
                existingOrder.setUpdatedAt(now);
                Order savedOrder = orderRepository.save(existingOrder);

                // Update linked invoice & append invoice details
                List<Invoice> invoices = invoiceRepository.findByOrderId(savedOrder.getId());
                Invoice activeInvoice = invoices.stream()
                        .filter(inv -> !"cancelled".equals(inv.getStatus()))
                        .findFirst()
                        .orElse(null);
                if (activeInvoice != null) {
                    activeInvoice.setSubtotal(newSubtotal);
                    activeInvoice.setTotalAmount(newTotal);
                    invoiceRepository.save(activeInvoice);
                    saveInvoiceDetails(activeInvoice.getId(), validatedItems);
                } else {
                    Invoice createdInvoice = createInvoiceForOrder(savedOrder, now);
                    saveInvoiceDetails(createdInvoice.getId(), savedOrder.getItems());
                }

                // Update linked payment transaction amount
                for (PaymentTransaction txn : paymentTransactionRepository.findByOrderId(savedOrder.getId())) {
                    if (!"cancelled".equals(txn.getStatus())) {
                        txn.setAmount(newTotal);
                        paymentTransactionRepository.save(txn);
                    }
                }

                orderLifecycleService.saveHistory(savedOrder.getId(), savedOrder.getStatus(), savedOrder.getStatus(),
                        actorId, "Gọi thêm món tại bàn " + table.getTableNumber());

                return ResponseEntity.ok(savedOrder);
            }
        }

        // Case A: Table has no active order -> create new dine-in order
        Order newOrder = new Order();
        newOrder.setOrderType("dine-in");
        newOrder.setTableId(table.getId());
        newOrder.setTableNumber(table.getTableNumber());
        newOrder.setCustomerName(request.getCustomerName() != null && !request.getCustomerName().isBlank()
                ? request.getCustomerName().trim()
                : "Khách bàn " + table.getTableNumber());
        newOrder.setPhone(request.getPhone() != null && !request.getPhone().isBlank()
                ? request.getPhone().trim()
                : "Tại quán");
        newOrder.setAddress("Tại bàn " + table.getTableNumber());
        newOrder.setPaymentMethod(request.getPaymentMethod() != null && !request.getPaymentMethod().isBlank()
                ? request.getPaymentMethod().trim().toLowerCase()
                : "cod");
        newOrder.setPaymentStatus("pending");
        newOrder.setStatus("preparing");
        newOrder.setSubtotal(addedSubtotal);
        newOrder.setDiscountAmount(0.0);
        newOrder.setMembershipDiscount(0.0);
        newOrder.setShippingFee(0.0);
        newOrder.setDeliveryFee(0.0);
        newOrder.setTotalAmount(addedSubtotal);
        newOrder.setDeliveryProgress(25);
        newOrder.setDeliveryStage("Bếp đang nấu món cho bàn " + table.getTableNumber());
        newOrder.setNotes(request.getNotes() != null ? request.getNotes().trim() : null);
        newOrder.setItems(new ArrayList<>(validatedItems));
        newOrder.setCreatedAt(now);
        newOrder.setUpdatedAt(now);

        Order savedOrder = orderRepository.save(newOrder);
        if (savedOrder.getRawOrderCode() == null || savedOrder.getRawOrderCode().isBlank()) {
            savedOrder.setOrderCode(CodeFormatUtil.formatOrderCode(savedOrder.getId()));
            savedOrder = orderRepository.save(savedOrder);
        }

        Invoice savedInvoice = createInvoiceForOrder(savedOrder, now);
        saveInvoiceDetails(savedInvoice.getId(), savedOrder.getItems());

        PaymentTransaction txn = new PaymentTransaction();
        txn.setOrderId(savedOrder.getId());
        txn.setTransactionCode("TXN-" + savedOrder.getId() + "-" + System.currentTimeMillis());
        txn.setPaymentMethod(savedOrder.getPaymentMethod());
        txn.setAmount(savedOrder.getTotalAmount());
        txn.setStatus(savedOrder.getPaymentStatus());
        txn.setCreatedAt(now);
        paymentTransactionRepository.save(txn);

        orderLifecycleService.saveHistory(savedOrder.getId(), null, "preparing",
                actorId, "Tạo đơn tại bàn " + table.getTableNumber());

        table.setStatus("occupied");
        table.setCurrentOrderId(savedOrder.getId());
        table.setUpdatedAt(now);
        diningTableRepository.save(table);

        return ResponseEntity.ok(savedOrder);
    }

    @Transactional
    @PutMapping("/{id}/serve")
    public ResponseEntity<?> markTableServed(@PathVariable String id,
                                             @RequestParam(defaultValue = "true") boolean served,
                                             @AuthenticationPrincipal AuthenticatedUser principal) {
        Long longId = parseId(id);
        if (longId == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "ID bàn không hợp lệ: '" + id + "' phải là số"));
        }
        DiningTable table = diningTableRepository.findById(longId).orElse(null);
        if (table == null) {
            return ResponseEntity.notFound().build();
        }
        if (!"occupied".equalsIgnoreCase(table.getStatus()) || table.getCurrentOrderId() == null) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Bàn " + table.getTableNumber() + " hiện không có đơn hàng đang phục vụ"));
        }
        Order order = orderRepository.findById(table.getCurrentOrderId()).orElse(null);
        if (order == null || "completed".equals(order.getStatus()) || "cancelled".equals(order.getStatus())) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Đơn hàng của bàn " + table.getTableNumber() + " đã kết thúc"));
        }

        LocalDateTime now = LocalDateTime.now();
        if (served) {
            order.setDeliveryProgress(80);
            order.setDeliveryStage("Đã mang món ra bàn " + table.getTableNumber() + " — chờ tính tiền");
        } else {
            order.setDeliveryProgress(25);
            order.setDeliveryStage("Bếp đang nấu món cho bàn " + table.getTableNumber());
        }
        order.setUpdatedAt(now);
        Order savedOrder = orderRepository.save(order);

        Long actorId = principal != null ? principal.userId() : 0L;
        String historyNote = served
                ? "Đã mang món ra bàn " + table.getTableNumber()
                : "Chuyển lại trạng thái bếp đang nấu tại bàn " + table.getTableNumber();
        orderLifecycleService.saveHistory(savedOrder.getId(), savedOrder.getStatus(), savedOrder.getStatus(),
                actorId, historyNote);

        return ResponseEntity.ok(Map.of(
                "message", historyNote,
                "served", served,
                "order", savedOrder,
                "table", table
        ));
    }

    @Transactional
    @PostMapping("/{id}/checkout")
    public ResponseEntity<?> checkoutTable(@PathVariable String id,
                                           @RequestParam(required = false) String paymentMethod,
                                           @AuthenticationPrincipal AuthenticatedUser principal) {
        Long longId = parseId(id);
        if (longId == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "ID bàn không hợp lệ: '" + id + "' phải là số"));
        }
        DiningTable table = diningTableRepository.findById(longId).orElse(null);
        if (table == null) {
            return ResponseEntity.notFound().build();
        }
        if (table.getCurrentOrderId() == null) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Bàn " + table.getTableNumber() + " hiện không có đơn hàng cần thanh toán"));
        }
        Order order = orderRepository.findById(table.getCurrentOrderId()).orElse(null);
        if (order == null) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Không tìm thấy đơn hàng hiện tại của bàn " + table.getTableNumber()));
        }
        if ("completed".equals(order.getStatus()) || "cancelled".equals(order.getStatus())) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Đơn hàng của bàn " + table.getTableNumber() + " đã kết thúc"));
        }

        if (paymentMethod != null && !paymentMethod.isBlank()) {
            String normalizedMethod = paymentMethod.trim().toLowerCase();
            if (!VALID_CHECKOUT_METHODS.contains(normalizedMethod)) {
                return ResponseEntity.badRequest().body(Map.of(
                        "error", "Phương thức thanh toán không hợp lệ: " + paymentMethod));
            }
            order.setPaymentMethod(normalizedMethod);
            for (Invoice inv : invoiceRepository.findByOrderId(order.getId())) {
                if (!"cancelled".equals(inv.getStatus())) {
                    inv.setPaymentMethod(normalizedMethod);
                    invoiceRepository.save(inv);
                }
            }
            for (PaymentTransaction txn : paymentTransactionRepository.findByOrderId(order.getId())) {
                if (!"cancelled".equals(txn.getStatus())) {
                    txn.setPaymentMethod(normalizedMethod);
                    paymentTransactionRepository.save(txn);
                }
            }
        }

        order.setPaymentStatus("paid");
        Long actorId = principal != null ? principal.userId() : 0L;
        Order completedOrder = orderLifecycleService.completeOrder(
                order, actorId, "Thanh toán & trả bàn " + table.getTableNumber());

        DiningTable updatedTable = diningTableRepository.findById(table.getId()).orElse(table);
        return ResponseEntity.ok(Map.of(
                "message", "Đã thanh toán & trả bàn " + updatedTable.getTableNumber(),
                "order", completedOrder,
                "table", updatedTable
        ));
    }

    @Transactional
    @PostMapping("/{id}/transfer/{targetTableId}")
    public ResponseEntity<?> transferTable(@PathVariable String id,
                                           @PathVariable String targetTableId,
                                           @AuthenticationPrincipal AuthenticatedUser principal) {
        Long sourceId = parseId(id);
        Long destId = parseId(targetTableId);
        if (sourceId == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "ID bàn nguồn không hợp lệ: '" + id + "' phải là số"));
        }
        if (destId == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "ID bàn đích không hợp lệ: '" + targetTableId + "' phải là số"));
        }
        if (sourceId.equals(destId)) {
            return ResponseEntity.badRequest().body(Map.of("error", "Bàn nguồn và bàn đích không được trùng nhau"));
        }

        DiningTable source = diningTableRepository.findById(sourceId).orElse(null);
        if (source == null) {
            return ResponseEntity.notFound().build();
        }
        DiningTable target = diningTableRepository.findById(destId).orElse(null);
        if (target == null) {
            return ResponseEntity.notFound().build();
        }

        if (!"occupied".equalsIgnoreCase(source.getStatus()) || source.getCurrentOrderId() == null) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Bàn " + source.getTableNumber() + " hiện không có khách để chuyển"));
        }
        if (Boolean.FALSE.equals(target.getIsActive())) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Bàn đích " + target.getTableNumber() + " hiện không hoạt động"));
        }
        if (!"available".equalsIgnoreCase(target.getStatus()) || target.getCurrentOrderId() != null) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Bàn đích " + target.getTableNumber() + " hiện không trống"));
        }

        Order order = orderRepository.findById(source.getCurrentOrderId()).orElse(null);
        if (order == null || "completed".equals(order.getStatus()) || "cancelled".equals(order.getStatus())) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Không tìm thấy đơn hàng đang phục vụ tại bàn " + source.getTableNumber()));
        }

        LocalDateTime now = LocalDateTime.now();
        String fromNumber = source.getTableNumber();
        String toNumber = target.getTableNumber();

        order.setTableId(target.getId());
        order.setTableNumber(toNumber);
        order.setAddress("Tại bàn " + toNumber);
        order.setDeliveryStage("Đã chuyển từ bàn " + fromNumber + " sang bàn " + toNumber);
        order.setUpdatedAt(now);
        Order savedOrder = orderRepository.save(order);

        for (Invoice inv : invoiceRepository.findByOrderId(savedOrder.getId())) {
            if (!"cancelled".equals(inv.getStatus())) {
                inv.setAddress("Tại bàn " + toNumber);
                invoiceRepository.save(inv);
            }
        }

        Long actorId = principal != null ? principal.userId() : 0L;
        orderLifecycleService.saveHistory(savedOrder.getId(), savedOrder.getStatus(), savedOrder.getStatus(),
                actorId, "Chuyển bàn từ " + fromNumber + " sang " + toNumber);

        source.setStatus("available");
        source.setCurrentOrderId(null);
        source.setUpdatedAt(now);
        DiningTable savedSource = diningTableRepository.save(source);

        target.setStatus("occupied");
        target.setCurrentOrderId(savedOrder.getId());
        target.setUpdatedAt(now);
        DiningTable savedTarget = diningTableRepository.save(target);

        return ResponseEntity.ok(Map.of(
                "message", "Đã chuyển từ bàn " + fromNumber + " sang bàn " + toNumber,
                "fromTable", savedSource,
                "toTable", savedTarget,
                "order", savedOrder
        ));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteTable(@PathVariable String id) {
        Long longId = parseId(id);
        if (longId == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "ID bàn không hợp lệ: '" + id + "' phải là số"));
        }
        DiningTable table = diningTableRepository.findById(longId).orElse(null);
        if (table == null) {
            return ResponseEntity.notFound().build();
        }
        if ("occupied".equalsIgnoreCase(table.getStatus()) || table.getCurrentOrderId() != null) {
            return ResponseEntity.badRequest().body(Map.of(
                    "error", "Không thể xóa bàn " + table.getTableNumber() + " vì đang có khách phục vụ"));
        }
        diningTableRepository.delete(table);
        return ResponseEntity.ok(Map.of("message", "Đã xóa bàn " + table.getTableNumber()));
    }

    private Long parseId(String raw) {
        try {
            return Long.parseLong(raw);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private Invoice createInvoiceForOrder(Order order, LocalDateTime now) {
        Invoice invoice = new Invoice();
        invoice.setOrderId(order.getId());
        invoice.setInvoiceNumber("INV-" + order.getId() + "-" + System.currentTimeMillis());
        invoice.setTotalAmount(order.getTotalAmount());
        invoice.setCustomerName(order.getCustomerName());
        invoice.setCustomerPhone(order.getPhone());
        invoice.setAddress(order.getAddress());
        invoice.setPaymentMethod(order.getPaymentMethod());
        invoice.setSubtotal(order.getSubtotal());
        invoice.setDiscountAmount(order.getDiscountAmount());
        invoice.setMembershipDiscount(order.getMembershipDiscount());
        invoice.setShippingFee(order.getShippingFee());
        invoice.setDeliveryFee(order.getDeliveryFee());
        invoice.setTaxAmount(0.0);
        invoice.setStatus("pending");
        invoice.setIssuedAt(now);
        invoice.setCreatedAt(now);
        return invoiceRepository.save(invoice);
    }

    private void saveInvoiceDetails(Long invoiceId, List<OrderItem> items) {
        if (items == null) {
            return;
        }
        for (OrderItem item : items) {
            InvoiceDetail detail = new InvoiceDetail();
            detail.setInvoiceId(invoiceId);
            detail.setProductName(item.getProductName());
            detail.setQuantity(item.getQuantity());
            detail.setUnitPrice(item.getPrice());
            detail.setTotalPrice(item.getSubtotal());
            invoiceDetailRepository.save(detail);
        }
    }
}
