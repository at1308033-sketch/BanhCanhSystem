package com.example.banhcanh;

import com.example.banhcanh.model.*;
import com.example.banhcanh.repository.*;
import com.example.banhcanh.security.JwtUtil;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;
import java.util.Map;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Deep backend security hardening suite covering:
 * - Privilege hierarchy on delete/lock/edit/password/role (Super Admin > Admin > Driver/Customer)
 * - Absolute self-delete, self-lock, self-demotion, and Super Admin deletion protection
 * - Immediate JWT revocation via tokenVersion on delete, lock, password change, role change + /api/auth/me
 * - System role deletion protection
 * - IDOR closure on delivery trips and driver endpoints
 */
@SpringBootTest
@AutoConfigureMockMvc
class BackendSecurityHardeningTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private RoleRepository roleRepository;
    @Autowired private UserRoleRepository userRoleRepository;
    @Autowired private DriverRepository driverRepository;
    @Autowired private DeliveryTripRepository deliveryTripRepository;
    @Autowired private OrderRepository orderRepository;
    @Autowired private OrderStatusHistoryRepository orderStatusHistoryRepository;
    @Autowired private InvoiceRepository invoiceRepository;
    @Autowired private InvoiceDetailRepository invoiceDetailRepository;
    @Autowired private PaymentTransactionRepository paymentTransactionRepository;
    @Autowired private ChatMessageRepository chatMessageRepository;
    @Autowired private ReviewRepository reviewRepository;
    @Autowired private MembershipVoucherRepository membershipVoucherRepository;
    @Autowired private UserMembershipRepository userMembershipRepository;
    @Autowired private ProductRepository productRepository;
    @Autowired private CategoryRepository categoryRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtUtil jwtUtil;

    private User superAdmin1;
    private User superAdmin2;
    private User admin1;
    private User admin2;
    private User customer1;
    private User customer2;
    private User driverUser1;
    private User driverUser2;
    private Driver driver1;
    private Driver driver2;

    private String superAdmin1Token;
    private String admin1Token;
    private String admin2Token;
    private String customer1Token;
    private String customer2Token;
    private String driver1Token;
    private String driver2Token;

    @BeforeEach
    void setUp() {
        chatMessageRepository.deleteAll();
        reviewRepository.deleteAll();
        membershipVoucherRepository.deleteAll();
        userMembershipRepository.deleteAll();
        invoiceDetailRepository.deleteAll();
        invoiceRepository.deleteAll();
        paymentTransactionRepository.deleteAll();
        orderStatusHistoryRepository.deleteAll();
        deliveryTripRepository.deleteAll();
        orderRepository.deleteAll();
        driverRepository.deleteAll();
        userRoleRepository.deleteAll();
        userRepository.deleteAll();

        superAdmin1 = createUser("super1", "super1@test.com", "super_admin");
        superAdmin2 = createUser("super2", "super2@test.com", "super_admin");
        admin1 = createUser("admin1", "admin1@test.com", "admin");
        admin2 = createUser("admin2", "admin2@test.com", "admin");
        customer1 = createUser("cust1", "cust1@test.com", "customer");
        customer2 = createUser("cust2", "cust2@test.com", "customer");
        driverUser1 = createUser("drv1", "drv1@test.com", "driver");
        driverUser2 = createUser("drv2", "drv2@test.com", "driver");

        driver1 = createDriver(driverUser1, "59A1-11111");
        driver2 = createDriver(driverUser2, "59A2-22222");

        superAdmin1Token = jwtUtil.generateToken(superAdmin1.getId(), superAdmin1.getUsername(), "super_admin", 0);
        admin1Token = jwtUtil.generateToken(admin1.getId(), admin1.getUsername(), "admin", 0);
        admin2Token = jwtUtil.generateToken(admin2.getId(), admin2.getUsername(), "admin", 0);
        customer1Token = jwtUtil.generateToken(customer1.getId(), customer1.getUsername(), "customer", 0);
        customer2Token = jwtUtil.generateToken(customer2.getId(), customer2.getUsername(), "customer", 0);
        driver1Token = jwtUtil.generateToken(driverUser1.getId(), driverUser1.getUsername(), "driver", 0);
        driver2Token = jwtUtil.generateToken(driverUser2.getId(), driverUser2.getUsername(), "driver", 0);
    }

    private User createUser(String username, String email, String role) {
        User u = new User();
        u.setUsername(username);
        u.setEmail(email);
        u.setPassword(passwordEncoder.encode("secret123"));
        u.setRole(role);
        u.setFullName(username);
        u.setIsActive(true);
        u.setTokenVersion(0);
        return userRepository.save(u);
    }

    private Driver createDriver(User user, String plate) {
        Driver d = new Driver();
        d.setUserId(user.getId());
        d.setVehicleType("Xe máy");
        d.setVehiclePlate(plate);
        d.setStatus("available");
        d.setIsActive(true);
        return driverRepository.save(d);
    }

    @Test
    void enforcesStrictDeleteHierarchyAndBlocksSelfDelete() throws Exception {
        // 1. Admin CANNOT delete themselves
        mockMvc.perform(delete("/api/users/" + admin1.getId())
                        .header("Authorization", "Bearer " + admin1Token))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error", containsString("chính mình")));
        assertTrue(userRepository.existsById(admin1.getId()));

        // 2. Super Admin CANNOT delete themselves
        mockMvc.perform(delete("/api/users/" + superAdmin1.getId())
                        .header("Authorization", "Bearer " + superAdmin1Token))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error", containsString("chính mình")));
        assertTrue(userRepository.existsById(superAdmin1.getId()));

        // 3. Admin CANNOT delete another Admin
        mockMvc.perform(delete("/api/users/" + admin2.getId())
                        .header("Authorization", "Bearer " + admin1Token))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error", containsString("Super Admin")));
        assertTrue(userRepository.existsById(admin2.getId()));

        // 4. Admin CANNOT delete Super Admin
        mockMvc.perform(delete("/api/users/" + superAdmin1.getId())
                        .header("Authorization", "Bearer " + admin1Token))
                .andExpect(status().isForbidden());
        assertTrue(userRepository.existsById(superAdmin1.getId()));

        // 5. Super Admin CANNOT delete another Super Admin
        mockMvc.perform(delete("/api/users/" + superAdmin2.getId())
                        .header("Authorization", "Bearer " + superAdmin1Token))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error", containsString("Super Admin")));
        assertTrue(userRepository.existsById(superAdmin2.getId()));

        // 6. Super Admin CAN delete a regular Admin -> deleted Admin's JWT is immediately invalid!
        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + admin2Token))
                .andExpect(status().isOk());

        mockMvc.perform(delete("/api/users/" + admin2.getId())
                        .header("Authorization", "Bearer " + superAdmin1Token))
                .andExpect(status().isOk());
        assertFalse(userRepository.existsById(admin2.getId()));

        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + admin2Token))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("SESSION_INVALID"));
        mockMvc.perform(get("/api/orders").header("Authorization", "Bearer " + admin2Token))
                .andExpect(status().isForbidden());

        // 7. Admin CAN delete a regular customer -> customer's JWT immediately invalid
        mockMvc.perform(delete("/api/users/" + customer1.getId())
                        .header("Authorization", "Bearer " + admin1Token))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + customer1Token))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void enforcesStrictLockoutAndPeerAdminProtection() throws Exception {
        // Admin CANNOT lock themselves
        mockMvc.perform(put("/api/users/" + admin1.getId() + "/toggle-active")
                        .header("Authorization", "Bearer " + admin1Token))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error", containsString("chính mình")));

        // Admin CANNOT lock another Admin
        mockMvc.perform(put("/api/users/" + admin2.getId() + "/toggle-active")
                        .header("Authorization", "Bearer " + admin1Token))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error", containsString("Super Admin")));

        // Admin CANNOT edit or change password of another Admin
        mockMvc.perform(put("/api/users/" + admin2.getId())
                        .header("Authorization", "Bearer " + admin1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("fullName", "Hacked Admin"))))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/users/" + admin2.getId() + "/password")
                        .header("Authorization", "Bearer " + admin1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("oldPassword", "secret123", "newPassword", "hacked123"))))
                .andExpect(status().isForbidden());

        // Super Admin CANNOT lock themselves or another Super Admin
        mockMvc.perform(put("/api/users/" + superAdmin1.getId() + "/toggle-active")
                        .header("Authorization", "Bearer " + superAdmin1Token))
                .andExpect(status().isForbidden());
        mockMvc.perform(put("/api/users/" + superAdmin2.getId() + "/toggle-active")
                        .header("Authorization", "Bearer " + superAdmin1Token))
                .andExpect(status().isForbidden());

        // Super Admin CAN lock Admin2 -> Admin2's active JWT is IMMEDIATELY revoked!
        mockMvc.perform(put("/api/users/" + admin2.getId() + "/toggle-active")
                        .header("Authorization", "Bearer " + superAdmin1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isActive").value(false));

        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + admin2Token))
                .andExpect(status().isUnauthorized());

        // Even if Super Admin later unlocks Admin2, Admin2's OLD pre-lockout token stays revoked (tokenVersion bumped)!
        mockMvc.perform(put("/api/users/" + admin2.getId() + "/toggle-active")
                        .header("Authorization", "Bearer " + superAdmin1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isActive").value(true));

        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + admin2Token))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void blocksSuperAdminSelfDemotionAndProtectsSystemRoles() throws Exception {
        // Super Admin CANNOT self-demote via /role
        mockMvc.perform(put("/api/users/" + superAdmin1.getId() + "/role")
                        .header("Authorization", "Bearer " + superAdmin1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("role", "customer"))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error", containsString("Super Admin")));

        // Built-in system roles cannot be deleted even by Super Admin
        Role adminRole = roleRepository.findByName("ROLE_ADMIN").orElseGet(() -> {
            Role r = new Role();
            r.setName("ROLE_ADMIN");
            r.setDisplayName("Admin");
            r.setIsActive(true);
            return roleRepository.save(r);
        });
        mockMvc.perform(delete("/api/roles/" + adminRole.getId())
                        .header("Authorization", "Bearer " + superAdmin1Token))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", containsString("mặc định")));
    }

    @Test
    void immediatelyRevokesOldJwtAfterPasswordChangeOrRoleChange() throws Exception {
        // Login to get fresh JWT with tv=0
        MvcResult loginRes = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("username", "cust1", "password", "secret123"))))
                .andExpect(status().isOk())
                .andReturn();
        String oldJwt = objectMapper.readTree(loginRes.getResponse().getContentAsString()).get("token").asText();

        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + oldJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("cust1"));

        // Customer changes password -> old JWT revoked immediately (even within the same millisecond!)
        mockMvc.perform(put("/api/users/" + customer1.getId() + "/password")
                        .header("Authorization", "Bearer " + oldJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("oldPassword", "secret123", "newPassword", "newpass123"))))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + oldJwt))
                .andExpect(status().isUnauthorized());

        // Login with new password -> new JWT (tv=1) works!
        MvcResult reLoginRes = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("username", "cust1", "password", "newpass123"))))
                .andExpect(status().isOk())
                .andReturn();
        String newJwt = objectMapper.readTree(reLoginRes.getResponse().getContentAsString()).get("token").asText();
        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + newJwt))
                .andExpect(status().isOk());

        // Super Admin changes customer1's role -> newJwt (tv=1) revoked immediately!
        mockMvc.perform(put("/api/users/" + customer1.getId() + "/role")
                        .header("Authorization", "Bearer " + superAdmin1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("role", "driver"))))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + newJwt))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void blocksIdorOnDeliveryTripsAndDriverEndpoints() throws Exception {
        // Create an order owned by customer1 assigned to driver1
        Order order = new Order();
        order.setUserId(customer1.getId());
        order.setCustomerName("Cust 1");
        order.setPhone("0909111222");
        order.setAddress("01 Võ Văn Ngân");
        order.setOrderType("delivery");
        order.setSubtotal(65000.0);
        order.setTotalAmount(80000.0);
        order.setPaymentMethod("cod");
        order.setPaymentStatus("pending");
        order.setStatus("preparing");
        order.setDriverId(driver1.getId());
        OrderItem item = new OrderItem();
        item.setProductName("Bánh Canh Cá Lóc");
        item.setQuantity(1);
        item.setPrice(65000.0);
        item.setSubtotal(65000.0);
        order.setItems(List.of(item));
        order = orderRepository.save(order);

        DeliveryTrip trip = new DeliveryTrip();
        trip.setOrderId(order.getId());
        trip.setDriverId(driver1.getId());
        trip.setStatus("assigned");
        trip.setStartAddress("Quán");
        trip.setEndAddress("01 Võ Văn Ngân");
        deliveryTripRepository.save(trip);

        // Customer2 CANNOT read customer1's order trips (IDOR blocked)
        mockMvc.perform(get("/api/delivery-trips/order/" + order.getId())
                        .header("Authorization", "Bearer " + customer2Token))
                .andExpect(status().isForbidden());

        // Customer1 CAN read their own order's trip
        mockMvc.perform(get("/api/delivery-trips/order/" + order.getId())
                        .header("Authorization", "Bearer " + customer1Token))
                .andExpect(status().isOk());

        // Customer1 CANNOT list driver1's trips or stats
        mockMvc.perform(get("/api/delivery-trips/driver/" + driver1.getId())
                        .header("Authorization", "Bearer " + customer1Token))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/drivers/" + driver1.getId() + "/trips")
                        .header("Authorization", "Bearer " + customer1Token))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/drivers/" + driver1.getId() + "/stats")
                        .header("Authorization", "Bearer " + customer1Token))
                .andExpect(status().isForbidden());

        // Driver2 CANNOT read Driver1's trips or stats
        mockMvc.perform(get("/api/delivery-trips/driver/" + driver1.getId())
                        .header("Authorization", "Bearer " + driver2Token))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/drivers/" + driver1.getId() + "/stats")
                        .header("Authorization", "Bearer " + driver2Token))
                .andExpect(status().isForbidden());

        // Driver1 CAN read their own trips & stats; Admin CAN read any driver's trips & stats
        mockMvc.perform(get("/api/delivery-trips/driver/" + driver1.getId())
                        .header("Authorization", "Bearer " + driver1Token))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/drivers/" + driver1.getId() + "/stats")
                        .header("Authorization", "Bearer " + driver1Token))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/drivers/" + driver1.getId() + "/stats")
                        .header("Authorization", "Bearer " + admin1Token))
                .andExpect(status().isOk());
    }

    @Test
    void enforcesStrictCustomerBoundariesForDineInReviewsAndClosedChat() throws Exception {
        // 1. Customer & unauthenticated guest CANNOT view dining tables or place dine-in orders
        mockMvc.perform(get("/api/tables"))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/tables")
                        .header("Authorization", "Bearer " + customer1Token))
                .andExpect(status().isForbidden());

        Map<String, Object> dineInPayload = Map.of(
                "orderType", "dine-in",
                "tableNumber", "A01",
                "paymentMethod", "cod",
                "items", List.of(Map.of("productName", "Bánh Canh Cá Lóc", "quantity", 1, "price", 55000.0))
        );
        mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + customer1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(dineInPayload)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error", containsString("quản lý")));

        mockMvc.perform(post("/api/orders")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(dineInPayload)))
                .andExpect(status().isForbidden());

        // 2. Customer CANNOT review an uncompleted order, nor another customer's order, nor duplicate review
        Order activePickup = new Order();
        activePickup.setUserId(customer1.getId());
        activePickup.setCustomerName("Cust 1");
        activePickup.setPhone("0909111222");
        activePickup.setAddress("Tự đến quán lấy");
        activePickup.setOrderType("pickup");
        activePickup.setSubtotal(55000.0);
        activePickup.setTotalAmount(55000.0);
        activePickup.setPaymentMethod("cod");
        activePickup.setPaymentStatus("pending");
        activePickup.setStatus("preparing");
        activePickup = orderRepository.save(activePickup);

        // Customer CANNOT mark pickup order as completed themselves
        mockMvc.perform(put("/api/orders/" + activePickup.getId() + "/status?status=completed")
                        .header("Authorization", "Bearer " + customer1Token))
                .andExpect(status().isForbidden());

        // Customer CANNOT review while order is still preparing
        mockMvc.perform(post("/api/reviews")
                        .header("Authorization", "Bearer " + customer1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "orderId", activePickup.getId(),
                                "productName", "Bánh Canh Cá Lóc",
                                "rating", 5,
                                "comment", "Quá sớm"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", containsString("hoàn tất")));

        // Admin completes the pickup order via real API
        mockMvc.perform(put("/api/orders/" + activePickup.getId() + "/status?status=completed")
                        .header("Authorization", "Bearer " + admin1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("completed"));

        // Customer2 CANNOT review Customer1's completed order
        mockMvc.perform(post("/api/reviews")
                        .header("Authorization", "Bearer " + customer2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "orderId", activePickup.getId(),
                                "productName", "Bánh Canh Cá Lóc",
                                "rating", 1,
                                "comment", "Phá đám"))))
                .andExpect(status().isForbidden());

        // Customer1 CAN review their completed order once
        mockMvc.perform(post("/api/reviews")
                        .header("Authorization", "Bearer " + customer1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "orderId", activePickup.getId(),
                                "productName", "Bánh Canh Cá Lóc",
                                "rating", 5,
                                "comment", "Rất đậm vị!"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isApproved").value(false));

        // Duplicate review for the same order + product is rejected with 400
        mockMvc.perform(post("/api/reviews")
                        .header("Authorization", "Bearer " + customer1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "orderId", activePickup.getId(),
                                "productName", "Bánh Canh Cá Lóc",
                                "rating", 5,
                                "comment", "Spam review"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", containsString("đã đánh giá")));

        // 3. Closed orders (completed/cancelled) lock sending new chat messages while keeping history readable
        mockMvc.perform(post("/api/chat/" + activePickup.getId())
                        .header("Authorization", "Bearer " + customer1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("text", "Nhắn sau khi xong đơn"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", containsString("kết thúc")));

        mockMvc.perform(get("/api/chat/" + activePickup.getId())
                        .header("Authorization", "Bearer " + customer1Token))
                .andExpect(status().isOk());
    }

    @Test
    void generatesSequentialSixDigitUserCodesAndBchOrderCodesAndSupportsCodeLookup() throws Exception {
        // Register two sequential users and verify >= 6 numeric digits sequential userCode (100000 + id)
        MvcResult reg1 = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "seq_user_1",
                                "email", "seq1@test.com",
                                "password", "secret123",
                                "fullName", "Khách Chuẩn 1"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userCode", matchesPattern("^\\d{6,}$")))
                .andReturn();
        MvcResult reg2 = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "username", "seq_user_2",
                                "email", "seq2@test.com",
                                "password", "secret123",
                                "fullName", "Khách Chuẩn 2"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userCode", matchesPattern("^\\d{6,}$")))
                .andReturn();

        String userCode1 = objectMapper.readTree(reg1.getResponse().getContentAsString()).get("userCode").asText();
        String userCode2 = objectMapper.readTree(reg2.getResponse().getContentAsString()).get("userCode").asText();
        assertEquals(Long.parseLong(userCode1) + 1L, Long.parseLong(userCode2));

        // Login & /api/auth/me expose userCode
        MvcResult login1 = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("username", "seq_user_1", "password", "secret123"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userCode").value(userCode1))
                .andReturn();
        String seqToken1 = objectMapper.readTree(login1.getResponse().getContentAsString()).get("token").asText();

        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + seqToken1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userCode").value(userCode1));

        // Lookup user by standardized 6-digit userCode
        mockMvc.perform(get("/api/users/" + userCode1).header("Authorization", "Bearer " + seqToken1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("seq_user_1"))
                .andExpect(jsonPath("$.userCode").value(userCode1));

        // Create two sequential orders -> BCHxxxxxx format, sequential
        Map<String, Object> orderBody = Map.of(
                "customerName", "Khách Chuẩn 1",
                "phone", "0909123456",
                "address", "01 Võ Văn Ngân, Thủ Đức",
                "orderType", "delivery",
                "paymentMethod", "cod",
                "items", List.of(Map.of("productName", "Bánh Canh Cá Lóc", "quantity", 1, "price", 55000.0))
        );
        MvcResult ord1 = mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + seqToken1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(orderBody)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.orderCode", matchesPattern("^BCH\\d{6,}$")))
                .andReturn();
        MvcResult ord2 = mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + seqToken1)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(orderBody)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.orderCode", matchesPattern("^BCH\\d{6,}$")))
                .andReturn();

        String orderCode1 = objectMapper.readTree(ord1.getResponse().getContentAsString()).get("orderCode").asText();
        String orderCode2 = objectMapper.readTree(ord2.getResponse().getContentAsString()).get("orderCode").asText();
        long num1 = Long.parseLong(orderCode1.substring(3));
        long num2 = Long.parseLong(orderCode2.substring(3));
        assertEquals(num1 + 1L, num2);

        // Lookup order by standardized orderCode (case-insensitive) + IDOR check for other user
        mockMvc.perform(get("/api/orders/" + orderCode1.toLowerCase())
                        .header("Authorization", "Bearer " + seqToken1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.orderCode").value(orderCode1));

        mockMvc.perform(get("/api/orders/" + orderCode1)
                        .header("Authorization", "Bearer " + customer2Token))
                .andExpect(status().isForbidden());

        // Lookup user's orders via 6-digit userCode
        mockMvc.perform(get("/api/orders/user/" + userCode1)
                        .header("Authorization", "Bearer " + seqToken1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)));
    }

    @Test
    void blocksStandaloneSideAddonOrdersButAllowsAttachedSideAddonsWithMainDish() throws Exception {
        Category mainCat = categoryRepository.findAll().stream()
                .filter(c -> "banh-canh-ca-loc".equalsIgnoreCase(c.getSlug()))
                .findFirst()
                .orElseGet(() -> {
                    Category c = new Category();
                    c.setName("Bánh Canh Cá Lóc");
                    c.setSlug("banh-canh-ca-loc");
                    c.setIsActive(true);
                    return categoryRepository.save(c);
                });
        Category sideCat = categoryRepository.findAll().stream()
                .filter(c -> "do-an-kem".equalsIgnoreCase(c.getSlug()))
                .findFirst()
                .orElseGet(() -> {
                    Category c = new Category();
                    c.setName("Đồ Ăn Kèm");
                    c.setSlug("do-an-kem");
                    c.setIsActive(true);
                    return categoryRepository.save(c);
                });

        Product mainDish = new Product();
        mainDish.setName("Bánh Canh Test Chính");
        mainDish.setPrice(55000.0);
        mainDish.setCategoryId(mainCat.getId());
        mainDish.setCategoryName(mainCat.getName());
        mainDish.setIsAvailable(true);
        mainDish = productRepository.save(mainDish);

        Product sideDish = new Product();
        sideDish.setName("Bánh Quẩy Test Kèm");
        sideDish.setPrice(6000.0);
        sideDish.setCategoryId(sideCat.getId());
        sideDish.setCategoryName(sideCat.getName());
        sideDish.setIsAvailable(true);
        sideDish = productRepository.save(sideDish);

        // 1. Standalone side add-on order by customer -> 400 Rejected
        Map<String, Object> standaloneSideOrder = Map.of(
                "customerName", "Cust 1",
                "phone", "0909123456",
                "address", "01 Võ Văn Ngân",
                "orderType", "delivery",
                "paymentMethod", "cod",
                "items", List.of(Map.of("productId", sideDish.getId(), "quantity", 2))
        );
        mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + customer1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(standaloneSideOrder)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", containsString("Đồ ăn kèm không bán lẻ")));

        // 2. Main dish + attached side add-on (optionsText = "Đồ ăn kèm") -> 200 OK with DB authoritative prices
        Map<String, Object> mainWithAttachedSide = Map.of(
                "customerName", "Cust 1",
                "phone", "0909123456",
                "address", "01 Võ Văn Ngân",
                "orderType", "pickup",
                "paymentMethod", "cod",
                "items", List.of(
                        Map.of("productId", mainDish.getId(), "quantity", 1, "price", 1.0),
                        Map.of("productId", sideDish.getId(), "quantity", 1, "price", 1.0, "optionsText", "Đồ ăn kèm")
                )
        );
        mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + customer1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(mainWithAttachedSide)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.subtotal").value(61000.0))
                .andExpect(jsonPath("$.totalAmount").value(61000.0));
    }
}
