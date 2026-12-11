package com.example.banhcanh;

import com.example.banhcanh.model.*;
import com.example.banhcanh.repository.*;
import com.example.banhcanh.security.JwtUtil;
import com.fasterxml.jackson.databind.JsonNode;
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
class DineInTableFlowsTest {

    private static final Set<String> DEFAULT_TABLE_NUMBERS = Set.of(
            "A01", "A02", "A03", "A04", "B01", "B02", "B03", "B04", "VIP01");

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private DiningTableRepository diningTableRepository;
    @Autowired private OrderRepository orderRepository;
    @Autowired private ProductRepository productRepository;
    @Autowired private DriverRepository driverRepository;
    @Autowired private DeliveryTripRepository deliveryTripRepository;
    @Autowired private InvoiceRepository invoiceRepository;
    @Autowired private InvoiceDetailRepository invoiceDetailRepository;
    @Autowired private PaymentTransactionRepository paymentTransactionRepository;
    @Autowired private OrderStatusHistoryRepository orderStatusHistoryRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private UserMembershipRepository userMembershipRepository;
    @Autowired private MembershipTierRepository membershipTierRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtUtil jwtUtil;

    private User customer;
    private User adminUser;
    private User driverUser;
    private Driver availableDriver;
    private Product availableProduct;
    private Product secondProduct;
    private Product outOfStockProduct;

    private String customerToken;
    private String adminToken;

    @BeforeEach
    void setUp() {
        invoiceDetailRepository.deleteAll();
        invoiceRepository.deleteAll();
        paymentTransactionRepository.deleteAll();
        orderStatusHistoryRepository.deleteAll();
        deliveryTripRepository.deleteAll();
        orderRepository.deleteAll();
        driverRepository.deleteAll();
        userMembershipRepository.deleteAll();
        membershipTierRepository.deleteAll();
        productRepository.deleteAll();
        userRepository.deleteAll();

        // Keep seeded default tables intact (proving DiningTableSeedRunner seeded them at boot),
        // only remove extra tables created by CRUD tests and reset default tables to available.
        for (DiningTable t : diningTableRepository.findAll()) {
            if (!DEFAULT_TABLE_NUMBERS.contains(t.getTableNumber())) {
                diningTableRepository.delete(t);
            } else {
                t.setStatus("available");
                t.setCurrentOrderId(null);
                t.setIsActive(true);
                t.setUpdatedAt(LocalDateTime.now());
                diningTableRepository.save(t);
            }
        }

        customer = createUser("khach_ban", "khach_ban@test.com", "customer");
        adminUser = createUser("admin_ban", "admin_ban@test.com", "admin");
        driverUser = createUser("driver_ban", "driver_ban@test.com", "driver");

        availableDriver = new Driver();
        availableDriver.setUserId(driverUser.getId());
        availableDriver.setName("Tài xế Test");
        availableDriver.setVehicleType("Xe máy");
        availableDriver.setVehiclePlate("59C1-99999");
        availableDriver.setStatus("available");
        availableDriver.setRating(5.0);
        availableDriver.setTotalDeliveries(0);
        availableDriver.setIsActive(true);
        availableDriver = driverRepository.save(availableDriver);

        availableProduct = new Product();
        availableProduct.setName("Bánh Canh Cá Lóc Đặc Biệt");
        availableProduct.setPrice(55000.0);
        availableProduct.setIsAvailable(true);
        availableProduct = productRepository.save(availableProduct);

        secondProduct = new Product();
        secondProduct.setName("Trà Đá Đường Phèn");
        secondProduct.setPrice(15000.0);
        secondProduct.setIsAvailable(true);
        secondProduct = productRepository.save(secondProduct);

        outOfStockProduct = new Product();
        outOfStockProduct.setName("Đầu Cá Lóc Hầm");
        outOfStockProduct.setPrice(65000.0);
        outOfStockProduct.setIsAvailable(false);
        outOfStockProduct = productRepository.save(outOfStockProduct);

        customerToken = jwtUtil.generateToken(customer.getId(), customer.getUsername(), customer.getRole());
        adminToken = jwtUtil.generateToken(adminUser.getId(), adminUser.getUsername(), adminUser.getRole());
    }

    private User createUser(String username, String email, String role) {
        User u = new User();
        u.setUsername(username);
        u.setEmail(email);
        u.setPassword(passwordEncoder.encode("secret123"));
        u.setFullName(username);
        u.setPhone("0901234567");
        u.setRole(role);
        u.setIsActive(true);
        u.setTotalSpent(0.0);
        u.setTotalOrders(0);
        u.setMembershipTierId(1L);
        return userRepository.save(u);
    }

    @Test
    void tableEndpointsRequireAdminAndCustomerCannotAccessTablesOrDineIn() throws Exception {
        DiningTable a01 = diningTableRepository.findByTableNumberIgnoreCase("A01").orElseThrow();

        // Unauthenticated & customer are blocked from viewing table layout/status
        mockMvc.perform(get("/api/tables"))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/tables")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/tables/" + a01.getId())
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());

        // Admin CAN view all 9 seeded tables & single table details
        mockMvc.perform(get("/api/tables")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(9)))
                .andExpect(jsonPath("$[*].tableNumber",
                        contains("A01", "A02", "A03", "A04", "B01", "B02", "B03", "B04", "VIP01")));

        mockMvc.perform(get("/api/tables/" + a01.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tableNumber").value("A01"))
                .andExpect(jsonPath("$.capacity").value(4))
                .andExpect(jsonPath("$.status").value("available"));

        // current-order, serve & mutations require ADMIN / SUPER_ADMIN
        mockMvc.perform(get("/api/tables/" + a01.getId() + "/current-order")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/tables/" + a01.getId() + "/serve")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/tables")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("tableNumber", "C99"))))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminCrudValidatesDuplicateTableNumberAndBlocksDeletingOccupiedTable() throws Exception {
        // Create C01
        MvcResult createResult = mockMvc.perform(post("/api/tables")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "tableNumber", "c01",
                                "capacity", 4,
                                "position", "Khu C - Ban công"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tableNumber").value("C01"))
                .andExpect(jsonPath("$.status").value("available"))
                .andReturn();

        Long c01Id = objectMapper.readTree(createResult.getResponse().getContentAsString()).get("id").asLong();

        // Duplicate rejected with 400
        mockMvc.perform(post("/api/tables")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("tableNumber", "C01"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", containsString("C01")));

        // Mark C01 occupied via POS order -> cannot delete occupied table
        mockMvc.perform(post("/api/tables/" + c01Id + "/order")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "items", List.of(Map.of(
                                        "productId", availableProduct.getId(),
                                        "quantity", 1))))))
                .andExpect(status().isOk());

        mockMvc.perform(delete("/api/tables/" + c01Id)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", containsString("đang có khách")));

        // Free table status -> delete succeeds
        mockMvc.perform(put("/api/tables/" + c01Id + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .param("status", "available"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("available"))
                .andExpect(jsonPath("$.currentOrderId").value(nullValue()));

        mockMvc.perform(delete("/api/tables/" + c01Id)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        assertTrue(diningTableRepository.findById(c01Id).isEmpty());
    }

    @Test
    void fullDineInLifecycle_CreateAppendTransferCheckoutAndCancelRelease() throws Exception {
        DiningTable a01 = diningTableRepository.findByTableNumberIgnoreCase("A01").orElseThrow();
        DiningTable b01 = diningTableRepository.findByTableNumberIgnoreCase("B01").orElseThrow();
        DiningTable b02 = diningTableRepository.findByTableNumberIgnoreCase("B02").orElseThrow();

        // 1. Customer CANNOT place dine-in order directly (403); only Admin/Manager confirms dine-in at POS
        Map<String, Object> dineInPayload = Map.of(
                "orderType", "dine_in",
                "tableNumber", "A01",
                "paymentMethod", "cod",
                "shippingFee", 25000.0,
                "items", List.of(Map.of(
                        "productId", availableProduct.getId(),
                        "quantity", 2))
        );

        mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(dineInPayload)))
                .andExpect(status().isForbidden());

        MvcResult orderRes = mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(dineInPayload)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.orderType").value("dine-in"))
                .andExpect(jsonPath("$.tableId").value(a01.getId()))
                .andExpect(jsonPath("$.tableNumber").value("A01"))
                .andExpect(jsonPath("$.shippingFee").value(0.0))
                .andExpect(jsonPath("$.deliveryFee").value(0.0))
                .andExpect(jsonPath("$.subtotal").value(110000.0))
                .andExpect(jsonPath("$.totalAmount").value(110000.0))
                .andExpect(jsonPath("$.address").value("Tại bàn A01"))
                .andReturn();

        Long orderId = objectMapper.readTree(orderRes.getResponse().getContentAsString()).get("id").asLong();

        // Verify A01 is now occupied with currentOrderId = orderId
        DiningTable updatedA01 = diningTableRepository.findById(a01.getId()).orElseThrow();
        assertEquals("occupied", updatedA01.getStatus());
        assertEquals(orderId, updatedA01.getCurrentOrderId());

        // 2. Second dine-in order on occupied A01 is rejected with 400 (even by Admin)
        mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(dineInPayload)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Bàn A01 đang có khách phục vụ"));

        // 3. Moving to preparing skips driver auto-assignment and sets dine-in kitchen stage
        mockMvc.perform(put("/api/orders/" + orderId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .param("status", "preparing"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("preparing"))
                .andExpect(jsonPath("$.driverId").value(nullValue()))
                .andExpect(jsonPath("$.deliveryStage").value("Bếp đang nấu món cho bàn A01"));

        // Manager marks dishes served to table A01 (unpaid until checkout)
        mockMvc.perform(put("/api/tables/" + a01.getId() + "/serve")
                        .header("Authorization", "Bearer " + adminToken)
                        .param("served", "true"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.served").value(true))
                .andExpect(jsonPath("$.order.deliveryProgress").value(80))
                .andExpect(jsonPath("$.order.paymentStatus").value("pending"))
                .andExpect(jsonPath("$.order.deliveryStage", containsString("Đã mang món ra bàn A01")));

        assertEquals("available", driverRepository.findById(availableDriver.getId()).orElseThrow().getStatus());
        assertTrue(deliveryTripRepository.findByOrderId(orderId).isEmpty());

        // Manual assignDriver is rejected for dine-in orders
        mockMvc.perform(put("/api/orders/" + orderId + "/assign-driver/" + availableDriver.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isBadRequest());

        // 4. POS append items ("Gọi thêm món") on occupied A01
        // Reject out-of-stock item first
        mockMvc.perform(post("/api/tables/" + a01.getId() + "/order")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "items", List.of(Map.of("productId", outOfStockProduct.getId(), "quantity", 1))))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", containsString("hết hàng")));

        // Append 2 x Trà Đá (30,000đ) -> subtotal & total become 140,000đ, kitchen progress resets to 25 (cooking new items)
        mockMvc.perform(post("/api/tables/" + a01.getId() + "/order")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "notes", "Thêm ít đá",
                                "items", List.of(Map.of("productId", secondProduct.getId(), "quantity", 2))))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(orderId))
                .andExpect(jsonPath("$.items", hasSize(2)))
                .andExpect(jsonPath("$.subtotal").value(140000.0))
                .andExpect(jsonPath("$.totalAmount").value(140000.0))
                .andExpect(jsonPath("$.deliveryProgress").value(25));

        // Verify Invoice, InvoiceDetails, PaymentTransaction updated accurately
        List<Invoice> invoices = invoiceRepository.findByOrderId(orderId);
        assertEquals(1, invoices.size());
        assertEquals(140000.0, invoices.get(0).getSubtotal());
        assertEquals(140000.0, invoices.get(0).getTotalAmount());
        List<InvoiceDetail> details = invoiceDetailRepository.findByInvoiceId(invoices.get(0).getId());
        assertEquals(2, details.size());

        List<PaymentTransaction> txns = paymentTransactionRepository.findByOrderId(orderId);
        assertEquals(1, txns.size());
        assertEquals(140000.0, txns.get(0).getAmount());

        // Verify admin GET /api/tables/{id}/current-order returns the updated order
        mockMvc.perform(get("/api/tables/" + a01.getId() + "/current-order")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(orderId))
                .andExpect(jsonPath("$.totalAmount").value(140000.0));

        // 5. Occupy B01 via POS so we can test rejecting transfer to an occupied table
        MvcResult b01OrderRes = mockMvc.perform(post("/api/tables/" + b01.getId() + "/order")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "items", List.of(Map.of("productId", availableProduct.getId(), "quantity", 1))))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tableNumber").value("B01"))
                .andExpect(jsonPath("$.status").value("preparing"))
                .andReturn();
        Long b01OrderId = objectMapper.readTree(b01OrderRes.getResponse().getContentAsString()).get("id").asLong();

        // Transfer A01 -> occupied B01 rejected with 400
        mockMvc.perform(post("/api/tables/" + a01.getId() + "/transfer/" + b01.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", containsString("B01")));

        // 6. Transfer A01 -> available B02 succeeds
        mockMvc.perform(post("/api/tables/" + a01.getId() + "/transfer/" + b02.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fromTable.tableNumber").value("A01"))
                .andExpect(jsonPath("$.fromTable.status").value("available"))
                .andExpect(jsonPath("$.fromTable.currentOrderId").value(nullValue()))
                .andExpect(jsonPath("$.toTable.tableNumber").value("B02"))
                .andExpect(jsonPath("$.toTable.status").value("occupied"))
                .andExpect(jsonPath("$.toTable.currentOrderId").value(orderId))
                .andExpect(jsonPath("$.order.tableId").value(b02.getId()))
                .andExpect(jsonPath("$.order.tableNumber").value("B02"))
                .andExpect(jsonPath("$.order.address").value("Tại bàn B02"));

        // 7. Checkout B02 -> completes order, pays invoice & txn, credits loyalty, frees B02
        MvcResult checkoutRes = mockMvc.perform(post("/api/tables/" + b02.getId() + "/checkout")
                        .header("Authorization", "Bearer " + adminToken)
                        .param("paymentMethod", "cash"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Đã thanh toán & trả bàn B02"))
                .andExpect(jsonPath("$.order.status").value("completed"))
                .andExpect(jsonPath("$.order.paymentStatus").value("paid"))
                .andExpect(jsonPath("$.order.paymentMethod").value("cash"))
                .andExpect(jsonPath("$.order.deliveryStage").value("Đã thanh toán & hoàn tất phục vụ tại bàn B02"))
                .andExpect(jsonPath("$.table.status").value("available"))
                .andExpect(jsonPath("$.table.currentOrderId").value(nullValue()))
                .andReturn();

        JsonNode checkoutJson = objectMapper.readTree(checkoutRes.getResponse().getContentAsString());
        assertEquals("completed", checkoutJson.get("order").get("status").asText());

        // Invoice & PaymentTransaction are settled
        assertEquals("paid", invoiceRepository.findByOrderId(orderId).get(0).getStatus());
        assertEquals("completed", paymentTransactionRepository.findByOrderId(orderId).get(0).getStatus());

        // Loyalty accrued for the order's user (adminUser created the POS order: 140,000 -> 14 points, 1 order)
        User updatedAdmin = userRepository.findById(adminUser.getId()).orElseThrow();
        assertEquals(140000.0, updatedAdmin.getTotalSpent());
        assertEquals(1, updatedAdmin.getTotalOrders());
        UserMembership membership = userMembershipRepository.findByUserId(adminUser.getId()).orElseThrow();
        assertEquals(14.0, membership.getCurrentPoints());

        // 8. Cancelling B01's dine-in order frees B01 back to available
        mockMvc.perform(put("/api/orders/" + b01OrderId + "/status")
                        .header("Authorization", "Bearer " + adminToken)
                        .param("status", "cancelled"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("cancelled"));

        DiningTable freedB01 = diningTableRepository.findById(b01.getId()).orElseThrow();
        assertEquals("available", freedB01.getStatus());
        assertNull(freedB01.getCurrentOrderId());
    }
}
