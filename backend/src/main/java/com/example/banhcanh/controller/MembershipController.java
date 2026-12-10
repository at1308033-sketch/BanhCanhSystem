package com.example.banhcanh.controller;

import com.example.banhcanh.model.MembershipVoucher;
import com.example.banhcanh.model.UserMembership;
import com.example.banhcanh.repository.MembershipVoucherRepository;
import com.example.banhcanh.repository.UserMembershipRepository;
import com.example.banhcanh.security.AuthenticatedUser;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/memberships")
public class MembershipController {

    @Autowired
    private MembershipVoucherRepository voucherRepo;

    @Autowired
    private UserMembershipRepository membershipRepo;

    // --- UserMembership ---
    @GetMapping("/{userId}")
    public ResponseEntity<?> getMembership(@PathVariable String userId,
                                           @AuthenticationPrincipal AuthenticatedUser principal) {
        Long longId;
        try { longId = Long.parseLong(userId); }
        catch (NumberFormatException e) { return ResponseEntity.badRequest().body(Map.of("error", "ID không hợp lệ")); }
        if (principal == null || (!principal.isAdmin() && !principal.userId().equals(longId))) {
            return ResponseEntity.status(403).body(Map.of("error", "Bạn không có quyền xem thông tin thành viên của người khác"));
        }
        return membershipRepo.findByUserId(longId)
            .map(ResponseEntity::ok)
            .orElse(ResponseEntity.ok(null));
    }

    @PostMapping("/{userId}")
    public ResponseEntity<?> createOrUpdateMembership(@PathVariable String userId,
                                                       @RequestBody Map<String, Object> body,
                                                       @AuthenticationPrincipal AuthenticatedUser principal) {
        if (principal == null || !principal.isAdmin()) {
            return ResponseEntity.status(403).body(Map.of("error", "Chỉ quản trị viên mới có quyền cập nhật hạng thành viên"));
        }
        Long longId;
        try { longId = Long.parseLong(userId); }
        catch (NumberFormatException e) { return ResponseEntity.badRequest().body(Map.of("error", "ID không hợp lệ")); }
        UserMembership m = membershipRepo.findByUserId(longId).orElse(new UserMembership());
        m.setUserId(longId);
        m.setTierId(body.get("tierId") != null ? Long.valueOf(body.get("tierId").toString()) : 1L);
        m.setCurrentPoints(body.get("currentPoints") != null ? Double.valueOf(body.get("currentPoints").toString()) : 0.0);
        m.setTotalOrders(body.get("totalOrders") != null ? Integer.valueOf(body.get("totalOrders").toString()) : 0);
        if (m.getId() == null) m.setUpgradedAt(LocalDateTime.now());
        return ResponseEntity.ok(membershipRepo.save(m));
    }

    // --- Vouchers ---
    @GetMapping("/{userId}/vouchers")
    public ResponseEntity<?> getVouchers(@PathVariable String userId,
                                         @AuthenticationPrincipal AuthenticatedUser principal) {
        Long longId;
        try { longId = Long.parseLong(userId); }
        catch (NumberFormatException e) { return ResponseEntity.badRequest().body(Map.of("error", "ID không hợp lệ")); }
        if (principal == null || (!principal.isAdmin() && !principal.userId().equals(longId))) {
            return ResponseEntity.status(403).body(Map.of("error", "Bạn không có quyền xem voucher của người khác"));
        }
        return ResponseEntity.ok(voucherRepo.findByUserIdOrderByIssuedAtDesc(longId));
    }

    @PostMapping("/{userId}/vouchers/claim")
    public ResponseEntity<?> claimVoucher(@PathVariable String userId,
                                          @RequestParam Long tierId,
                                          @AuthenticationPrincipal AuthenticatedUser principal) {
        Long longId;
        try { longId = Long.parseLong(userId); }
        catch (NumberFormatException e) { return ResponseEntity.badRequest().body(Map.of("error", "ID không hợp lệ")); }
        if (principal == null || (!principal.isAdmin() && !principal.userId().equals(longId))) {
            return ResponseEntity.status(403).body(Map.of("error", "Bạn không có quyền nhận voucher cho người khác"));
        }

        if (!principal.isAdmin()) {
            UserMembership membership = membershipRepo.findByUserId(longId).orElse(null);
            long actualTierId = (membership != null && membership.getTierId() != null) ? membership.getTierId() : 1L;
            if (tierId == null || tierId < 1 || tierId > actualTierId) {
                return ResponseEntity.status(403).body(Map.of("error", "Hạng thành viên của bạn chưa đủ để nhận voucher này"));
            }
        }

        long voucherCount = voucherRepo.findByUserIdAndStatus(longId, "available").size();
        if (voucherCount >= 5) {
            return ResponseEntity.badRequest().body(Map.of("error", "Bạn đã có quá nhiều voucher chưa sử dụng"));
        }

        MembershipVoucher v = new MembershipVoucher();
        v.setUserId(longId);
        v.setTierId(tierId);
        v.setCode("VC" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        v.setStatus("available");
        v.setIssuedAt(LocalDateTime.now());
        v.setExpiresAt(LocalDateTime.now().plusDays(30));

        if (tierId == 2) {
            v.setDiscountPercent(5.0);
            v.setMaxDiscount(20000.0);
            v.setMinOrderAmount(50000.0);
        } else if (tierId == 3) {
            v.setDiscountPercent(10.0);
            v.setMaxDiscount(50000.0);
            v.setMinOrderAmount(30000.0);
        } else {
            v.setDiscountPercent(3.0);
            v.setMaxDiscount(10000.0);
            v.setMinOrderAmount(0.0);
        }

        return ResponseEntity.ok(voucherRepo.save(v));
    }

    // --- Admin endpoints ---
    @GetMapping("/admin/all")
    public ResponseEntity<?> getAllMemberships() {
        return ResponseEntity.ok(membershipRepo.findAll());
    }

    @GetMapping("/admin/vouchers")
    public ResponseEntity<?> getAllVouchers(@RequestParam(required = false) Long tierId) {
        if (tierId != null) {
            return ResponseEntity.ok(voucherRepo.findByTierIdOrderByIssuedAtDesc(tierId));
        }
        return ResponseEntity.ok(voucherRepo.findAll());
    }

    @PostMapping("/admin/vouchers")
    public ResponseEntity<?> adminCreateVoucher(@RequestBody Map<String, Object> body) {
        Long userId = body.get("userId") != null ? Long.valueOf(body.get("userId").toString()) : null;
        Long tierId = body.get("tierId") != null ? Long.valueOf(body.get("tierId").toString()) : null;
        Double discountPercent = body.get("discountPercent") != null ? Double.valueOf(body.get("discountPercent").toString()) : 10.0;
        Double maxDiscount = body.get("maxDiscount") != null ? Double.valueOf(body.get("maxDiscount").toString()) : 50000.0;
        Double minOrderAmount = body.get("minOrderAmount") != null ? Double.valueOf(body.get("minOrderAmount").toString()) : 0.0;
        String code = body.get("code") != null ? body.get("code").toString() : null;
        String status = body.get("status") != null ? body.get("status").toString() : "available";
        String expiresAtStr = body.get("expiresAt") != null ? body.get("expiresAt").toString() : null;

        if (userId == null || tierId == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "userId và tierId là bắt buộc"));
        }

        MembershipVoucher v = new MembershipVoucher();
        v.setUserId(userId);
        v.setTierId(tierId);
        v.setCode(code != null && !code.isBlank() ? code : "ADM" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        v.setDiscountPercent(discountPercent);
        v.setMaxDiscount(maxDiscount);
        v.setMinOrderAmount(minOrderAmount);
        v.setStatus(status);
        v.setIssuedAt(LocalDateTime.now());
        v.setExpiresAt(expiresAtStr != null ? parseDateTime(expiresAtStr) : LocalDateTime.now().plusDays(30));
        return ResponseEntity.ok(voucherRepo.save(v));
    }

    @PostMapping("/admin/vouchers/batch")
    public ResponseEntity<?> adminCreateVouchersBatch(@RequestBody Map<String, Object> body) {
        @SuppressWarnings("unchecked")
        List<Integer> userIdsRaw = (List<Integer>) body.get("userIds");
        Long tierId = body.get("tierId") != null ? Long.valueOf(body.get("tierId").toString()) : null;
        Double discountPercent = body.get("discountPercent") != null ? Double.valueOf(body.get("discountPercent").toString()) : 10.0;
        Double maxDiscount = body.get("maxDiscount") != null ? Double.valueOf(body.get("maxDiscount").toString()) : 50000.0;
        Double minOrderAmount = body.get("minOrderAmount") != null ? Double.valueOf(body.get("minOrderAmount").toString()) : 0.0;
        String code = body.get("code") != null ? body.get("code").toString() : null;
        String status = body.get("status") != null ? body.get("status").toString() : "available";
        String expiresAtStr = body.get("expiresAt") != null ? body.get("expiresAt").toString() : null;

        if (userIdsRaw == null || userIdsRaw.isEmpty() || tierId == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "userIds và tierId là bắt buộc"));
        }

        List<MembershipVoucher> vouchers = new java.util.ArrayList<>();
        for (Integer uid : userIdsRaw) {
            MembershipVoucher v = new MembershipVoucher();
            v.setUserId(uid.longValue());
            v.setTierId(tierId);
            v.setCode(code != null && !code.isBlank() ? code + "-" + uid : "ADM" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
            v.setDiscountPercent(discountPercent);
            v.setMaxDiscount(maxDiscount);
            v.setMinOrderAmount(minOrderAmount);
            v.setStatus(status);
            v.setIssuedAt(LocalDateTime.now());
            v.setExpiresAt(expiresAtStr != null ? parseDateTime(expiresAtStr) : LocalDateTime.now().plusDays(30));
            vouchers.add(v);
        }
        voucherRepo.saveAll(vouchers);
        return ResponseEntity.ok(Map.of("created", vouchers.size()));
    }

    @PutMapping("/vouchers/{voucherId}/use")
    public ResponseEntity<?> useVoucher(@PathVariable String voucherId,
                                        @AuthenticationPrincipal AuthenticatedUser principal) {
        Long longId;
        try { longId = Long.parseLong(voucherId); }
        catch (NumberFormatException e) { return ResponseEntity.badRequest().body(Map.of("error", "ID không hợp lệ")); }
        if (principal == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Yêu cầu đăng nhập"));
        }
        return voucherRepo.findById(longId).<ResponseEntity<?>>map(v -> {
            if (!principal.isAdmin() && !principal.userId().equals(v.getUserId())) {
                return ResponseEntity.status(403).body(Map.of("error", "Bạn không có quyền sử dụng voucher của người khác"));
            }
            if ("used".equals(v.getStatus())) {
                return ResponseEntity.badRequest().body(Map.of("error", "Voucher đã được sử dụng"));
            }
            if (v.getExpiresAt() != null && v.getExpiresAt().isBefore(LocalDateTime.now())) {
                return ResponseEntity.badRequest().body(Map.of("error", "Voucher đã hết hạn"));
            }
            v.setStatus("used");
            v.setUsedAt(LocalDateTime.now());
            return ResponseEntity.ok(voucherRepo.save(v));
        }).orElse(ResponseEntity.notFound().build());
    }

    private LocalDateTime parseDateTime(String str) {
        try {
            return LocalDateTime.parse(str, DateTimeFormatter.ISO_LOCAL_DATE_TIME);
        } catch (Exception e) {
            return LocalDate.parse(str).atTime(23, 59, 59);
        }
    }
}
