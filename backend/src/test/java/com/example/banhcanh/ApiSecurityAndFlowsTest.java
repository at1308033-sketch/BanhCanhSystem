package com.example.banhcanh;

import com.example.banhcanh.config.DatabaseConfig;
import com.example.banhcanh.config.DatabaseUrlEnvironmentPostProcessor;
import com.example.banhcanh.model.*;
import com.example.banhcanh.repository.*;
import com.example.banhcanh.security.JwtUtil;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class ApiSecurityAndFlowsTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private ProductRepository productRepository;
    @Autowired private PromotionRepository promotionRepository;
    @Autowired private OrderRepository orderRepository;
    @Autowired private DriverRepository driverRepository;
    @Autowired private DeliveryTripRepository deliveryTripRepository;
    @Autowired private UserMembershipRepository userMembershipRepository;
    @Autowired private MembershipVoucherRepository membershipVoucherRepository;
    @Autowired private ReviewRepository reviewRepository;
    @Autowired private ChatMessageRepository chatMessageRepository;
    @Autowired private PaymentTransactionRepository paymentTransactionRepository;
    @Autowired private RoleRepository roleRepository;
    @Autowired private PermissionRepository permissionRepository;
    @Autowired private UserRoleRepository userRoleRepository;
    @Autowired private PasswordResetTokenRepository passwordResetTokenRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtUtil jwtUtil;

    private User customer1;
    private User customer2;
    private User driverUser;
    private User adminUser;
    private User superAdminUser;
    private Driver driverRecord;

    private String customer1Token;
    private String customer2Token;
    private String driverToken;
    private String adminToken;
    private String superAdminToken;

    @BeforeEach
    void setUp() {
        chatMessageRepository.deleteAll();
        reviewRepository.deleteAll();
        membershipVoucherRepository.deleteAll();
        userMembershipRepository.deleteAll();
        paymentTransactionRepository.deleteAll();
        deliveryTripRepository.deleteAll();
        orderRepository.deleteAll();
        driverRepository.deleteAll();
        promotionRepository.deleteAll();
        productRepository.deleteAll();
        passwordResetTokenRepository.deleteAll();
        userRoleRepository.deleteAll();
        roleRepository.deleteAll();
        permissionRepository.deleteAll();
        userRepository.deleteAll();

        customer1 = createUser("cust1", "cust1@test.com", "customer", true);
        customer2 = createUser("cust2", "cust2@test.com", "customer", true);
        driverUser = createUser("drv1", "drv1@test.com", "driver", true);
        adminUser = createUser("adm1", "adm1@test.com", "admin", true);
        superAdminUser = createUser("sadm1", "sadm1@test.com", "super_admin", true);

        driverRecord = new Driver();
        driverRecord.setUserId(driverUser.getId());
        driverRecord.setVehicleType("Xe máy");
        driverRecord.setVehiclePlate("59A1-12345");
        driverRecord.setStatus("available");
        driverRecord = driverRepository.save(driverRecord);

        customer1Token = jwtUtil.generateToken(customer1.getId(), customer1.getUsername(), "customer");
        customer2Token = jwtUtil.generateToken(customer2.getId(), customer2.getUsername(), "customer");
        driverToken = jwtUtil.generateToken(driverUser.getId(), driverUser.getUsername(), "driver");
        adminToken = jwtUtil.generateToken(adminUser.getId(), adminUser.getUsername(), "admin");
        superAdminToken = jwtUtil.generateToken(superAdminUser.getId(), superAdminUser.getUsername(), "super_admin");
    }

    private User createUser(String username, String email, String role, boolean active) {
        User u = new User();
        u.setUsername(username);
        u.setEmail(email);
        u.setPassword(passwordEncoder.encode("secret123"));
        u.setRole(role);
        u.setFullName(username);
        u.setIsActive(active);
        return userRepository.save(u);
    }

    @Test
    void healthEndpointIsPublicAndUp() throws Exception {
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
    }

    @Test
    void registerBlocksPrivilegeEscalationAndValidatesRequiredFields() throws Exception {
        Map<String, Object> escalationAttempt = Map.of(
                "username", "newuser",
                "email", "newuser@test.com",
                "password", "password123",
                "role", "super_admin",
                "isActive", false
        );

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(escalationAttempt)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("customer"))
                .andExpect(jsonPath("$.isActive").value(true));

        // Blank fields rejected
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("username", "", "email", "a@b.com", "password", "123456"))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void inactiveUserCannotLoginOrUseExistingJwt() throws Exception {
        User inactive = createUser("banned", "banned@test.com", "admin", false);

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("username", "banned", "password", "secret123"))))
                .andExpect(status().isForbidden());

        String staleToken = jwtUtil.generateToken(inactive.getId(), inactive.getUsername(), "admin");
        mockMvc.perform(get("/api/orders")
                        .header("Authorization", "Bearer " + staleToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void forgotPasswordReturns503WithoutLeakingOtpWhenSmtpUnavailable() throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", customer1.getEmail()))))
                .andExpect(status().isServiceUnavailable())
                .andReturn();

        String body = res.getResponse().getContentAsString();
        assertFalse(body.contains("resetToken"), "Response must not leak resetToken");
        assertTrue(body.contains("error"));
    }

    @Test
    void productsCrudEnforcesRbac() throws Exception {
        Map<String, Object> productBody = Map.of(
                "name", "Bánh Canh Cá Lóc Đặc Biệt",
                "price", 55000.0,
                "categoryName", "Bánh canh"
        );

        // Public GET works
        mockMvc.perform(get("/api/products")).andExpect(status().isOk());

        // Customer cannot create
        mockMvc.perform(post("/api/products")
                        .header("Authorization", "Bearer " + customer1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(productBody)))
                .andExpect(status().isForbidden());

        // Admin can create, update, delete
        MvcResult created = mockMvc.perform(post("/api/products")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(productBody)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Bánh Canh Cá Lóc Đặc Biệt"))
                .andReturn();

        long id = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(delete("/api/products/" + id)
                        .header("Authorization", "Bearer " + customer1Token))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/products/" + id)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
    }

    @Test
    void promotionValidationHandlesEdgeCases() throws Exception {
        LocalDateTime now = LocalDateTime.now();

        Promotion active = new Promotion();
        active.setCode("SAVE10");
        active.setName("Giảm 10%");
        active.setDiscountType("percentage");
        active.setDiscountValue(10.0);
        active.setMinOrderAmount(100000.0);
        active.setUsageLimit(5);
        active.setUsedCount(1);
        active.setStartDate(now.minusDays(1));
        active.setEndDate(now.plusDays(5));
        active.setIsActive(true);
        promotionRepository.save(active);

        Promotion expired = new Promotion();
        expired.setCode("OLD");
        expired.setName("Hết hạn");
        expired.setDiscountType("fixed");
        expired.setDiscountValue(10000.0);
        expired.setStartDate(now.minusDays(10));
        expired.setEndDate(now.minusDays(1));
        expired.setIsActive(true);
        promotionRepository.save(expired);

        Promotion maxedOut = new Promotion();
        maxedOut.setCode("MAXED");
        maxedOut.setName("Hết lượt");
        maxedOut.setDiscountType("fixed");
        maxedOut.setDiscountValue(10000.0);
        maxedOut.setUsageLimit(2);
        maxedOut.setUsedCount(2);
        maxedOut.setStartDate(now.minusDays(1));
        maxedOut.setEndDate(now.plusDays(1));
        maxedOut.setIsActive(true);
        promotionRepository.save(maxedOut);

        // Valid
        mockMvc.perform(post("/api/promotions/SAVE10/validate?orderAmount=150000"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valid").value(true));

        // Below minOrderAmount
        mockMvc.perform(post("/api/promotions/SAVE10/validate?orderAmount=50000"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.valid").value(false));

        // Expired
        mockMvc.perform(post("/api/promotions/OLD/validate?orderAmount=150000"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.valid").value(false));

        // Usage limit reached
        mockMvc.perform(post("/api/promotions/MAXED/validate?orderAmount=150000"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.valid").value(false));
    }

    @Test
    void orderLifecycleOwnershipAndNonCodPaymentStatus() throws Exception {
        // Guest order cannot forge another user's userId, and non-COD stays pending
        Map<String, Object> guestOrder = Map.of(
                "userId", customer1.getId(),
                "customerName", "Khách vãng lai",
                "phone", "0901234567",
                "address", "123 Lê Lợi",
                "subtotal", 50000.0,
                "totalAmount", 50000.0,
                "paymentMethod", "momo",
                "items", List.of(Map.of("productName", "Bánh Canh Cá Lóc", "quantity", 1, "price", 50000.0, "subtotal", 50000.0))
        );
        mockMvc.perform(post("/api/orders")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(guestOrder)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId").value(nullValue()))
                .andExpect(jsonPath("$.paymentStatus").value("pending"));

        // Customer1 creates order with momo -> paymentStatus must be pending
        Map<String, Object> custOrder = Map.of(
                "customerName", "Cust 1",
                "phone", "0909999999",
                "address", "456 Võ Văn Ngân",
                "subtotal", 80000.0,
                "totalAmount", 80000.0,
                "paymentMethod", "momo",
                "items", List.of(Map.of("productName", "Bánh Canh Cá Lóc Đặc Biệt", "quantity", 1, "price", 80000.0, "subtotal", 80000.0))
        );
        MvcResult createRes = mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + customer1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(custOrder)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId").value(customer1.getId()))
                .andExpect(jsonPath("$.paymentStatus").value("pending"))
                .andReturn();
        long orderId = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("id").asLong();

        // GET /api/orders restricted to ADMIN, SUPER_ADMIN, DRIVER
        mockMvc.perform(get("/api/orders").header("Authorization", "Bearer " + customer1Token))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/orders").header("Authorization", "Bearer " + driverToken))
                .andExpect(status().isOk());

        // IDOR check: customer2 cannot view or cancel customer1's order
        mockMvc.perform(get("/api/orders/" + orderId).header("Authorization", "Bearer " + customer2Token))
                .andExpect(status().isForbidden());
        mockMvc.perform(put("/api/orders/" + orderId + "/status?status=cancelled")
                        .header("Authorization", "Bearer " + customer2Token))
                .andExpect(status().isForbidden());

        // BR-002: Unpaid MoMo order cannot enter preparing before payment is confirmed
        mockMvc.perform(put("/api/orders/" + orderId + "/status?status=preparing")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", containsString("MoMo")));

        // Mark MoMo order as paid (simulating verified gateway callback/IPN), then admin moves to preparing
        Order paidOrder = orderRepository.findById(orderId).orElseThrow();
        paidOrder.setPaymentStatus("paid");
        orderRepository.save(paidOrder);

        // Admin moves order to preparing (auto-assigns available driverRecord)
        mockMvc.perform(put("/api/orders/" + orderId + "/status?status=preparing")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("preparing"))
                .andExpect(jsonPath("$.driverId").value(driverRecord.getId()));

        // Customer1 CANNOT cancel once preparing
        mockMvc.perform(put("/api/orders/" + orderId + "/status?status=cancelled")
                        .header("Authorization", "Bearer " + customer1Token))
                .andExpect(status().isForbidden());

        // Assigned driver CAN mark shipping
        mockMvc.perform(put("/api/orders/" + orderId + "/status?status=shipping")
                        .header("Authorization", "Bearer " + driverToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("shipping"));

        // Owner CAN confirm completed when shipping
        mockMvc.perform(put("/api/orders/" + orderId + "/status?status=completed")
                        .header("Authorization", "Bearer " + customer1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("completed"));
    }

    @Test
    void membershipSelfUpgradeAndVoucherIdorBlocked() throws Exception {
        // Customer cannot self-upgrade membership
        mockMvc.perform(post("/api/memberships/" + customer1.getId())
                        .header("Authorization", "Bearer " + customer1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("tierId", 3, "currentPoints", 9999))))
                .andExpect(status().isForbidden());

        // Tier 1 customer cannot claim tier 3 voucher
        mockMvc.perform(post("/api/memberships/" + customer1.getId() + "/vouchers/claim?tierId=3")
                        .header("Authorization", "Bearer " + customer1Token))
                .andExpect(status().isForbidden());

        // Tier 1 customer can claim tier 1 voucher
        MvcResult claimed = mockMvc.perform(post("/api/memberships/" + customer1.getId() + "/vouchers/claim?tierId=1")
                        .header("Authorization", "Bearer " + customer1Token))
                .andExpect(status().isOk())
                .andReturn();
        long voucherId = objectMapper.readTree(claimed.getResponse().getContentAsString()).get("id").asLong();

        // Customer2 cannot use Customer1's voucher
        mockMvc.perform(put("/api/memberships/vouchers/" + voucherId + "/use")
                        .header("Authorization", "Bearer " + customer2Token))
                .andExpect(status().isForbidden());

        // Customer1 can use own voucher
        mockMvc.perform(put("/api/memberships/vouchers/" + voucherId + "/use")
                        .header("Authorization", "Bearer " + customer1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("used"));
    }

    @Test
    void reviewAndChatEnforceOwnership() throws Exception {
        // Create review: userId comes from JWT, isApproved forced false
        MvcResult reviewRes = mockMvc.perform(post("/api/reviews")
                        .header("Authorization", "Bearer " + customer1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "userId", customer2.getId(),
                                "rating", 5,
                                "comment", "Rất ngon!",
                                "isApproved", true
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId").value(customer1.getId()))
                .andExpect(jsonPath("$.isApproved").value(false))
                .andReturn();
        long reviewId = objectMapper.readTree(reviewRes.getResponse().getContentAsString()).get("id").asLong();

        // Customer2 cannot edit or delete Customer1's review
        mockMvc.perform(put("/api/reviews/" + reviewId)
                        .header("Authorization", "Bearer " + customer2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("comment", "Hacked"))))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/reviews/" + reviewId)
                        .header("Authorization", "Bearer " + customer2Token))
                .andExpect(status().isForbidden());

        // Owner can delete
        mockMvc.perform(delete("/api/reviews/" + reviewId)
                        .header("Authorization", "Bearer " + customer1Token))
                .andExpect(status().isOk());

        // Chat authorization & sender derivation
        Order order = new Order();
        order.setUserId(customer1.getId());
        order.setCustomerName("Cust 1");
        order.setPhone("0901111111");
        order.setTotalAmount(50000.0);
        order.setPaymentMethod("cod");
        order = orderRepository.save(order);

        mockMvc.perform(post("/api/chat/" + order.getId())
                        .header("Authorization", "Bearer " + customer2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("text", "Spy"))))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/chat/" + order.getId())
                        .header("Authorization", "Bearer " + customer1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("sender", "admin", "text", "Xin chào"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sender").value("customer"));
    }

    @Test
    void paymentsAndMomoMockCallbackAreProtected() throws Exception {
        // Customer cannot list or create payment transactions
        mockMvc.perform(get("/api/payments").header("Authorization", "Bearer " + customer1Token))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/payments")
                        .header("Authorization", "Bearer " + customer1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("orderId", 1, "amount", 50000))))
                .andExpect(status().isForbidden());

        // Admin can list payments
        mockMvc.perform(get("/api/payments").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        // MoMo mockPayment callback rejected when momo.allow-mock=false
        mockMvc.perform(get("/api/payments/momo/callback?orderId=1&mockPayment=true"))
                .andExpect(status().isForbidden());

        // Unsigned MoMo IPN rejected when secret not configured and allow-mock=false
        mockMvc.perform(post("/api/payments/momo/ipn")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("orderId", "MOMO_1", "resultCode", 0))))
                .andExpect(status().isForbidden());
    }

    @Test
    void rolesAndPermissionsEnforceSuperAdminAndCallerRoles() throws Exception {
        Permission perm = new Permission();
        perm.setCode("ORDERS_MANAGE");
        perm.setName("Quản lý đơn hàng");
        perm = permissionRepository.save(perm);

        Role adminRole = new Role();
        adminRole.setName("ROLE_ADMIN");
        adminRole.setDisplayName("Admin");
        adminRole.setIsActive(true);
        adminRole.setPermissions(Set.of(perm));
        adminRole = roleRepository.save(adminRole);

        UserRole ur = new UserRole();
        ur.setUserId(adminUser.getId());
        ur.setRoleId(adminRole.getId());
        userRoleRepository.save(ur);

        // Regular admin cannot update role definition (requires super_admin)
        mockMvc.perform(put("/api/roles/" + adminRole.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "ROLE_ADMIN", "displayName", "Hacked", "isActive", true))))
                .andExpect(status().isForbidden());

        // Super admin can update role
        mockMvc.perform(put("/api/roles/" + adminRole.getId())
                        .header("Authorization", "Bearer " + superAdminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "ROLE_ADMIN", "displayName", "Quản trị viên", "isActive", true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value("Quản trị viên"));

        // Current permissions returns caller's actual permissions
        mockMvc.perform(get("/api/users/current/permissions")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasItem("ORDERS_MANAGE")));
    }

    @Test
    void uploadPresignedRejectsInvalidKey() throws Exception {
        mockMvc.perform(get("/api/upload/presigned?key=../secret.txt"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/upload/presigned?key=other_folder/file.png"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void databaseUrlParserTranslatesRailwayPostgresUrl() {
        DatabaseConfig.ParsedDatabaseUrl parsed = DatabaseConfig.parseDatabaseUrl(
                "postgresql://postgres:p%40ss%3Aword@monorail.proxy.rlwy.net:12345/railway");
        assertNotNull(parsed);
        assertEquals("jdbc:postgresql://monorail.proxy.rlwy.net:12345/railway?sslmode=require", parsed.jdbcUrl());
        assertEquals("postgres", parsed.username());
        assertEquals("p@ss:word", parsed.password());

        DatabaseConfig.ParsedDatabaseUrl withQuery = DatabaseConfig.parseDatabaseUrl(
                "postgres://u:p@db.example.com/mydb?sslmode=disable&connectTimeout=10");
        assertNotNull(withQuery);
        assertEquals("jdbc:postgresql://db.example.com:5432/mydb?sslmode=disable&connectTimeout=10", withQuery.jdbcUrl());
        assertEquals("u", withQuery.username());
        assertEquals("p", withQuery.password());

        DatabaseConfig.ParsedDatabaseUrl internal = DatabaseConfig.parseDatabaseUrl(
                "postgresql://postgres:secret@postgres.railway.internal:5432/railway");
        assertNotNull(internal);
        assertEquals("jdbc:postgresql://postgres.railway.internal:5432/railway?sslmode=prefer", internal.jdbcUrl());

        assertNull(DatabaseConfig.parseDatabaseUrl("jdbc:h2:mem:testdb"));
        assertNull(DatabaseConfig.parseDatabaseUrl(""));

        // Verify EnvironmentPostProcessor behavior
        DatabaseUrlEnvironmentPostProcessor processor = new DatabaseUrlEnvironmentPostProcessor();
        MockEnvironment railwayEnv = new MockEnvironment()
                .withProperty("DATABASE_URL", "postgres://railuser:railpass@db.rlwy.net:5432/railway")
                .withProperty("spring.datasource.url", "jdbc:postgresql://localhost:5432/banhcanh");
        processor.postProcessEnvironment(railwayEnv, new SpringApplication());
        assertEquals("jdbc:postgresql://db.rlwy.net:5432/railway?sslmode=require",
                railwayEnv.getProperty("spring.datasource.url"));
        assertEquals("railuser", railwayEnv.getProperty("spring.datasource.username"));
        assertEquals("railpass", railwayEnv.getProperty("spring.datasource.password"));

        // Must NOT interfere with H2 in tests
        MockEnvironment h2Env = new MockEnvironment()
                .withProperty("DATABASE_URL", "postgres://railuser:railpass@db.rlwy.net:5432/railway")
                .withProperty("spring.datasource.url", "jdbc:h2:mem:testdb");
        processor.postProcessEnvironment(h2Env, new SpringApplication());
        assertEquals("jdbc:h2:mem:testdb", h2Env.getProperty("spring.datasource.url"));
    }

    @Test
    void driverAndTripOwnershipAndInvoiceTripIdFix() throws Exception {
        User driver2User = createUser("drv2", "drv2@test.com", "driver", true);
        String driver2Token = jwtUtil.generateToken(driver2User.getId(), driver2User.getUsername(), "driver");

        // Driver2 cannot update Driver1's location or status
        mockMvc.perform(put("/api/drivers/" + driverRecord.getId() + "/location?lat=10.7&lng=106.6")
                        .header("Authorization", "Bearer " + driver2Token))
                .andExpect(status().isForbidden());

        // Driver1 can update own location
        mockMvc.perform(put("/api/drivers/" + driverRecord.getId() + "/location?lat=10.7&lng=106.6")
                        .header("Authorization", "Bearer " + driverToken))
                .andExpect(status().isOk());

        Order order = new Order();
        order.setUserId(customer1.getId());
        order.setCustomerName("Cust 1");
        order.setPhone("0901111111");
        order.setTotalAmount(60000.0);
        order.setPaymentMethod("cod");
        order.setDriverId(driverRecord.getId());
        order = orderRepository.save(order);

        DeliveryTrip trip = new DeliveryTrip();
        trip.setOrderId(order.getId());
        trip.setDriverId(driverRecord.getId());
        trip.setStatus("assigned");
        trip = deliveryTripRepository.save(trip);

        // Invalid trip status rejected
        mockMvc.perform(put("/api/delivery-trips/" + trip.getId() + "/status?status=bogus")
                        .header("Authorization", "Bearer " + driverToken))
                .andExpect(status().isBadRequest());

        // Driver2 cannot update Driver1's trip
        mockMvc.perform(put("/api/delivery-trips/" + trip.getId() + "/status?status=accepted")
                        .header("Authorization", "Bearer " + driver2Token))
                .andExpect(status().isForbidden());

        // Driver1 can update own trip
        mockMvc.perform(put("/api/delivery-trips/" + trip.getId() + "/status?status=accepted")
                        .header("Authorization", "Bearer " + driverToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("accepted"));

        // Invoice uses actual DeliveryTrip.id (not order.driverId)
        mockMvc.perform(post("/api/invoices")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("orderId", order.getId()))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tripId").value(trip.getId()));
    }

    @Test
    void superAdminCanRemoveUserRoleTransactionally() throws Exception {
        Role role = new Role();
        role.setName("ROLE_ADMIN");
        role.setDisplayName("Admin");
        role.setIsActive(true);
        role = roleRepository.save(role);

        UserRole ur = new UserRole();
        ur.setUserId(customer1.getId());
        ur.setRoleId(role.getId());
        userRoleRepository.save(ur);

        mockMvc.perform(delete("/api/users/" + customer1.getId() + "/roles/" + role.getId())
                        .header("Authorization", "Bearer " + superAdminToken))
                .andExpect(status().isOk());

        assertTrue(userRoleRepository.findByUserId(customer1.getId()).isEmpty());
    }
}
