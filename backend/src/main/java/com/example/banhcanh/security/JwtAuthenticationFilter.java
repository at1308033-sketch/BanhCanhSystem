package com.example.banhcanh.security;

import com.example.banhcanh.model.User;
import com.example.banhcanh.model.UserRole;
import com.example.banhcanh.repository.RoleRepository;
import com.example.banhcanh.repository.UserRepository;
import com.example.banhcanh.repository.UserRoleRepository;
import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/** Reads "Authorization: Bearer <token>" and, if valid and active in DB, populates the SecurityContext. */
@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(JwtAuthenticationFilter.class);

    private final JwtUtil jwtUtil;
    private final UserRepository userRepository;
    private final UserRoleRepository userRoleRepository;
    private final RoleRepository roleRepository;

    public JwtAuthenticationFilter(JwtUtil jwtUtil, UserRepository userRepository,
                                   UserRoleRepository userRoleRepository, RoleRepository roleRepository) {
        this.jwtUtil = jwtUtil;
        this.userRepository = userRepository;
        this.userRoleRepository = userRoleRepository;
        this.roleRepository = roleRepository;
    }

    @Override
    protected void doFilterInternal(@NonNull HttpServletRequest request,
                                     @NonNull HttpServletResponse response,
                                     @NonNull FilterChain filterChain) throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            String token = header.substring(7);
            try {
                Claims claims = jwtUtil.parseClaims(token);
                Long userId = claims.get("userId", Long.class);
                if (userId == null) {
                    SecurityContextHolder.clearContext();
                    filterChain.doFilter(request, response);
                    return;
                }

                Optional<User> userOpt = userRepository.findById(userId);
                if (userOpt.isEmpty() || Boolean.FALSE.equals(userOpt.get().getIsActive())) {
                    log.warn("[AUTH] Rejected token for missing or inactive userId={}", userId);
                    SecurityContextHolder.clearContext();
                    filterChain.doFilter(request, response);
                    return;
                }

                User user = userOpt.get();
                Integer claimTvObj = claims.get("tv", Integer.class);
                int claimTv = claimTvObj != null ? claimTvObj : 0;
                int currentTv = user.getTokenVersion() != null ? user.getTokenVersion() : 0;
                if (claimTv != currentTv) {
                    log.warn("[AUTH] Rejected revoked token (tv={} != current={}) for userId={}", claimTv, currentTv, userId);
                    SecurityContextHolder.clearContext();
                    filterChain.doFilter(request, response);
                    return;
                }

                List<SimpleGrantedAuthority> authorities = new ArrayList<>();

                // 1) Active roles from user_roles table
                List<UserRole> userRoles = userRoleRepository.findByUserId(userId);
                for (UserRole ur : userRoles) {
                    roleRepository.findById(ur.getRoleId()).ifPresent(role -> {
                        if (Boolean.TRUE.equals(role.getIsActive()) && role.getName() != null) {
                            String rn = role.getName().toUpperCase();
                            if (!rn.startsWith("ROLE_")) rn = "ROLE_" + rn;
                            String finalRn = rn;
                            if (authorities.stream().noneMatch(a -> a.getAuthority().equals(finalRn))) {
                                authorities.add(new SimpleGrantedAuthority(finalRn));
                            }
                        }
                    });
                }

                // 2) Role from User.role String field
                if (user.getRole() != null && !user.getRole().isBlank()) {
                    String stringRole = "ROLE_" + user.getRole().toUpperCase();
                    if (authorities.stream().noneMatch(a -> a.getAuthority().equals(stringRole))) {
                        authorities.add(new SimpleGrantedAuthority(stringRole));
                    }
                }

                if (authorities.isEmpty()) {
                    authorities.add(new SimpleGrantedAuthority("ROLE_CUSTOMER"));
                }

                // Resolve display role strictly from DB-backed authorities
                String resolvedRole = "customer";
                for (SimpleGrantedAuthority auth : authorities) {
                    String a = auth.getAuthority();
                    if ("ROLE_SUPER_ADMIN".equals(a)) {
                        resolvedRole = "super_admin";
                        break;
                    }
                    if ("ROLE_ADMIN".equals(a)) {
                        resolvedRole = "admin";
                    } else if ("ROLE_DRIVER".equals(a) && !"admin".equals(resolvedRole)) {
                        resolvedRole = "driver";
                    }
                }

                AuthenticatedUser principal = new AuthenticatedUser(userId, user.getUsername(), resolvedRole);
                var authToken = new UsernamePasswordAuthenticationToken(principal, null, authorities);
                SecurityContextHolder.getContext().setAuthentication(authToken);
            } catch (Exception e) {
                SecurityContextHolder.clearContext();
            }
        }
        filterChain.doFilter(request, response);
    }
}
