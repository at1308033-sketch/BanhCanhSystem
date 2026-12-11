package com.example.banhcanh.controller;

import com.example.banhcanh.model.ChatMessage;
import com.example.banhcanh.model.Order;
import com.example.banhcanh.repository.ChatMessageRepository;
import com.example.banhcanh.repository.DriverRepository;
import com.example.banhcanh.repository.OrderRepository;
import com.example.banhcanh.security.AuthenticatedUser;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.Map;

@RestController
@RequestMapping("/api/chat")
public class ChatController {

    @Autowired
    private ChatMessageRepository repo;

    @Autowired
    private OrderRepository orderRepository;

    @Autowired
    private DriverRepository driverRepository;

    @GetMapping("/{orderId}")
    public ResponseEntity<?> getMessages(@PathVariable Long orderId,
                                         @AuthenticationPrincipal AuthenticatedUser principal) {
        if (principal == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Yêu cầu đăng nhập"));
        }
        return orderRepository.findById(orderId).<ResponseEntity<?>>map(order -> {
            if (!canAccessOrder(order, principal)) {
                return ResponseEntity.status(403).body(Map.of("error", "Bạn không có quyền xem tin nhắn của đơn hàng này"));
            }
            return ResponseEntity.ok(repo.findByOrderIdOrderByCreatedAtAsc(orderId));
        }).orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/{orderId}")
    public ResponseEntity<?> sendMessage(@PathVariable Long orderId,
                                         @RequestBody Map<String, String> body,
                                         @AuthenticationPrincipal AuthenticatedUser principal) {
        if (principal == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Yêu cầu đăng nhập"));
        }
        String text = body != null ? body.get("text") : null;
        if (text == null || text.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Nội dung tin nhắn không được để trống"));
        }
        if (text.trim().length() > 1000) {
            return ResponseEntity.badRequest().body(Map.of("error", "Nội dung tin nhắn tối đa 1000 ký tự"));
        }
        return orderRepository.findById(orderId).<ResponseEntity<?>>map(order -> {
            if (!canAccessOrder(order, principal)) {
                return ResponseEntity.status(403).body(Map.of("error", "Bạn không có quyền gửi tin nhắn cho đơn hàng này"));
            }
            String orderType = order.getOrderType() != null ? order.getOrderType().trim().toLowerCase() : "delivery";
            if (!principal.isAdmin() && ("dine-in".equals(orderType) || "dine_in".equals(orderType))) {
                return ResponseEntity.status(403).body(Map.of("error", "Đơn ăn tại bàn được nhân viên hỗ trợ trực tiếp tại bàn"));
            }
            if ("completed".equals(order.getStatus()) || "cancelled".equals(order.getStatus())) {
                return ResponseEntity.badRequest().body(Map.of("error", "Đơn hàng đã kết thúc, không thể gửi thêm tin nhắn"));
            }
            String sender;
            if (principal.isAdmin()) {
                sender = "admin";
            } else if (isAssignedDriver(order, principal)) {
                sender = "driver";
            } else {
                sender = "customer";
            }
            ChatMessage msg = new ChatMessage();
            msg.setOrderId(orderId);
            msg.setSender(sender);
            msg.setText(text.trim());
            msg.setCreatedAt(LocalDateTime.now());
            return ResponseEntity.ok(repo.save(msg));
        }).orElse(ResponseEntity.notFound().build());
    }

    private boolean isAssignedDriver(Order order, AuthenticatedUser principal) {
        if (order.getDriverId() == null) {
            return false;
        }
        return driverRepository.findById(order.getDriverId())
                .map(d -> principal.userId().equals(d.getUserId()))
                .orElse(false);
    }

    private boolean canAccessOrder(Order order, AuthenticatedUser principal) {
        if (principal.isAdmin()) {
            return true;
        }
        if (order.getUserId() != null && order.getUserId().equals(principal.userId())) {
            return true;
        }
        return isAssignedDriver(order, principal);
    }
}
