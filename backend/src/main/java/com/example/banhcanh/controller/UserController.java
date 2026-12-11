package com.example.banhcanh.controller;

import com.example.banhcanh.model.Role;
import com.example.banhcanh.model.User;
import com.example.banhcanh.model.UserRole;
import com.example.banhcanh.repository.RoleRepository;
import com.example.banhcanh.repository.UserRepository;
import com.example.banhcanh.repository.UserRoleRepository;
import com.example.banhcanh.security.AuthenticatedUser;
import com.example.banhcanh.util.CodeFormatUtil;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/users")
public class UserController {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private UserRoleRepository userRoleRepository;

    @Autowired
    private RoleRepository roleRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private boolean isSelfOrAdmin(AuthenticatedUser principal, Long targetId) {
        return principal != null && (principal.isAdmin() || principal.userId().equals(targetId));
    }

    /** Resolve target user's highest effective role from both User.role and active user_roles. */
    private String resolveEffectiveRole(User target) {
        String highest = target.getRole() != null ? target.getRole().toLowerCase() : "customer";
        if ("super_admin".equals(highest)) {
            return "super_admin";
        }
        List<UserRole> userRoles = userRoleRepository.findByUserId(target.getId());
        for (UserRole ur : userRoles) {
            Optional<Role> rOpt = roleRepository.findById(ur.getRoleId());
            if (rOpt.isPresent() && Boolean.TRUE.equals(rOpt.get().getIsActive()) && rOpt.get().getName() != null) {
                String rn = rOpt.get().getName().toUpperCase();
                if (rn.startsWith("ROLE_")) rn = rn.substring(5);
                if ("SUPER_ADMIN".equals(rn)) return "super_admin";
                if ("ADMIN".equals(rn)) highest = "admin";
                else if ("DRIVER".equals(rn) && !"admin".equals(highest)) highest = "driver";
            }
        }
        return highest;
    }

    private boolean canAdminManageTarget(AuthenticatedUser principal, User target) {
        if (principal == null) return false;
        String targetRole = resolveEffectiveRole(target);
        if ("super_admin".equals(targetRole)) {
            return principal.isSuperAdmin();
        }
        if ("admin".equals(targetRole)) {
            return principal.isSuperAdmin() || principal.userId().equals(target.getId());
        }
        return principal.isAdmin() || principal.userId().equals(target.getId());
    }

    @GetMapping
    public List<User> getAllUsers(@AuthenticationPrincipal AuthenticatedUser principal) {
        List<User> allUsers = userRepository.findAll();
        if (principal == null || !principal.isSuperAdmin()) {
            return allUsers.stream()
                .filter(u -> !"super_admin".equals(u.getRole()))
                .collect(Collectors.toList());
        }
        return allUsers;
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getUserById(@PathVariable String id, @AuthenticationPrincipal AuthenticatedUser principal) {
        Optional<User> userOpt = Optional.empty();
        String trimmed = id != null ? id.trim() : "";
        if (!trimmed.isEmpty()) {
            userOpt = userRepository.findByUserCode(trimmed);
            if (userOpt.isEmpty()) {
                try {
                    long parsed = Long.parseLong(trimmed);
                    userOpt = userRepository.findById(parsed);
                    if (userOpt.isEmpty() && parsed > CodeFormatUtil.USER_CODE_OFFSET) {
                        userOpt = userRepository.findById(parsed - CodeFormatUtil.USER_CODE_OFFSET);
                    }
                } catch (NumberFormatException e) {
                    return ResponseEntity.badRequest().body(Map.of("error", "Mã người dùng không hợp lệ: '" + id + "'"));
                }
            }
        }
        if (userOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        User user = userOpt.get();
        if (!isSelfOrAdmin(principal, user.getId())) {
            return ResponseEntity.status(403).body(Map.of("error", "Bạn không có quyền xem thông tin tài khoản này"));
        }
        if ("super_admin".equals(user.getRole()) && principal != null && !principal.isSuperAdmin()) {
            return ResponseEntity.status(403).body(Map.of("error", "Bạn không có quyền xem thông tin tài khoản này"));
        }
        return ResponseEntity.ok(user);
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> updateUser(@PathVariable Long id, @RequestBody User updated,
                                         @AuthenticationPrincipal AuthenticatedUser principal) {
        if (!isSelfOrAdmin(principal, id)) {
            return ResponseEntity.status(403).body(Map.of("error", "Bạn không có quyền sửa tài khoản này"));
        }
        return userRepository.findById(id).map(user -> {
            if (!canAdminManageTarget(principal, user)) {
                return ResponseEntity.status(403).body(Map.of("error", "Bạn không có quyền sửa tài khoản quản trị này"));
            }
            String newEmail = updated.getEmail();
            if (newEmail != null && !newEmail.equals(user.getEmail())) {
                if (userRepository.findByEmail(newEmail).isPresent()) {
                    return ResponseEntity.badRequest().body(Map.of("error", "Email đã được sử dụng bởi tài khoản khác"));
                }
                user.setEmail(newEmail);
            }
            if (updated.getFullName() != null) user.setFullName(updated.getFullName());
            if (updated.getPhone() != null) user.setPhone(updated.getPhone());
            if (updated.getAddress() != null) user.setAddress(updated.getAddress());
            if (updated.getAvatarUrl() != null) user.setAvatarUrl(updated.getAvatarUrl());
            user.setUpdatedAt(LocalDateTime.now());
            return ResponseEntity.ok(userRepository.save(user));
        }).orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/{id}/password")
    public ResponseEntity<?> changePassword(@PathVariable Long id, @RequestBody Map<String, String> body,
                                             @AuthenticationPrincipal AuthenticatedUser principal) {
        if (!isSelfOrAdmin(principal, id)) {
            return ResponseEntity.status(403).body(Map.of("error", "Bạn không có quyền đổi mật khẩu tài khoản này"));
        }
        String oldPassword = body.get("oldPassword");
        String newPassword = body.get("newPassword");
        if (oldPassword == null || newPassword == null || newPassword.length() < 6) {
            return ResponseEntity.badRequest().body(Map.of("error", "Vui lòng nhập mật khẩu cũ và mật khẩu mới (tối thiểu 6 ký tự)"));
        }
        return userRepository.findById(id).map(user -> {
            if (!canAdminManageTarget(principal, user)) {
                return ResponseEntity.status(403).body(Map.of("error", "Bạn không có quyền đổi mật khẩu tài khoản quản trị này"));
            }
            if (!passwordEncoder.matches(oldPassword, user.getPassword())) {
                return ResponseEntity.badRequest().body(Map.of("error", "Mật khẩu cũ không đúng"));
            }
            user.setPassword(passwordEncoder.encode(newPassword));
            user.bumpTokenVersion();
            user.setUpdatedAt(LocalDateTime.now());
            userRepository.save(user);
            return ResponseEntity.ok(Map.of("message", "Đã đổi mật khẩu thành công"));
        }).orElse(ResponseEntity.notFound().build());
    }

    // === Admin operations ===

    @Transactional
    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteUser(@PathVariable Long id, @AuthenticationPrincipal AuthenticatedUser principal) {
        if (principal == null || !principal.isAdmin()) {
            return ResponseEntity.status(403).body(Map.of("error", "Bạn không có quyền xoá tài khoản"));
        }
        if (principal.userId().equals(id)) {
            return ResponseEntity.status(403).body(Map.of("error", "Không thể tự xoá tài khoản của chính mình"));
        }
        return userRepository.findById(id).map(user -> {
            String targetRole = resolveEffectiveRole(user);
            if ("super_admin".equals(targetRole)) {
                return ResponseEntity.status(403).body(Map.of("error", "Không thể xoá tài khoản Super Admin"));
            }
            if ("admin".equals(targetRole) && !principal.isSuperAdmin()) {
                return ResponseEntity.status(403).body(Map.of("error", "Chỉ Super Admin mới có quyền xoá tài khoản Admin"));
            }
            userRoleRepository.deleteByUserId(id);
            userRepository.delete(user);
            return ResponseEntity.ok(Map.of("message", "Đã xoá tài khoản " + user.getUsername()));
        }).orElse(ResponseEntity.notFound().build());
    }

    @Transactional
    @PutMapping("/{id}/role")
    public ResponseEntity<?> changeUserRole(@PathVariable Long id, @RequestBody Map<String, String> body,
                                             @AuthenticationPrincipal AuthenticatedUser principal) {
        if (principal == null || !principal.isSuperAdmin()) {
            return ResponseEntity.status(403).body(Map.of("error", "Chỉ Super Admin mới được phân quyền"));
        }
        String newRole = body.get("role");
        if (newRole == null || (!newRole.equals("customer") && !newRole.equals("driver") && !newRole.equals("admin") && !newRole.equals("super_admin"))) {
            return ResponseEntity.badRequest().body(Map.of("error", "Vai trò không hợp lệ. Chấp nhận: customer, driver, admin, super_admin"));
        }
        if (principal.userId().equals(id) && !"super_admin".equals(newRole)) {
            return ResponseEntity.status(403).body(Map.of("error", "Không thể tự hạ quyền tài khoản Super Admin của chính mình"));
        }
        return userRepository.findById(id).map(user -> {
            // Update User.role String field & revoke existing tokens so new role takes effect immediately
            user.setRole(newRole);
            user.bumpTokenVersion();
            user.setUpdatedAt(LocalDateTime.now());
            userRepository.save(user);

            // Sync RBAC: clear existing user_roles and create the appropriate one
            userRoleRepository.deleteByUserId(id);

            String roleName = "ROLE_" + newRole.toUpperCase();
            Optional<Role> roleOpt = roleRepository.findByName(roleName);
            Role role;
            if (roleOpt.isPresent()) {
                role = roleOpt.get();
            } else {
                role = new Role();
                role.setName(roleName);
                role.setDisplayName(newRole.substring(0, 1).toUpperCase() + newRole.substring(1));
                role.setIsActive(true);
                role = roleRepository.save(role);
            }

            UserRole userRole = new UserRole();
            userRole.setUserId(id);
            userRole.setRoleId(role.getId());
            userRoleRepository.save(userRole);

            return ResponseEntity.ok(Map.of("message", "Đã đổi vai trò thành " + newRole));
        }).orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/{id}/toggle-active")
    public ResponseEntity<?> toggleUserActive(@PathVariable Long id, @AuthenticationPrincipal AuthenticatedUser principal) {
        if (principal == null || !principal.isAdmin()) {
            return ResponseEntity.status(403).body(Map.of("error", "Bạn không có quyền khoá/mở tài khoản"));
        }
        if (principal.userId().equals(id)) {
            return ResponseEntity.status(403).body(Map.of("error", "Không thể tự khoá tài khoản của chính mình"));
        }
        return userRepository.findById(id).map(user -> {
            String targetRole = resolveEffectiveRole(user);
            if ("super_admin".equals(targetRole)) {
                return ResponseEntity.status(403).body(Map.of("error", "Không thể khoá tài khoản Super Admin"));
            }
            if ("admin".equals(targetRole) && !principal.isSuperAdmin()) {
                return ResponseEntity.status(403).body(Map.of("error", "Chỉ Super Admin mới có quyền khoá/mở tài khoản Admin"));
            }
            boolean nextActive = !Boolean.TRUE.equals(user.getIsActive());
            user.setIsActive(nextActive);
            if (!nextActive) {
                user.bumpTokenVersion();
            }
            user.setUpdatedAt(LocalDateTime.now());
            userRepository.save(user);
            return ResponseEntity.ok(Map.of("isActive", user.getIsActive()));
        }).orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/{id}/admin-reset-password")
    public ResponseEntity<?> adminResetPassword(@PathVariable Long id, @RequestBody Map<String, String> body,
                                                  @AuthenticationPrincipal AuthenticatedUser principal) {
        if (principal == null || !principal.isSuperAdmin()) {
            return ResponseEntity.status(403).body(Map.of("error", "Chỉ Super Admin mới được đặt lại mật khẩu"));
        }
        String newPassword = body.get("newPassword");
        if (newPassword == null || newPassword.length() < 6) {
            return ResponseEntity.badRequest().body(Map.of("error", "Mật khẩu mới phải có ít nhất 6 ký tự"));
        }
        return userRepository.findById(id).map(user -> {
            user.setPassword(passwordEncoder.encode(newPassword));
            user.bumpTokenVersion();
            user.setUpdatedAt(LocalDateTime.now());
            userRepository.save(user);
            return ResponseEntity.ok(Map.of("message", "Đã đặt lại mật khẩu thành công"));
        }).orElse(ResponseEntity.notFound().build());
    }
}
