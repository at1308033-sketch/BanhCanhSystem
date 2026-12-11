package com.example.banhcanh.controller;

import com.example.banhcanh.model.PasswordResetToken;
import com.example.banhcanh.model.Role;
import com.example.banhcanh.model.User;
import com.example.banhcanh.model.UserRole;
import com.example.banhcanh.repository.PasswordResetTokenRepository;
import com.example.banhcanh.repository.RoleRepository;
import com.example.banhcanh.repository.UserRepository;
import com.example.banhcanh.repository.UserRoleRepository;
import com.example.banhcanh.security.AuthenticatedUser;
import com.example.banhcanh.security.JwtUtil;
import com.example.banhcanh.service.EmailService;
import com.example.banhcanh.util.CodeFormatUtil;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private static final Logger log = LoggerFactory.getLogger(AuthController.class);

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtUtil jwtUtil;

    @Autowired
    private PasswordResetTokenRepository tokenRepository;

    @Autowired
    private EmailService emailService;

    @Autowired
    private UserRoleRepository userRoleRepository;

    @Autowired
    private RoleRepository roleRepository;

    @PostMapping("/register")
    public ResponseEntity<?> registerUser(@RequestBody User user) {
        if (user == null
                || user.getUsername() == null || user.getUsername().isBlank()
                || user.getEmail() == null || user.getEmail().isBlank()
                || user.getPassword() == null || user.getPassword().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Tên đăng nhập, email và mật khẩu không được để trống!"));
        }
        String username = user.getUsername().trim();
        String email = user.getEmail().trim();

        if (userRepository.existsByUsername(username)) {
            return ResponseEntity.badRequest().body("Tên đăng nhập đã tồn tại!");
        }
        if (userRepository.existsByEmail(email)) {
            return ResponseEntity.badRequest().body("Email đã được đăng ký!");
        }

        User newUser = new User();
        newUser.setUsername(username);
        newUser.setEmail(email);
        newUser.setPassword(passwordEncoder.encode(user.getPassword()));
        newUser.setFullName(user.getFullName());
        newUser.setPhone(user.getPhone());
        newUser.setAddress(user.getAddress());
        newUser.setAvatarUrl(user.getAvatarUrl());
        // Always enforce non-privileged defaults — ignore any client-supplied role/active/tier
        newUser.setRole("customer");
        newUser.setIsActive(true);
        newUser.setTotalSpent(0.0);
        newUser.setTotalOrders(0);
        newUser.setMembershipTierId(1L);

        User savedUser = userRepository.save(newUser);
        if (savedUser.getRawUserCode() == null || savedUser.getRawUserCode().isBlank()) {
            savedUser.setUserCode(CodeFormatUtil.formatUserCode(savedUser.getId()));
            savedUser = userRepository.save(savedUser);
        }
        return ResponseEntity.ok(savedUser);
    }

    @PostMapping("/login")
    public ResponseEntity<?> loginUser(@RequestBody Map<String, String> credentials) {
        String username = credentials != null ? credentials.get("username") : null;
        String password = credentials != null ? credentials.get("password") : null;

        if (username == null || username.isBlank() || password == null || password.isBlank()) {
            return ResponseEntity.badRequest().body("Vui lòng nhập tên đăng nhập và mật khẩu!");
        }

        return userRepository.findByUsername(username)
            .map(user -> {
                if (user.getPassword() == null || !passwordEncoder.matches(password, user.getPassword())) {
                    return ResponseEntity.badRequest().body("Mật khẩu không chính xác!");
                }
                if (Boolean.FALSE.equals(user.getIsActive())) {
                    return ResponseEntity.status(403).body(Map.of("error", "Tài khoản đã bị vô hiệu hóa"));
                }
                String effectiveRole = resolveEffectiveRole(user);
                int tv = user.getTokenVersion() != null ? user.getTokenVersion() : 0;
                String token = jwtUtil.generateToken(user.getId(), user.getUsername(), effectiveRole, tv);
                Map<String, Object> response = new HashMap<>();
                response.put("token", token);
                response.put("id", user.getId().toString());
                response.put("userCode", user.getUserCode());
                response.put("username", user.getUsername());
                response.put("email", user.getEmail());
                response.put("role", effectiveRole);
                response.put("fullName", user.getFullName());
                response.put("phone", user.getPhone());
                response.put("address", user.getAddress());
                response.put("avatarUrl", user.getAvatarUrl());
                return ResponseEntity.ok(response);
            })
            .orElseGet(() -> ResponseEntity.badRequest().body("Tài khoản không tồn tại!"));
    }

    /**
     * Live session validation endpoint: verifies the Bearer JWT maps to an existing, active user
     * with a matching tokenVersion. Returns 401 immediately if the account was deleted, locked,
     * or had its password/role revoked.
     */
    @GetMapping("/me")
    public ResponseEntity<?> getCurrentSession(@AuthenticationPrincipal AuthenticatedUser principal) {
        if (principal == null) {
            return ResponseEntity.status(401).body(Map.of(
                    "error", "Phiên đăng nhập không hợp lệ hoặc đã hết hạn",
                    "code", "SESSION_INVALID"
            ));
        }
        return userRepository.findById(principal.userId())
                .filter(u -> !Boolean.FALSE.equals(u.getIsActive()))
                .<ResponseEntity<?>>map(user -> {
                    Map<String, Object> response = new HashMap<>();
                    response.put("id", user.getId().toString());
                    response.put("userCode", user.getUserCode());
                    response.put("username", user.getUsername());
                    response.put("email", user.getEmail());
                    response.put("role", resolveEffectiveRole(user));
                    response.put("fullName", user.getFullName());
                    response.put("phone", user.getPhone());
                    response.put("address", user.getAddress());
                    response.put("avatarUrl", user.getAvatarUrl());
                    response.put("isActive", user.getIsActive());
                    response.put("totalSpent", user.getTotalSpent());
                    response.put("totalOrders", user.getTotalOrders());
                    return ResponseEntity.ok(response);
                })
                .orElseGet(() -> ResponseEntity.status(401).body(Map.of(
                        "error", "Tài khoản không tồn tại hoặc đã bị vô hiệu hóa",
                        "code", "SESSION_INVALID"
                )));
    }

    @Transactional
    @PostMapping("/forgot-password")
    public ResponseEntity<?> forgotPassword(@RequestBody Map<String, String> body) {
        String email = body != null ? body.get("email") : null;
        if (email == null || email.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Vui lòng nhập email"));
        }
        return userRepository.findByEmail(email.trim()).map(user -> {
            tokenRepository.deleteByUserId(user.getId());
            String otp = emailService.generateOtp();
            PasswordResetToken resetToken = new PasswordResetToken();
            resetToken.setUserId(user.getId());
            resetToken.setToken(otp);
            resetToken.setExpiryDate(LocalDateTime.now().plusMinutes(15));
            tokenRepository.save(resetToken);
            try {
                emailService.sendOtpEmail(email.trim(), otp);
            } catch (Exception e) {
                log.error("Failed to send password reset email: {}", e.getMessage());
                return ResponseEntity.status(503).body(Map.of(
                    "error", "Dịch vụ gửi email hiện không khả dụng. Vui lòng thử lại sau."
                ));
            }
            return ResponseEntity.ok(Map.of(
                "message", "Mã OTP đã được gửi đến email " + email.trim() + ". Vui lòng kiểm tra hộp thư đến.",
                "email", email.trim()
            ));
        }).orElse(ResponseEntity.badRequest().body(Map.of("error", "Email không tồn tại trong hệ thống")));
    }

    @Transactional
    @PostMapping("/reset-password")
    public ResponseEntity<?> resetPassword(@RequestBody Map<String, String> body) {
        String token = body != null ? body.get("token") : null;
        String newPassword = body != null ? body.get("newPassword") : null;
        if (token == null || token.isBlank() || newPassword == null || newPassword.isBlank() || newPassword.length() < 6) {
            return ResponseEntity.badRequest().body(Map.of("error", "Mã token hoặc mật khẩu không hợp lệ (tối thiểu 6 ký tự)"));
        }
        return tokenRepository.findByToken(token.trim()).map(resetToken -> {
            if (resetToken.isUsed()) {
                return ResponseEntity.badRequest().body(Map.of("error", "Mã đặt lại mật khẩu đã được sử dụng"));
            }
            if (resetToken.getExpiryDate().isBefore(LocalDateTime.now())) {
                return ResponseEntity.badRequest().body(Map.of("error", "Mã đặt lại mật khẩu đã hết hạn"));
            }
            return userRepository.findById(resetToken.getUserId()).map(user -> {
                user.setPassword(passwordEncoder.encode(newPassword));
                user.bumpTokenVersion();
                user.setUpdatedAt(LocalDateTime.now());
                userRepository.save(user);
                resetToken.setUsed(true);
                tokenRepository.save(resetToken);
                return ResponseEntity.ok(Map.of("message", "Mật khẩu đã được đặt lại thành công"));
            }).orElse(ResponseEntity.badRequest().body(Map.of("error", "Người dùng không tồn tại")));
        }).orElse(ResponseEntity.badRequest().body(Map.of("error", "Mã đặt lại mật khẩu không hợp lệ")));
    }

    private String resolveEffectiveRole(User user) {
        List<UserRole> userRoles = userRoleRepository.findByUserId(user.getId());
        if (userRoles != null && !userRoles.isEmpty()) {
            for (String priority : List.of("ROLE_SUPER_ADMIN", "ROLE_ADMIN", "ROLE_DRIVER")) {
                for (UserRole ur : userRoles) {
                    Optional<Role> roleOpt = roleRepository.findById(ur.getRoleId());
                    if (roleOpt.isPresent() && roleOpt.get().getName().equalsIgnoreCase(priority)
                        && Boolean.TRUE.equals(roleOpt.get().getIsActive())) {
                        String name = roleOpt.get().getName().toUpperCase();
                        return name.startsWith("ROLE_") ? name.substring(5).toLowerCase() : name.toLowerCase();
                    }
                }
            }
            for (UserRole ur : userRoles) {
                Optional<Role> roleOpt = roleRepository.findById(ur.getRoleId());
                if (roleOpt.isPresent() && Boolean.TRUE.equals(roleOpt.get().getIsActive())) {
                    String name = roleOpt.get().getName().toUpperCase();
                    return name.startsWith("ROLE_") ? name.substring(5).toLowerCase() : name.toLowerCase();
                }
            }
        }
        return user.getRole();
    }
}
