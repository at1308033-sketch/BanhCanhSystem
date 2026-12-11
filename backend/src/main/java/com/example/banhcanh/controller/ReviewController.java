package com.example.banhcanh.controller;

import com.example.banhcanh.model.Order;
import com.example.banhcanh.model.Review;
import com.example.banhcanh.repository.OrderRepository;
import com.example.banhcanh.repository.ReviewRepository;
import com.example.banhcanh.security.AuthenticatedUser;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/reviews")
public class ReviewController {

    @Autowired
    private ReviewRepository reviewRepository;

    @Autowired
    private OrderRepository orderRepository;

    @GetMapping
    public List<Review> getAllReviews() {
        return reviewRepository.findAll();
    }

    @GetMapping("/product/{productId}")
    public List<Review> getReviewsByProduct(@PathVariable Long productId) {
        return reviewRepository.findByProductId(productId);
    }

    @GetMapping("/approved")
    public List<Review> getApprovedReviews() {
        return reviewRepository.findByIsApprovedTrue();
    }

    @PostMapping
    public ResponseEntity<?> createReview(@RequestBody Review review,
                                          @AuthenticationPrincipal AuthenticatedUser principal) {
        if (principal == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Yêu cầu đăng nhập để gửi đánh giá"));
        }
        if (review.getRating() == null || review.getRating() < 1 || review.getRating() > 5) {
            return ResponseEntity.badRequest().body(Map.of("error", "Số sao đánh giá phải từ 1 đến 5"));
        }
        if (!principal.isAdmin() && review.getOrderId() != null) {
            Order order = orderRepository.findById(review.getOrderId()).orElse(null);
            if (order == null) {
                return ResponseEntity.badRequest().body(Map.of("error", "Không tìm thấy đơn hàng để đánh giá"));
            }
            if (order.getUserId() == null || !order.getUserId().equals(principal.userId())) {
                return ResponseEntity.status(403).body(Map.of("error", "Bạn chỉ có thể đánh giá đơn hàng của chính mình"));
            }
            if (!"completed".equals(order.getStatus())) {
                return ResponseEntity.badRequest().body(Map.of("error", "Chỉ được gửi đánh giá sau khi đơn hàng đã hoàn tất"));
            }
            if (review.getProductName() != null && !review.getProductName().isBlank()
                    && reviewRepository.existsByUserIdAndOrderIdAndProductNameIgnoreCase(
                            principal.userId(), review.getOrderId(), review.getProductName().trim())) {
                return ResponseEntity.badRequest().body(Map.of(
                        "error", "Bạn đã đánh giá món này trong đơn hàng #" + review.getOrderId() + " rồi"));
            }
        }
        review.setId(null);
        review.setUserId(principal.userId());
        if (review.getProductName() != null) {
            review.setProductName(review.getProductName().trim());
        }
        if (!principal.isAdmin()) {
            review.setIsApproved(false);
            review.setAdminReply(null);
        }
        return ResponseEntity.ok(reviewRepository.save(review));
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> updateReview(@PathVariable Long id,
                                          @RequestBody Review updated,
                                          @AuthenticationPrincipal AuthenticatedUser principal) {
        if (principal == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Yêu cầu đăng nhập"));
        }
        return reviewRepository.findById(id).<ResponseEntity<?>>map(review -> {
            if (!principal.isAdmin() && !principal.userId().equals(review.getUserId())) {
                return ResponseEntity.status(403).body(Map.of("error", "Bạn không có quyền chỉnh sửa đánh giá này"));
            }
            if (updated.getRating() != null) {
                if (updated.getRating() < 1 || updated.getRating() > 5) {
                    return ResponseEntity.badRequest().body(Map.of("error", "Số sao đánh giá phải từ 1 đến 5"));
                }
                review.setRating(updated.getRating());
            }
            if (updated.getComment() != null) review.setComment(updated.getComment());
            if (principal.isAdmin()) {
                if (updated.getIsApproved() != null) review.setIsApproved(updated.getIsApproved());
                if (updated.getAdminReply() != null) review.setAdminReply(updated.getAdminReply());
            }
            return ResponseEntity.ok(reviewRepository.save(review));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteReview(@PathVariable Long id,
                                          @AuthenticationPrincipal AuthenticatedUser principal) {
        if (principal == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Yêu cầu đăng nhập"));
        }
        return reviewRepository.findById(id).<ResponseEntity<?>>map(review -> {
            if (!principal.isAdmin() && !principal.userId().equals(review.getUserId())) {
                return ResponseEntity.status(403).body(Map.of("error", "Bạn không có quyền xóa đánh giá này"));
            }
            reviewRepository.deleteById(id);
            return ResponseEntity.ok(Map.of("message", "Đã xóa đánh giá"));
        }).orElse(ResponseEntity.notFound().build());
    }
}
