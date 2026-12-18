package com.example.banhcanh;

import com.example.banhcanh.csrflab.CsrfLabFixtureSeeder;
import com.example.banhcanh.model.MembershipVoucher;
import com.example.banhcanh.model.Order;
import com.example.banhcanh.model.Product;
import com.example.banhcanh.model.User;
import com.example.banhcanh.repository.MembershipVoucherRepository;
import com.example.banhcanh.repository.OrderRepository;
import com.example.banhcanh.repository.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
        "server.address=127.0.0.1",
        "spring.datasource.url=jdbc:h2:mem:csrf-lab-vulnerable;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "csrf.lab.mode=vulnerable",
        "csrf.lab.https=false",
        "csrf.lab.cookie-same-site=Lax",
        "csrf.lab.allowed-origins=http://127.0.0.1:3000",
        "csrf.lab.cors-allow-credentials=false"
})
@AutoConfigureMockMvc
@ActiveProfiles("csrf-lab")
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class CsrfLabVulnerableTest {

    @Autowired private MockMvc mvc;
    @Autowired private ObjectMapper json;
    @Autowired private CsrfLabFixtureSeeder seeder;
    @Autowired private UserRepository users;
    @Autowired private OrderRepository orders;
    @Autowired private MembershipVoucherRepository vouchers;

    private User fixtureUser;
    private Product fixtureProduct;
    private MembershipVoucher fixtureVoucher;

    @BeforeEach
    void resetLabState() {
        seeder.resetLabOrdersAndVoucher();
        fixtureUser = users.findByUsername(CsrfLabFixtureSeeder.USERNAME).orElseThrow();
        fixtureProduct = seeder.getFixtureProduct();
        fixtureVoucher = seeder.getFixtureVoucher();
    }

    private MockHttpSession loginWithSessionCookie() throws Exception {
        MvcResult res = mvc.perform(post("/api/csrf-lab/login")
                        .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                        .param("username", CsrfLabFixtureSeeder.USERNAME)
                        .param("password", CsrfLabFixtureSeeder.PASSWORD))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value(CsrfLabFixtureSeeder.USERNAME))
                .andReturn();
        MockHttpSession session = (MockHttpSession) res.getRequest().getSession(false);
        assertNotNull(session);
        return session;
    }

    @Test
    void sessionCookieFormOrderWithoutCsrfTokenSucceedsAndPersistsToDatabase() throws Exception {
        MockHttpSession session = loginWithSessionCookie();
        assertEquals(0, orders.findByUserIdOrderByCreatedAtDesc(fixtureUser.getId()).size());
        assertEquals("available", fixtureVoucher.getStatus());

        mvc.perform(post("/api/csrf-lab/orders")
                        .session(session)
                        .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                        .param("customerName", "Nguoi Nhan Thu Nghiem")
                        .param("phone", "0988888888")
                        .param("address", "99 Duong Thu Nghiem CSRF")
                        .param("productId", String.valueOf(fixtureProduct.getId()))
                        .param("quantity", "2")
                        .param("membershipVoucherId", String.valueOf(fixtureVoucher.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId").value(fixtureUser.getId()))
                .andExpect(jsonPath("$.address").value("99 Duong Thu Nghiem CSRF"))
                .andExpect(jsonPath("$.membershipDiscount").value(10000.0))
                .andExpect(jsonPath("$.discountAmount").value(20000.0));

        List<Order> persisted = orders.findByUserIdOrderByCreatedAtDesc(fixtureUser.getId());
        assertEquals(1, persisted.size());
        assertEquals("99 Duong Thu Nghiem CSRF", persisted.get(0).getAddress());
        assertEquals(fixtureUser.getId(), persisted.get(0).getUserId());

        MembershipVoucher updatedVoucher = vouchers.findById(fixtureVoucher.getId()).orElseThrow();
        assertEquals("used", updatedVoucher.getStatus());
        assertNotNull(updatedVoucher.getUsedAt());

        mvc.perform(get("/api/csrf-lab/order-evidence").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mode").value("vulnerable"))
                .andExpect(jsonPath("$.orderCount").value(1))
                .andExpect(jsonPath("$.orders[0].address").value("99 Duong Thu Nghiem CSRF"))
                .andExpect(jsonPath("$.vouchers[0].status").value("used"));
    }

    @Test
    void jsonOrderEndpointRejectsFormUrlencodedWith415AndAcceptsJsonWithSessionInVulnerableMode() throws Exception {
        MockHttpSession session = loginWithSessionCookie();

        // Native HTML <form> submission (application/x-www-form-urlencoded) to /api/orders fails 415
        mvc.perform(post("/api/orders")
                        .session(session)
                        .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                        .param("customerName", "Form Test")
                        .param("phone", "0900000001")
                        .param("address", "123 Form"))
                .andExpect(status().isUnsupportedMediaType());
        assertEquals(0, orders.findByUserIdOrderByCreatedAtDesc(fixtureUser.getId()).size());

        // application/json with session cookie succeeds without CSRF token when csrf is disabled
        String payload = json.writeValueAsString(Map.of(
                "customerName", "JSON Lab Order",
                "phone", "0900000002",
                "address", "45 Duong JSON Lab",
                "orderType", "delivery",
                "items", List.of(Map.of("productId", fixtureProduct.getId(), "quantity", 1))
        ));
        mvc.perform(post("/api/orders")
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId").value(fixtureUser.getId()));
        assertEquals(1, orders.findByUserIdOrderByCreatedAtDesc(fixtureUser.getId()).size());
    }

    @Test
    void anonymousRequestCannotCallLabOrderEndpointAndUntrustedCorsPreflightIsNotAllowed() throws Exception {
        mvc.perform(post("/api/csrf-lab/orders")
                        .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                        .param("customerName", "Anon")
                        .param("phone", "0900000000")
                        .param("address", "Anon"))
                .andExpect(status().isUnauthorized());

        mvc.perform(options("/api/orders")
                        .header("Origin", "https://other.verify.local:9443")
                        .header("Access-Control-Request-Method", "POST")
                        .header("Access-Control-Request-Headers", "content-type"))
                .andExpect(header().string("Access-Control-Allow-Origin", nullValue()))
                .andExpect(header().string("Access-Control-Allow-Credentials", nullValue()));
    }
}
