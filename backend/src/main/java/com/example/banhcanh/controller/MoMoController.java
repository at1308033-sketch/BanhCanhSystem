package com.example.banhcanh.controller;

import com.example.banhcanh.model.Order;
import com.example.banhcanh.model.PaymentTransaction;
import com.example.banhcanh.repository.OrderRepository;
import com.example.banhcanh.repository.PaymentTransactionRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/payments")
public class MoMoController {

    @Autowired
    private PaymentTransactionRepository paymentTransactionRepository;

    @Autowired
    private OrderRepository orderRepository;

    @Value("${momo.partner-code:MOMO}")
    private String partnerCode;

    @Value("${momo.access-key:}")
    private String accessKey;

    @Value("${momo.secret-key:}")
    private String secretKey;

    @Value("${momo.endpoint:https://test-payment.momo.vn/v2/gateway/api/create}")
    private String momoEndpoint;

    @Value("${momo.redirect-url:}")
    private String redirectUrlConfig;

    @Value("${momo.ipn-url:}")
    private String ipnUrlConfig;

    @Value("${app.base-url:http://localhost:8080}")
    private String baseUrl;

    @Value("${app.frontend-url:http://localhost:3000}")
    private String frontendUrl;

    @Value("${momo.allow-mock:false}")
    private boolean allowMock;

    @Transactional
    @PostMapping("/momo/create")
    public ResponseEntity<?> createMoMoPayment(@RequestBody Map<String, Object> body) {
        try {
            if (body == null || body.get("orderId") == null) {
                return ResponseEntity.badRequest().body(Map.of("error", "orderId là bắt buộc"));
            }
            Long orderId = Long.valueOf(body.get("orderId").toString());
            Order order = orderRepository.findById(orderId).orElse(null);
            if (order == null) {
                return ResponseEntity.status(404).body(Map.of("error", "Không tìm thấy đơn hàng #" + orderId));
            }
            if ("cancelled".equalsIgnoreCase(order.getStatus())) {
                return ResponseEntity.badRequest().body(Map.of("error", "Đơn hàng đã bị hủy, không thể thanh toán"));
            }
            if ("paid".equalsIgnoreCase(order.getPaymentStatus())) {
                return ResponseEntity.badRequest().body(Map.of("error", "Đơn hàng này đã được thanh toán"));
            }

            // BR-002: Authoritative amount from Order in DB (never trust client-supplied amount)
            double amount = order.getTotalAmount() != null ? Math.max(0.0, order.getTotalAmount()) : 0.0;
            String orderInfo = body.getOrDefault("orderInfo", "Thanh toan don hang #" + orderId).toString();

            boolean hasSecret = secretKey != null && !secretKey.isBlank();
            if (!hasSecret && !allowMock) {
                return ResponseEntity.status(503).body(Map.of("error", "Cổng thanh toán MoMo chưa được cấu hình"));
            }

            String requestId = UUID.randomUUID().toString();
            String orderCode = "MOMO_" + orderId + "_" + System.currentTimeMillis();

            String callbackBase = (redirectUrlConfig != null && !redirectUrlConfig.isBlank())
                    ? redirectUrlConfig
                    : baseUrl + "/api/payments/momo/callback";
            String returnUrl = callbackBase + (callbackBase.contains("?") ? "&" : "?") + "orderId=" + orderId;
            String notifyUrl = (ipnUrlConfig != null && !ipnUrlConfig.isBlank())
                    ? ipnUrlConfig
                    : baseUrl + "/api/payments/momo/ipn";

            String rawSignature = "accessKey=" + accessKey +
                    "&amount=" + String.format("%.0f", amount) +
                    "&extraData=" +
                    "&ipnUrl=" + notifyUrl +
                    "&orderId=" + orderCode +
                    "&orderInfo=" + orderInfo +
                    "&partnerCode=" + partnerCode +
                    "&redirectUrl=" + returnUrl +
                    "&requestId=" + requestId +
                    "&requestType=captureWallet";

            String signature = hasSecret
                    ? hmacSha256(secretKey, rawSignature)
                    : "mock_signature_" + UUID.randomUUID().toString().substring(0, 8);

            // BR-002: Reuse existing pending transaction for this order instead of creating duplicates
            PaymentTransaction tx = paymentTransactionRepository.findByOrderId(orderId).stream()
                    .filter(t -> "pending".equalsIgnoreCase(t.getStatus()))
                    .findFirst()
                    .orElseGet(PaymentTransaction::new);
            tx.setOrderId(orderId);
            tx.setTransactionCode(orderCode);
            tx.setPaymentMethod("momo");
            tx.setAmount(amount);
            tx.setStatus("pending");
            tx.setGateway("MoMo");
            if (tx.getCreatedAt() == null) {
                tx.setCreatedAt(LocalDateTime.now());
            }
            paymentTransactionRepository.save(tx);

            String payUrl = allowMock ? returnUrl + "&mockPayment=true" : returnUrl;

            return ResponseEntity.ok(Map.of(
                "payUrl", payUrl,
                "qrCodeUrl", "https://api.vietqr.io/image/970422-09411058801-Jo1SpmC.jpg?amount=" + String.format("%.0f", amount) + "&addInfo=DH" + orderId + "&accountName=TRAN%20VAN%20A",
                "orderCode", orderCode,
                "requestId", requestId,
                "signature", signature,
                "amount", amount,
                "frontendUrl", frontendUrl,
                "message", "Tạo yêu cầu thanh toán MoMo thành công"
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @Transactional
    @GetMapping("/momo/callback")
    public ResponseEntity<?> momoCallback(
            @RequestParam Long orderId,
            @RequestParam(required = false) String mockPayment,
            @RequestParam(required = false) String resultCode,
            @RequestParam(required = false) String signature,
            @RequestParam Map<String, String> allParams) {
        if ("true".equalsIgnoreCase(mockPayment)) {
            if (!allowMock) {
                return ResponseEntity.status(403).body(Map.of(
                    "error", "Mock payment bị vô hiệu hóa trong môi trường này"
                ));
            }
            markOrderPaid(orderId, null, "mock_callback");
            return ResponseEntity.ok(Map.of(
                "status", "completed",
                "message", "Thanh toán MoMo thành công!",
                "orderId", orderId
            ));
        }

        if (resultCode != null) {
            boolean hasSecret = secretKey != null && !secretKey.isBlank();
            if (!hasSecret) {
                return ResponseEntity.status(403).body(Map.of("error", "MoMo secret key chưa được cấu hình"));
            }
            String expected = buildCallbackSignature(allParams);
            if (signature == null || !constantTimeEquals(expected, signature)) {
                return ResponseEntity.status(403).body(Map.of("error", "Chữ ký MoMo không hợp lệ"));
            }
            if ("0".equals(resultCode)) {
                markOrderPaid(orderId, allParams.get("momoOrderId"), allParams.toString());
                return ResponseEntity.ok(Map.of(
                    "status", "completed",
                    "message", "Thanh toán MoMo thành công!",
                    "orderId", orderId
                ));
            }
            return ResponseEntity.ok(Map.of("status", "failed", "orderId", orderId));
        }

        return ResponseEntity.ok(Map.of("status", "pending", "orderId", orderId));
    }

    @Transactional
    @PostMapping("/momo/ipn")
    public ResponseEntity<?> momoIpn(@RequestBody Map<String, Object> body) {
        if (body == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Thiếu dữ liệu IPN"));
        }
        boolean hasSecret = secretKey != null && !secretKey.isBlank();
        if (!hasSecret && !allowMock) {
            return ResponseEntity.status(403).body(Map.of("error", "MoMo secret key chưa được cấu hình"));
        }

        if (hasSecret) {
            String providedSig = body.get("signature") != null ? body.get("signature").toString() : null;
            String expectedSig = buildIpnSignature(body);
            if (providedSig == null || !constantTimeEquals(expectedSig, providedSig)) {
                return ResponseEntity.status(403).body(Map.of("error", "Chữ ký MoMo IPN không hợp lệ"));
            }
        }

        String orderCode = body.get("orderId") != null ? body.get("orderId").toString() : null;
        String resultCode = String.valueOf(body.getOrDefault("resultCode", ""));
        if ("0".equals(resultCode) && orderCode != null) {
            paymentTransactionRepository.findByTransactionCode(orderCode).ifPresent(tx -> {
                tx.setStatus("completed");
                tx.setPaidAt(LocalDateTime.now());
                tx.setGatewayResponse(body.toString());
                paymentTransactionRepository.save(tx);
                if (tx.getOrderId() != null) {
                    orderRepository.findById(tx.getOrderId()).ifPresent(order -> {
                        order.setPaymentStatus("paid");
                        orderRepository.save(order);
                    });
                }
            });
        }
        return ResponseEntity.ok(Map.of("message", "IPN received"));
    }

    @GetMapping("/momo/status/{orderId}")
    public ResponseEntity<?> getPaymentStatus(@PathVariable Long orderId) {
        var tx = paymentTransactionRepository.findByOrderId(orderId).stream()
            .filter(t -> "momo".equals(t.getPaymentMethod()))
            .findFirst();
        if (tx.isPresent()) {
            return ResponseEntity.ok(Map.of(
                "status", tx.get().getStatus(),
                "orderId", orderId,
                "transactionCode", tx.get().getTransactionCode()
            ));
        }
        return ResponseEntity.ok(Map.of("status", "not_found", "orderId", orderId));
    }

    private void markOrderPaid(Long orderId, String transactionCode, String gatewayResponse) {
        if (transactionCode != null && !transactionCode.isBlank()) {
            paymentTransactionRepository.findByTransactionCode(transactionCode).ifPresent(tx -> {
                tx.setStatus("completed");
                tx.setPaidAt(LocalDateTime.now());
                tx.setGatewayResponse(gatewayResponse);
                paymentTransactionRepository.save(tx);
            });
        } else {
            paymentTransactionRepository.findByOrderId(orderId).stream()
                .filter(tx -> "momo".equals(tx.getPaymentMethod()) && "pending".equals(tx.getStatus()))
                .findFirst().ifPresent(tx -> {
                    tx.setStatus("completed");
                    tx.setPaidAt(LocalDateTime.now());
                    tx.setGatewayResponse(gatewayResponse);
                    paymentTransactionRepository.save(tx);
                });
        }
        orderRepository.findById(orderId).ifPresent(order -> {
            order.setPaymentStatus("paid");
            orderRepository.save(order);
        });
    }

    private String buildCallbackSignature(Map<String, String> params) {
        String raw = "accessKey=" + accessKey
                + "&amount=" + params.getOrDefault("amount", "")
                + "&extraData=" + params.getOrDefault("extraData", "")
                + "&message=" + params.getOrDefault("message", "")
                + "&orderId=" + params.getOrDefault("momoOrderId", params.getOrDefault("orderId", ""))
                + "&orderInfo=" + params.getOrDefault("orderInfo", "")
                + "&orderType=" + params.getOrDefault("orderType", "")
                + "&partnerCode=" + params.getOrDefault("partnerCode", partnerCode)
                + "&payType=" + params.getOrDefault("payType", "")
                + "&requestId=" + params.getOrDefault("requestId", "")
                + "&responseTime=" + params.getOrDefault("responseTime", "")
                + "&resultCode=" + params.getOrDefault("resultCode", "")
                + "&transId=" + params.getOrDefault("transId", "");
        return hmacSha256(secretKey, raw);
    }

    private String buildIpnSignature(Map<String, Object> body) {
        String raw = "accessKey=" + accessKey
                + "&amount=" + str(body.get("amount"))
                + "&extraData=" + str(body.get("extraData"))
                + "&message=" + str(body.get("message"))
                + "&orderId=" + str(body.get("orderId"))
                + "&orderInfo=" + str(body.get("orderInfo"))
                + "&orderType=" + str(body.get("orderType"))
                + "&partnerCode=" + str(body.getOrDefault("partnerCode", partnerCode))
                + "&payType=" + str(body.get("payType"))
                + "&requestId=" + str(body.get("requestId"))
                + "&responseTime=" + str(body.get("responseTime"))
                + "&resultCode=" + str(body.get("resultCode"))
                + "&transId=" + str(body.get("transId"));
        return hmacSha256(secretKey, raw);
    }

    private static String str(Object o) {
        return o != null ? o.toString() : "";
    }

    public static String hmacSha256(String secret, String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] hash = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(hash.length * 2);
            for (byte b : hash) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (Exception e) {
            throw new IllegalStateException("Không thể tính chữ ký HMAC-SHA256", e);
        }
    }

    private static boolean constantTimeEquals(String a, String b) {
        if (a == null || b == null) return false;
        return MessageDigest.isEqual(
                a.getBytes(StandardCharsets.UTF_8),
                b.getBytes(StandardCharsets.UTF_8));
    }
}
