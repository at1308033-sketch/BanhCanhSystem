package com.example.banhcanh;

import com.example.banhcanh.model.*;
import com.example.banhcanh.repository.*;
import com.example.banhcanh.security.JwtUtil;
import com.example.banhcanh.service.OrderLifecycleService;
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
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class BusinessLogicFlowsTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private ProductRepository productRepository;
    @Autowired private PromotionRepository promotionRepository;
    @Autowired private OrderRepository orderRepository;
    @Autowired private DriverRepository driverRepository;
    @Autowired private DeliveryTripRepository deliveryTripRepository;
    @Autowired private DeliveryAreaRepository deliveryAreaRepository;
    @Autowired private InvoiceRepository invoiceRepository;
    @Autowired private InvoiceDetailRepository invoiceDetailRepository;
    @Autowired private PaymentTransactionRepository paymentTransactionRepository;
    @Autowired private OrderStatusHistoryRepository orderStatusHistoryRepository;
    @Autowired private UserMembershipRepository userMembershipRepository;
    @Autowired private MembershipTierRepository membershipTierRepository;
    @Autowired private MembershipVoucherRepository membershipVoucherRepository;
    @Autowired private ReviewRepository reviewRepository;
    @Autowired private ChatMessageRepository chatMessageRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtUtil jwtUtil;

    private User customer;
    private User driverUser1;
    private User driverUser2;
    private User inactiveDriverUser;
    private User adminUser;
    private Driver lowRatingDriver;
    private Driver highRatingDriver;
    private Driver inactiveDriver;

    private String customerToken;
    private String driver1Token;
    private String driver2Token;
    private String adminToken;

    @BeforeEach
    void setUp() {
        chatMessageRepository.deleteAll();
        reviewRepository.deleteAll();
        membershipVoucherRepository.deleteAll();
        userMembershipRepository.deleteAll();
        membershipTierRepository.deleteAll();
        invoiceDetailRepository.deleteAll();
        invoiceRepository.deleteAll();
        paymentTransactionRepository.deleteAll();
        orderStatusHistoryRepository.deleteAll();
        deliveryTripRepository.deleteAll();
        orderRepository.deleteAll();
        driverRepository.deleteAll();
        deliveryAreaRepository.deleteAll();
        promotionRepository.deleteAll();
        productRepository.deleteAll();
        userRepository.deleteAll();

        customer = createUser("khach1", "khach1@test.com", "customer");
        driverUser1 = createUser("tx1", "tx1@test.com", "driver");
        driverUser2 = createUser("tx2", "tx2@test.com", "driver");
        inactiveDriverUser = createUser("tx3", "tx3@test.com", "driver");
        adminUser = createUser("quanly", "quanly@test.com", "admin");

        lowRatingDriver = new Driver();
        lowRatingDriver.setUserId(driverUser1.getId());
        lowRatingDriver.setVehicleType("Xe máy");
        lowRatingDriver.setVehiclePlate("59B1-11111");
        lowRatingDriver.setStatus("available");
        lowRatingDriver.setRating(4.2);
        lowRatingDriver.setTotalDeliveries(5);
        lowRatingDriver.setIsActive(true);
        lowRatingDriver = driverRepository.save(lowRatingDriver);

        highRatingDriver = new Driver();
        highRatingDriver.setUserId(driverUser2.getId());
        highRatingDriver.setVehicleType("Xe máy");
        highRatingDriver.setVehiclePlate("59B2-22222");
        highRatingDriver.setStatus("available");
        highRatingDriver.setRating(4.9);
        highRatingDriver.setTotalDeliveries(0);
        highRatingDriver.setIsActive(true);
        highRatingDriver = driverRepository.save(highRatingDriver);

        inactiveDriver = new Driver();
        inactiveDriver.setUserId(inactiveDriverUser.getId());
        inactiveDriver.setVehicleType("Xe máy");
        inactiveDriver.setVehiclePlate("59B3-33333");
        inactiveDriver.setStatus("available");
        inactiveDriver.setRating(5.0);
        inactiveDriver.setTotalDeliveries(0);
        inactiveDriver.setIsActive(false);
        inactiveDriver = driverRepository.save(inactiveDriver);

        customerToken = jwtUtil.generateToken(customer.getId(), customer.getUsername(), "customer");
        driver1Token = jwtUtil.generateToken(driverUser1.getId(), driverUser1.getUsername(), "driver");
        driver2Token = jwtUtil.generateToken(driverUser2.getId(), driverUser2.getUsername(), "driver");
        adminToken = jwtUtil.generateToken(adminUser.getId(), adminUser.getUsername(), "admin");
    }

    private User createUser(String username, String email, String role) {
        User u = new User();
        u.setUsername(username);
        u.setEmail(email);
        u.setPassword(passwordEncoder.encode("secret123"));
        u.setRole(role);
        u.setFullName(username);
        u.setIsActive(true);
        return userRepository.save(u);
    }

    private Map<String, Object> baseOrderPayload(String orderType, String address, List<Map<String, Object>> items) {
        Map<String, Object> payload = new HashMap<>();
        payload.put("customerName", "Nguyễn Văn A");
        payload.put("phone", "0909123456");
        payload.put("orderType", orderType);
        if (address != null) {
            payload.put("address", address);
        }
        payload.put("subtotal", 120000.0);
        payload.put("shippingFee", 15000.0);
        payload.put("totalAmount", 135000.0);
        payload.put("paymentMethod", "cod");
        payload.put("items", items);
        return payload;
    }

    @Test
    void rejectsOutOfStockProductOnOrderCreation() throws Exception {
        Product soldOut = new Product();
        soldOut.setName("Bánh Canh Cá Lóc Đầu Cá");
        soldOut.setPrice(65000.0);
        soldOut.setIsAvailable(false);
        soldOut = productRepository.save(soldOut);

        Map<String, Object> payload = baseOrderPayload("delivery", "123 Võ Văn Ngân, Thủ Đức", List.of(
                Map.of("productId", soldOut.getId(), "productName", soldOut.getName(), "quantity", 1, "price", 65000.0, "subtotal", 65000.0)
        ));

        mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(payload)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", containsString("hiện đã hết hàng")));
    }

    @Test
    void validatesDeliveryAddressAndNonEmptyItems() throws Exception {
        // Missing address for delivery order -> 400
        Map<String, Object> missingAddress = baseOrderPayload("delivery", "   ", List.of(
                Map.of("productName", "Bánh Canh Cá Lóc", "quantity", 1, "price", 50000.0, "subtotal", 50000.0)
        ));
        mockMvc.perform(post("/api/orders")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(missingAddress)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", containsString("địa chỉ")));

        // Empty items -> 400
        Map<String, Object> emptyItems = baseOrderPayload("delivery", "123 Lê Lợi", List.of());
        mockMvc.perform(post("/api/orders")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(emptyItems)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", containsString("ít nhất một món")));

        // Zero quantity -> 400
        Map<String, Object> zeroQty = baseOrderPayload("delivery", "123 Lê Lợi", List.of(
                Map.of("productName", "Bánh Canh Cá Lóc", "quantity", 0, "price", 50000.0, "subtotal", 0.0)
        ));
        mockMvc.perform(post("/api/orders")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(zeroQty)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void pickupOrderForcesZeroShippingAndSkipsDriverAutoAssignment() throws Exception {
        Map<String, Object> payload = baseOrderPayload("pickup", null, List.of(
                Map.of("productName", "Bánh Canh Cá Lóc Chiên", "quantity", 2, "price", 60000.0, "subtotal", 120000.0)
        ));

        MvcResult createRes = mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(payload)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.orderType").value("pickup"))
                .andExpect(jsonPath("$.shippingFee").value(0.0))
                .andExpect(jsonPath("$.deliveryFee").value(0.0))
                .andExpect(jsonPath("$.totalAmount").value(120000.0))
                .andExpect(jsonPath("$.deliveryProgress").value(10))
                .andExpect(jsonPath("$.deliveryStage", containsString("tự đến lấy")))
                .andReturn();

        long orderId = objectMapper.readTree(createRes.getResponse().getContentAsString()).get("id").asLong();

        // Transition pickup order to preparing -> must NOT assign any driver or create DeliveryTrip
        mockMvc.perform(put("/api/orders/" + orderId + "/status?status=preparing")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("preparing"))
                .andExpect(jsonPath("$.driverId").value(nullValue()));

        assertTrue(deliveryTripRepository.findByOrderId(orderId).isEmpty());
        assertEquals("available", driverRepository.findById(highRatingDriver.getId()).orElseThrow().getStatus());
    }

    @Test
    void promotionUsedCountIncrementsAndRejectsWhenLimitReached() throws Exception {
        Promotion promo = new Promotion();
        promo.setCode("LIMIT1");
        promo.setName("Giảm 20k giới hạn 1 lượt");
        promo.setDiscountType("fixed");
        promo.setDiscountValue(20000.0);
        promo.setUsageLimit(1);
        promo.setUsedCount(0);
        promo.setStartDate(LocalDateTime.now().minusHours(1));
        promo.setEndDate(LocalDateTime.now().plusDays(1));
        promo.setIsActive(true);
        promo = promotionRepository.save(promo);

        Map<String, Object> order1 = baseOrderPayload("delivery", "123 Lê Lợi", List.of(
                Map.of("productName", "Bánh Canh Cá Lóc", "quantity", 2, "price", 60000.0, "subtotal", 120000.0)
        ));
        order1.put("discountId", promo.getId());
        order1.put("discountAmount", 20000.0);
        order1.put("totalAmount", 115000.0);

        mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(order1)))
                .andExpect(status().isOk());

        assertEquals(1, promotionRepository.findById(promo.getId()).orElseThrow().getUsedCount());

        // Second order using same promo must be rejected (usageLimit == 1 reached)
        mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(order1)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", containsString("hết lượt")));
    }

    @Test
    void enforcesStrictOrderStateMachineTerminalStates() throws Exception {
        Map<String, Object> payload = baseOrderPayload("pickup", null, List.of(
                Map.of("productName", "Bánh Canh Cá Lóc", "quantity", 1, "price", 50000.0, "subtotal", 50000.0)
        ));
        MvcResult created = mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(payload)))
                .andExpect(status().isOk())
                .andReturn();
        long orderId = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asLong();

        // pending -> completed directly is invalid (must go through preparing first)
        mockMvc.perform(put("/api/orders/" + orderId + "/status?status=completed")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isBadRequest());

        // pending -> preparing -> completed
        mockMvc.perform(put("/api/orders/" + orderId + "/status?status=preparing")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
        mockMvc.perform(put("/api/orders/" + orderId + "/status?status=completed")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        // Terminal completed -> pending rejected with 400
        mockMvc.perform(put("/api/orders/" + orderId + "/status?status=pending")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", containsString("kết thúc")));

        // Create second order and cancel it -> cannot move cancelled -> shipping
        MvcResult created2 = mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(payload)))
                .andExpect(status().isOk())
                .andReturn();
        long order2Id = objectMapper.readTree(created2.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(put("/api/orders/" + order2Id + "/status?status=cancelled")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        // Invoice and PaymentTransaction cancelled too
        assertEquals("cancelled", invoiceRepository.findByOrderId(order2Id).get(0).getStatus());
        assertEquals("cancelled", paymentTransactionRepository.findByOrderId(order2Id).get(0).getStatus());

        mockMvc.perform(put("/api/orders/" + order2Id + "/status?status=shipping")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", containsString("kết thúc")));
    }

    @Test
    void fullDeliveryIntegrationLifecycleSettlesPaymentDriverAndLoyalty() throws Exception {
        // Big order (550,000đ) to also verify automatic Silver tier (tier 2 >= 500k) upgrade
        Map<String, Object> payload = new HashMap<>();
        payload.put("customerName", "Khách VIP");
        payload.put("phone", "0908888777");
        payload.put("orderType", "delivery");
        payload.put("address", "88 Kha Vạn Cân, Thủ Đức");
        payload.put("subtotal", 550000.0);
        payload.put("shippingFee", 0.0);
        payload.put("totalAmount", 550000.0);
        payload.put("paymentMethod", "cod");
        payload.put("items", List.of(
                Map.of("productName", "Lẩu Bánh Canh Cá Lóc", "quantity", 2, "price", 275000.0, "subtotal", 550000.0)
        ));

        MvcResult created = mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(payload)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.paymentStatus").value("pending"))
                .andExpect(jsonPath("$.deliveryProgress").value(10))
                .andReturn();
        long orderId = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asLong();

        // 1. Admin moves pending -> preparing: auto-assigns highest-rated ACTIVE driver (highRatingDriver, skipping inactiveDriver!)
        mockMvc.perform(put("/api/orders/" + orderId + "/status?status=preparing")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("preparing"))
                .andExpect(jsonPath("$.driverId").value(highRatingDriver.getId()))
                .andExpect(jsonPath("$.deliveryProgress").value(25));

        Driver assignedDriver = driverRepository.findById(highRatingDriver.getId()).orElseThrow();
        assertEquals("busy", assignedDriver.getStatus());

        List<DeliveryTrip> trips = deliveryTripRepository.findByOrderId(orderId);
        assertEquals(1, trips.size());
        DeliveryTrip trip = trips.get(0);
        assertEquals("assigned", trip.getStatus());
        assertEquals(OrderLifecycleService.SHOP_ADDRESS, trip.getStartAddress());
        assertEquals("88 Kha Vạn Cân, Thủ Đức", trip.getEndAddress());

        // Skipping trip state (assigned -> delivered directly) must fail with 400
        mockMvc.perform(put("/api/delivery-trips/" + trip.getId() + "/status?status=delivered")
                        .header("Authorization", "Bearer " + driver2Token))
                .andExpect(status().isBadRequest());

        // 2. Driver accepts trip -> order progress 35
        mockMvc.perform(put("/api/delivery-trips/" + trip.getId() + "/status?status=accepted&lat=10.85&lng=106.77")
                        .header("Authorization", "Bearer " + driver2Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("accepted"));

        Order afterAccept = orderRepository.findById(orderId).orElseThrow();
        assertEquals(35, afterAccept.getDeliveryProgress());
        assertEquals(10.85, driverRepository.findById(highRatingDriver.getId()).orElseThrow().getCurrentLat());

        // Driver updates GPS via /api/drivers/{id}/location -> syncs active trip coordinates
        mockMvc.perform(put("/api/drivers/" + highRatingDriver.getId() + "/location?lat=10.86&lng=106.78")
                        .header("Authorization", "Bearer " + driver2Token))
                .andExpect(status().isOk());
        DeliveryTrip syncedTrip = deliveryTripRepository.findById(trip.getId()).orElseThrow();
        assertEquals(10.86, syncedTrip.getCurrentLat());
        assertEquals(106.78, syncedTrip.getCurrentLng());

        // 3. Driver picks up food -> order becomes shipping, progress 65
        mockMvc.perform(put("/api/delivery-trips/" + trip.getId() + "/status?status=picked_up")
                        .header("Authorization", "Bearer " + driver2Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("picked_up"));

        Order afterPickup = orderRepository.findById(orderId).orElseThrow();
        assertEquals("shipping", afterPickup.getStatus());
        assertEquals(65, afterPickup.getDeliveryProgress());

        // 4. Driver marks delivered -> atomic completion across Order, Invoice, Payment, Driver, User, UserMembership
        mockMvc.perform(put("/api/delivery-trips/" + trip.getId() + "/status?status=delivered")
                        .header("Authorization", "Bearer " + driver2Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("delivered"));

        Order completedOrder = orderRepository.findById(orderId).orElseThrow();
        assertEquals("completed", completedOrder.getStatus());
        assertEquals(100, completedOrder.getDeliveryProgress());
        assertEquals("paid", completedOrder.getPaymentStatus());

        Invoice settledInvoice = invoiceRepository.findByOrderId(orderId).get(0);
        assertEquals("paid", settledInvoice.getStatus());

        PaymentTransaction settledTxn = paymentTransactionRepository.findByOrderId(orderId).get(0);
        assertEquals("completed", settledTxn.getStatus());
        assertNotNull(settledTxn.getPaidAt());

        Driver releasedDriver = driverRepository.findById(highRatingDriver.getId()).orElseThrow();
        assertEquals("available", releasedDriver.getStatus());
        assertEquals(1, releasedDriver.getTotalDeliveries());
        assertNull(releasedDriver.getCurrentTripId());

        User updatedCustomer = userRepository.findById(customer.getId()).orElseThrow();
        assertEquals(550000.0, updatedCustomer.getTotalSpent());
        assertEquals(1, updatedCustomer.getTotalOrders());
        assertEquals(2L, updatedCustomer.getMembershipTierId());

        UserMembership membership = userMembershipRepository.findByUserId(customer.getId()).orElseThrow();
        assertEquals(55.0, membership.getCurrentPoints());
        assertEquals(2L, membership.getTierId());
        assertEquals(1, membership.getTotalOrders());
    }

    @Test
    void driverCancellingTripReleasesDriverAndUnassignsOrderForReassignment() throws Exception {
        Map<String, Object> payload = baseOrderPayload("delivery", "200 Phạm Văn Đồng", List.of(
                Map.of("productName", "Bánh Canh Cá Lóc", "quantity", 2, "price", 60000.0, "subtotal", 120000.0)
        ));
        MvcResult created = mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(payload)))
                .andExpect(status().isOk())
                .andReturn();
        long orderId = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asLong();

        // Auto-assigns highRatingDriver
        mockMvc.perform(put("/api/orders/" + orderId + "/status?status=preparing")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.driverId").value(highRatingDriver.getId()));

        DeliveryTrip trip = deliveryTripRepository.findByOrderId(orderId).get(0);

        // highRatingDriver cancels trip
        mockMvc.perform(put("/api/delivery-trips/" + trip.getId() + "/status?status=cancelled")
                        .header("Authorization", "Bearer " + driver2Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("cancelled"));

        // Driver released back to available; order.driverId cleared so admin can reassign
        assertEquals("available", driverRepository.findById(highRatingDriver.getId()).orElseThrow().getStatus());
        Order unassignedOrder = orderRepository.findById(orderId).orElseThrow();
        assertNull(unassignedOrder.getDriverId());
        assertEquals("preparing", unassignedOrder.getStatus());

        // Reassign to lowRatingDriver succeeds
        mockMvc.perform(put("/api/orders/" + orderId + "/assign-driver/" + lowRatingDriver.getId())
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.driverId").value(lowRatingDriver.getId()));

        assertEquals("busy", driverRepository.findById(lowRatingDriver.getId()).orElseThrow().getStatus());
    }

    @Test
    void deliveryAreaCalculateFeeRespectsAreaBaseFeeAndFreeShipThreshold() throws Exception {
        DeliveryArea area = new DeliveryArea();
        area.setName("Quận Thủ Đức");
        area.setCenterLat(10.85);
        area.setCenterLng(106.77);
        area.setRadiusKm(8.0);
        area.setBaseFee(18000.0);
        area.setFeePerKm(4000.0);
        area.setMaxDistanceKm(15.0);
        area.setIsActive(true);
        area = deliveryAreaRepository.save(area);

        // Below 150,000 -> area baseFee (18,000)
        mockMvc.perform(get("/api/delivery-areas/calculate-fee?areaId=" + area.getId() + "&subtotal=100000"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.shippingFee").value(18000.0))
                .andExpect(jsonPath("$.freeShipThreshold").value(150000.0))
                .andExpect(jsonPath("$.isFreeShip").value(false))
                .andExpect(jsonPath("$.areaName").value("Quận Thủ Đức"));

        // At or above 150,000 -> free ship
        mockMvc.perform(get("/api/delivery-areas/calculate-fee?areaId=" + area.getId() + "&subtotal=150000"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.shippingFee").value(0.0))
                .andExpect(jsonPath("$.isFreeShip").value(true))
                .andExpect(jsonPath("$.areaName").value("Quận Thủ Đức"));

        // Default fee without areaId
        mockMvc.perform(get("/api/delivery-areas/calculate-fee?subtotal=90000"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.shippingFee").value(15000.0))
                .andExpect(jsonPath("$.isFreeShip").value(false));
    }

    @Test
    void br001RecomputesAuthoritativePricesShippingPromoAndVoucherServerSide() throws Exception {
        Product bowl = new Product();
        bowl.setName("Bánh Canh Cá Lóc Đặc Biệt");
        bowl.setPrice(60000.0);
        bowl.setIsAvailable(true);
        bowl = productRepository.save(bowl);

        DeliveryArea area = new DeliveryArea();
        area.setName("Thủ Đức");
        area.setCenterLat(10.85);
        area.setCenterLng(106.77);
        area.setRadiusKm(8.0);
        area.setBaseFee(20000.0);
        area.setFeePerKm(4000.0);
        area.setMaxDistanceKm(15.0);
        area.setIsActive(true);
        area = deliveryAreaRepository.save(area);

        Promotion promo = new Promotion();
        promo.setCode("SALE10");
        promo.setName("Giảm 10%");
        promo.setDiscountType("percentage");
        promo.setDiscountValue(10.0);
        promo.setMaxDiscount(15000.0);
        promo.setMinOrderAmount(50000.0);
        promo.setUsageLimit(5);
        promo.setUsedCount(0);
        promo.setStartDate(LocalDateTime.now().minusHours(1));
        promo.setEndDate(LocalDateTime.now().plusDays(1));
        promo.setIsActive(true);
        promo = promotionRepository.save(promo);

        MembershipTier vipTier = new MembershipTier();
        vipTier.setName("vip");
        vipTier.setDisplayName("VIP");
        vipTier.setAutoDiscountPercent(5.0);
        vipTier.setIsActive(true);
        vipTier = membershipTierRepository.save(vipTier);
        customer.setMembershipTierId(vipTier.getId());
        userRepository.save(customer);

        MembershipVoucher myVoucher = new MembershipVoucher();
        myVoucher.setUserId(customer.getId());
        myVoucher.setTierId(vipTier.getId());
        myVoucher.setCode("VOUCHER-CUST1");
        myVoucher.setDiscountPercent(10.0);
        myVoucher.setMaxDiscount(20000.0);
        myVoucher.setMinOrderAmount(50000.0);
        myVoucher.setStatus("available");
        myVoucher.setExpiresAt(LocalDateTime.now().plusDays(7));
        myVoucher = membershipVoucherRepository.save(myVoucher);

        User otherCustomer = createUser("khach2", "khach2@test.com", "customer");
        MembershipVoucher otherVoucher = new MembershipVoucher();
        otherVoucher.setUserId(otherCustomer.getId());
        otherVoucher.setTierId(vipTier.getId());
        otherVoucher.setCode("VOUCHER-OTHER");
        otherVoucher.setDiscountPercent(50.0);
        otherVoucher.setMaxDiscount(50000.0);
        otherVoucher.setStatus("available");
        otherVoucher.setExpiresAt(LocalDateTime.now().plusDays(7));
        otherVoucher = membershipVoucherRepository.save(otherVoucher);

        // Using another user's voucher must be rejected with 403
        Map<String, Object> stolenVoucherPayload = baseOrderPayload("delivery", "10 Võ Văn Ngân", List.of(
                Map.of("productId", bowl.getId(), "productName", bowl.getName(), "quantity", 2, "price", 1.0, "subtotal", 2.0)
        ));
        stolenVoucherPayload.put("membershipVoucherId", otherVoucher.getId());
        mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(stolenVoucherPayload)))
                .andExpect(status().isForbidden());

        // Tampered prices (price=1, totalAmount=1, discountAmount=999999) must be overridden by server math:
        // subtotal = 60,000 * 2 = 120,000; shipping = 20,000 (<150k); promo = 10% = 12,000;
        // voucher = 10% = 12,000; membership = 5% = 6,000 -> total = 120,000 + 20,000 - 24,000 - 6,000 = 110,000
        Map<String, Object> tampered = baseOrderPayload("delivery", "10 Võ Văn Ngân", List.of(
                Map.of("productId", bowl.getId(), "productName", bowl.getName(), "quantity", 2, "price", 1.0, "subtotal", 2.0)
        ));
        tampered.put("deliveryAreaId", area.getId());
        tampered.put("discountId", promo.getId());
        tampered.put("membershipVoucherId", myVoucher.getId());
        tampered.put("discountAmount", 999999.0);
        tampered.put("membershipDiscount", 999999.0);
        tampered.put("shippingFee", 0.0);
        tampered.put("totalAmount", 1.0);

        mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(tampered)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.subtotal").value(120000.0))
                .andExpect(jsonPath("$.shippingFee").value(20000.0))
                .andExpect(jsonPath("$.discountAmount").value(24000.0))
                .andExpect(jsonPath("$.membershipDiscount").value(6000.0))
                .andExpect(jsonPath("$.totalAmount").value(110000.0));

        // Voucher atomically marked as used
        MembershipVoucher usedVoucher = membershipVoucherRepository.findById(myVoucher.getId()).orElseThrow();
        assertEquals("used", usedVoucher.getStatus());
        assertNotNull(usedVoucher.getUsedAt());
    }

    @Test
    void br002MomoReusesSingleTransactionAndBlocksUnpaidPreparing() throws Exception {
        Map<String, Object> payload = baseOrderPayload("delivery", "50 Lê Văn Việt", List.of(
                Map.of("productName", "Bánh Canh Cá Lóc", "quantity", 2, "price", 60000.0, "subtotal", 120000.0)
        ));
        payload.put("paymentMethod", "momo");

        MvcResult created = mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(payload)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalAmount").value(135000.0))
                .andReturn();
        long orderId = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asLong();

        // Initially 1 pending transaction created with order
        assertEquals(1, paymentTransactionRepository.findByOrderId(orderId).size());

        // Unpaid MoMo order cannot move to preparing
        mockMvc.perform(put("/api/orders/" + orderId + "/status?status=preparing")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", containsString("MoMo")));

        // Cancel order -> calling /momo/create on cancelled order must return 400
        mockMvc.perform(put("/api/orders/" + orderId + "/status?status=cancelled")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/payments/momo/create")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("orderId", orderId, "amount", 1.0))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", containsString("hủy")));
    }

    @Test
    void br003CancellingOrderRefundsPromotionUsedCountAndMembershipVoucher() throws Exception {
        Promotion promo = new Promotion();
        promo.setCode("REFUND1");
        promo.setName("Giảm 10k");
        promo.setDiscountType("fixed_amount");
        promo.setDiscountValue(10000.0);
        promo.setUsageLimit(1);
        promo.setUsedCount(0);
        promo.setStartDate(LocalDateTime.now().minusHours(1));
        promo.setEndDate(LocalDateTime.now().plusDays(1));
        promo.setIsActive(true);
        promo = promotionRepository.save(promo);

        MembershipTier tier = new MembershipTier();
        tier.setName("loyal");
        tier.setDisplayName("Thân thiết");
        tier.setIsActive(true);
        tier = membershipTierRepository.save(tier);

        MembershipVoucher voucher = new MembershipVoucher();
        voucher.setUserId(customer.getId());
        voucher.setTierId(tier.getId());
        voucher.setCode("VOUCHER-REFUND");
        voucher.setDiscountPercent(10.0);
        voucher.setMaxDiscount(15000.0);
        voucher.setStatus("available");
        voucher.setExpiresAt(LocalDateTime.now().plusDays(5));
        voucher = membershipVoucherRepository.save(voucher);

        Map<String, Object> payload = baseOrderPayload("pickup", null, List.of(
                Map.of("productName", "Bánh Canh Cá Lóc", "quantity", 2, "price", 60000.0, "subtotal", 120000.0)
        ));
        payload.put("discountId", promo.getId());
        payload.put("membershipVoucherId", voucher.getId());

        MvcResult created = mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(payload)))
                .andExpect(status().isOk())
                .andReturn();
        long orderId = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asLong();

        assertEquals(1, promotionRepository.findById(promo.getId()).orElseThrow().getUsedCount());
        assertEquals("used", membershipVoucherRepository.findById(voucher.getId()).orElseThrow().getStatus());

        // Customer cancels pending order -> promo usedCount & voucher both refunded
        mockMvc.perform(put("/api/orders/" + orderId + "/status?status=cancelled")
                        .header("Authorization", "Bearer " + customerToken))
                .andExpect(status().isOk());

        assertEquals(0, promotionRepository.findById(promo.getId()).orElseThrow().getUsedCount());
        MembershipVoucher refunded = membershipVoucherRepository.findById(voucher.getId()).orElseThrow();
        assertEquals("available", refunded.getStatus());
        assertNull(refunded.getUsedAt());
    }

    @Test
    void br004DispatchesWaitingOrderWhenDriverBecomesFreeAndBlocksDeliverySkippingShipping() throws Exception {
        // Put both active drivers offline so order1 enters preparing with no available driver
        highRatingDriver.setStatus("offline");
        lowRatingDriver.setStatus("offline");
        driverRepository.save(highRatingDriver);
        driverRepository.save(lowRatingDriver);

        Map<String, Object> payload = baseOrderPayload("delivery", "99 Hoàng Diệu 2", List.of(
                Map.of("productName", "Bánh Canh Cá Lóc", "quantity", 2, "price", 60000.0, "subtotal", 120000.0)
        ));
        MvcResult created = mockMvc.perform(post("/api/orders")
                        .header("Authorization", "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(payload)))
                .andExpect(status().isOk())
                .andReturn();
        long orderId = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asLong();

        // Moves to preparing without any driver -> driverId is null
        mockMvc.perform(put("/api/orders/" + orderId + "/status?status=preparing")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.driverId").value(nullValue()));

        // Delivery order CANNOT skip shipping (preparing -> completed rejected with 400)
        mockMvc.perform(put("/api/orders/" + orderId + "/status?status=completed")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", containsString("Đang giao hàng")));

        // highRatingDriver switches online (available) -> waiting order is automatically dispatched!
        mockMvc.perform(put("/api/drivers/" + highRatingDriver.getId() + "/status?status=available")
                        .header("Authorization", "Bearer " + driver2Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("busy"));

        Order dispatched = orderRepository.findById(orderId).orElseThrow();
        assertEquals(highRatingDriver.getId(), dispatched.getDriverId());

        // Bring lowRatingDriver online, highRatingDriver picks up (shipping) then cancels trip ->
        // order returns to preparing and auto-assigns to lowRatingDriver (excluding cancelling driver)!
        DeliveryTrip trip1 = deliveryTripRepository.findByOrderId(orderId).get(0);
        mockMvc.perform(put("/api/delivery-trips/" + trip1.getId() + "/status?status=accepted")
                        .header("Authorization", "Bearer " + driver2Token))
                .andExpect(status().isOk());
        mockMvc.perform(put("/api/delivery-trips/" + trip1.getId() + "/status?status=picked_up")
                        .header("Authorization", "Bearer " + driver2Token))
                .andExpect(status().isOk());
        assertEquals("shipping", orderRepository.findById(orderId).orElseThrow().getStatus());

        lowRatingDriver.setStatus("available");
        driverRepository.save(lowRatingDriver);

        mockMvc.perform(put("/api/delivery-trips/" + trip1.getId() + "/status?status=cancelled")
                        .header("Authorization", "Bearer " + driver2Token))
                .andExpect(status().isOk());

        Order reassigned = orderRepository.findById(orderId).orElseThrow();
        assertEquals("preparing", reassigned.getStatus());
        assertEquals(lowRatingDriver.getId(), reassigned.getDriverId());
    }
}
