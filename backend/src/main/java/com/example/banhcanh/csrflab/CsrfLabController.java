package com.example.banhcanh.csrflab;

import com.example.banhcanh.controller.OrderController;
import com.example.banhcanh.model.Order;
import com.example.banhcanh.model.OrderItem;
import com.example.banhcanh.model.Product;
import com.example.banhcanh.model.User;
import com.example.banhcanh.repository.UserRepository;
import com.example.banhcanh.security.AuthenticatedUser;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import org.springframework.web.bind.annotation.*;

/**
 * Controlled local lab endpoints for comparing Cookie/Session order behavior
 * in {@code vulnerable} vs {@code secured} mode.
 * Delegates order creation directly to the injected {@link OrderController} bean
 * so {@code @Transactional}, pricing, membership discount, voucher consumption,
 * and {@code userId} binding remain identical to production.
 */
@RestController
@Profile("csrf-lab")
@RequestMapping("/api/csrf-lab")
public class CsrfLabController {

    private final UserRepository users;
    private final OrderController orderController;
    private final PasswordEncoder encoder;
    private final HttpSessionCsrfTokenRepository csrfTokens;
    private final HttpSessionSecurityContextRepository securityContexts;
    private final CsrfLabFixtureSeeder seeder;
    private final JdbcTemplate jdbc;
    private final String mode;
    private final boolean https;
    private final String configuredSameSite;

    public CsrfLabController(
            UserRepository users,
            OrderController orderController,
            PasswordEncoder encoder,
            HttpSessionCsrfTokenRepository labCsrfRepository,
            HttpSessionSecurityContextRepository labSecurityContextRepository,
            CsrfLabFixtureSeeder seeder,
            JdbcTemplate jdbc,
            @Value("${csrf.lab.mode:secured}") String mode,
            @Value("${csrf.lab.https:false}") boolean https,
            @Value("${csrf.lab.cookie-same-site:Lax}") String configuredSameSite) {
        this.users = users;
        this.orderController = orderController;
        this.encoder = encoder;
        this.csrfTokens = labCsrfRepository;
        this.securityContexts = labSecurityContextRepository;
        this.seeder = seeder;
        this.jdbc = jdbc;
        this.mode = mode;
        this.https = https;
        this.configuredSameSite = configuredSameSite;
    }

    @GetMapping("/info")
    public Map<String, Object> info(HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store");
        var effectiveSameSite = CsrfLabSecurity.resolveSameSite(mode, https, configuredSameSite);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("mode", mode);
        result.put("csrfProtection", "secured".equals(mode));
        result.put("authMechanism", "HttpSession Cookie (" + CsrfLabSecurity.SESSION_COOKIE_NAME + ")");
        result.put("https", https);
        result.put("cookieSameSite", effectiveSameSite.attributeValue());
        result.put("cookieHttpOnly", true);
        result.put("cookieSecure", https);
        result.put("storage", "H2 file on local disk");
        result.put("fixtureUsername", CsrfLabFixtureSeeder.USERNAME);
        return result;
    }

    @GetMapping("/csrf")
    public Map<String, String> csrf(HttpServletRequest request, HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store");
        var token = csrfTokens.loadDeferredToken(request, response).get();
        return Map.of(
                "token", token.getToken(),
                "headerName", token.getHeaderName(),
                "parameterName", token.getParameterName()
        );
    }

    @PostMapping(value = "/login", consumes = MediaType.APPLICATION_FORM_URLENCODED_VALUE)
    public ResponseEntity<?> loginForm(
            @RequestParam String username,
            @RequestParam String password,
            HttpServletRequest request,
            HttpServletResponse response) {
        return authenticateFixtureSession(username, password, request, response);
    }

    @PostMapping(value = "/login", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<?> loginJson(
            @RequestBody Map<String, String> credentials,
            HttpServletRequest request,
            HttpServletResponse response) {
        String username = credentials != null ? credentials.get("username") : "";
        String password = credentials != null ? credentials.get("password") : "";
        return authenticateFixtureSession(username, password, request, response);
    }

    private ResponseEntity<?> authenticateFixtureSession(
            String username,
            String password,
            HttpServletRequest request,
            HttpServletResponse response) {
        User user = users.findByUsername(username != null ? username.trim() : "")
                .filter(CsrfLabFixtureSeeder::isFixture)
                .orElse(null);
        if (user == null || password == null || !encoder.matches(password, user.getPassword())) {
            return ResponseEntity.status(401).body(Map.of(
                    "status", 401,
                    "error", "Invalid lab fixture credentials"
            ));
        }

        HttpSession session = request.getSession(true);
        request.changeSessionId();

        AuthenticatedUser principal = new AuthenticatedUser(user.getId(), user.getUsername(), user.getRole());
        var auth = new UsernamePasswordAuthenticationToken(
                principal,
                null,
                List.of(new SimpleGrantedAuthority("ROLE_CUSTOMER"))
        );
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(auth);
        SecurityContextHolder.setContext(context);
        securityContexts.saveContext(context, request, response);

        // Rotate CSRF token for the new authenticated session when secured mode is active.
        if ("secured".equals(mode)) {
            csrfTokens.saveToken(null, request, response);
            csrfTokens.loadDeferredToken(request, response).get();
        }

        response.setHeader("Cache-Control", "no-store");
        return ResponseEntity.ok(userPayload(user));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        SecurityContextHolder.clearContext();
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    public ResponseEntity<?> me(
            @AuthenticationPrincipal AuthenticatedUser principal,
            HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store");
        User user = requireFixtureUser(principal);
        Map<String, Object> body = new LinkedHashMap<>(userPayload(user));
        body.put("fixtureProduct", Map.of(
                "id", seeder.getFixtureProduct().getId(),
                "name", seeder.getFixtureProduct().getName(),
                "price", seeder.getFixtureProduct().getPrice()
        ));
        var voucher = seeder.getFixtureVoucher();
        body.put("fixtureVoucher", Map.of(
                "id", voucher.getId(),
                "code", voucher.getCode(),
                "status", voucher.getStatus(),
                "discountPercent", voucher.getDiscountPercent()
        ));
        return ResponseEntity.ok(body);
    }

    /**
     * Accepts classic HTML form POST ({@code application/x-www-form-urlencoded})
     * and delegates to {@link OrderController#createOrder(Order, AuthenticatedUser)}.
     */
    @PostMapping(value = "/orders", consumes = MediaType.APPLICATION_FORM_URLENCODED_VALUE)
    public ResponseEntity<?> createFormOrder(
            @RequestParam String customerName,
            @RequestParam String phone,
            @RequestParam String address,
            @RequestParam(required = false) Long productId,
            @RequestParam(defaultValue = "1") Integer quantity,
            @RequestParam(required = false) Long membershipVoucherId,
            @RequestParam(defaultValue = "cod") String paymentMethod,
            @RequestParam(required = false) String notes,
            @AuthenticationPrincipal AuthenticatedUser principal) {
        requireFixtureUser(principal);

        Product product = seeder.getFixtureProduct();
        if (productId != null && !productId.equals(product.getId())) {
            return ResponseEntity.badRequest().body(Map.of("error", "Chỉ được dùng sản phẩm thử nghiệm của lab"));
        }

        Order order = new Order();
        order.setOrderType("delivery");
        order.setCustomerName(customerName);
        order.setPhone(phone);
        order.setAddress(address);
        order.setPaymentMethod(paymentMethod);
        order.setNotes(notes);
        order.setMembershipVoucherId(membershipVoucherId);

        OrderItem item = new OrderItem();
        item.setProductId(product.getId());
        item.setQuantity(quantity);
        order.setItems(new ArrayList<>(List.of(item)));

        return orderController.createOrder(order, principal);
    }

    @GetMapping("/order-evidence")
    public Map<String, Object> orderEvidence(
            @AuthenticationPrincipal AuthenticatedUser principal,
            HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store");
        User user = requireFixtureUser(principal);
        List<Map<String, Object>> orderRows = jdbc.queryForList(
                "SELECT id, order_code, user_id, customer_name, phone, address, subtotal, "
                        + "discount_amount, membership_discount, shipping_fee, total_amount, "
                        + "membership_voucher_id, status, created_at "
                        + "FROM orders WHERE user_id = ? ORDER BY id DESC",
                user.getId()
        );
        List<Map<String, Object>> voucherRows = jdbc.queryForList(
                "SELECT id, user_id, tier_id, code, discount_percent, max_discount, min_order_amount, status, used_at "
                        + "FROM membership_vouchers WHERE user_id = ? ORDER BY id ASC",
                user.getId()
        );
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("mode", mode);
        result.put("storage", "H2 file on local disk");
        result.put("fixtureUserId", user.getId());
        result.put("fixtureUsername", user.getUsername());
        result.put("orderCount", orderRows.size());
        result.put("orders", orderRows);
        result.put("vouchers", voucherRows);
        return result;
    }

    @PostMapping("/reset")
    public Map<String, Object> reset(
            @AuthenticationPrincipal AuthenticatedUser principal,
            Authentication auth) {
        User user = requireFixtureUser(principal);
        seeder.resetLabOrdersAndVoucher();
        return Map.of(
                "reset", true,
                "fixtureUserId", user.getId(),
                "voucherStatus", seeder.getFixtureVoucher().getStatus()
        );
    }

    private User requireFixtureUser(AuthenticatedUser principal) {
        if (principal == null) {
            throw new AccessDeniedException("Authentication required");
        }
        return users.findById(principal.userId())
                .filter(CsrfLabFixtureSeeder::isFixture)
                .orElseThrow(() -> new AccessDeniedException("Fixture account required"));
    }

    private Map<String, Object> userPayload(User user) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", String.valueOf(user.getId()));
        map.put("userCode", user.getUserCode());
        map.put("username", user.getUsername());
        map.put("email", user.getEmail());
        map.put("role", user.getRole());
        map.put("fullName", user.getFullName());
        map.put("phone", user.getPhone());
        map.put("address", user.getAddress());
        map.put("membershipTierId", user.getMembershipTierId());
        return map;
    }
}
