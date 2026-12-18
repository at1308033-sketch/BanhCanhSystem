package com.example.banhcanh;

import com.example.banhcanh.csrflab.CsrfLabFixtureSeeder;
import com.example.banhcanh.model.MembershipVoucher;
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
        "spring.datasource.url=jdbc:h2:mem:csrf-lab-secured;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "csrf.lab.mode=secured",
        "csrf.lab.https=false",
        "csrf.lab.cookie-same-site=Strict",
        "csrf.lab.allowed-origins=http://127.0.0.1:3000",
        "csrf.lab.cors-allow-credentials=false"
})
@AutoConfigureMockMvc
@ActiveProfiles("csrf-lab")
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class CsrfLabSecuredTest {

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

    private String fetchCsrfToken(MockHttpSession session) throws Exception {
        MvcResult res = mvc.perform(get("/api/csrf-lab/csrf").session(session))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andReturn();
        return json.readTree(res.getResponse().getContentAsString()).get("token").asText();
    }

    private MockHttpSession loginWithCsrf() throws Exception {
        MockHttpSession session = new MockHttpSession();
        String preLoginToken = fetchCsrfToken(session);
        mvc.perform(post("/api/csrf-lab/login")
                        .session(session)
                        .header("X-CSRF-TOKEN", preLoginToken)
                        .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                        .param("username", CsrfLabFixtureSeeder.USERNAME)
                        .param("password", CsrfLabFixtureSeeder.PASSWORD))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value(CsrfLabFixtureSeeder.USERNAME));
        return session;
    }

    @Test
    void loginWithoutCsrfIsRejectedAndTokenRotatesOnAuthentication() throws Exception {
        MockHttpSession session = new MockHttpSession();
        mvc.perform(post("/api/csrf-lab/login")
                        .session(session)
                        .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                        .param("username", CsrfLabFixtureSeeder.USERNAME)
                        .param("password", CsrfLabFixtureSeeder.PASSWORD))
                .andExpect(status().isForbidden());

        String preLoginToken = fetchCsrfToken(session);
        mvc.perform(post("/api/csrf-lab/login")
                        .session(session)
                        .header("X-CSRF-TOKEN", preLoginToken)
                        .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                        .param("username", CsrfLabFixtureSeeder.USERNAME)
                        .param("password", CsrfLabFixtureSeeder.PASSWORD))
                .andExpect(status().isOk());

        String postLoginToken = fetchCsrfToken(session);
        assertNotEquals(preLoginToken, postLoginToken);

        // Stale pre-login token must be rejected after login rotation
        mvc.perform(post("/api/csrf-lab/orders")
                        .session(session)
                        .header("X-CSRF-TOKEN", preLoginToken)
                        .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                        .param("customerName", "Stale Token")
                        .param("phone", "0900000001")
                        .param("address", "10 Duong Cu"))
                .andExpect(status().isForbidden());
        assertEquals(0, orders.findByUserIdOrderByCreatedAtDesc(fixtureUser.getId()).size());
    }

    @Test
    void missingWrongAndCrossSessionTokensReturn403AndLeaveDatabaseUnchanged() throws Exception {
        MockHttpSession sessionA = loginWithCsrf();
        MockHttpSession sessionB = loginWithCsrf();
        String tokenFromSessionB = fetchCsrfToken(sessionB);

        // 1. Missing CSRF token on form lab endpoint
        mvc.perform(post("/api/csrf-lab/orders")
                        .session(sessionA)
                        .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                        .param("customerName", "Missing Token")
                        .param("phone", "0988888888")
                        .param("address", "99 Duong Thu Nghiem CSRF")
                        .param("productId", String.valueOf(fixtureProduct.getId()))
                        .param("quantity", "1")
                        .param("membershipVoucherId", String.valueOf(fixtureVoucher.getId())))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));

        // 2. Wrong CSRF token
        mvc.perform(post("/api/csrf-lab/orders")
                        .session(sessionA)
                        .header("X-CSRF-TOKEN", "wrong-token-value")
                        .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                        .param("customerName", "Wrong Token")
                        .param("phone", "0988888888")
                        .param("address", "99 Duong Thu Nghiem CSRF"))
                .andExpect(status().isForbidden());

        // 3. Valid token belonging to a DIFFERENT HttpSession
        mvc.perform(post("/api/csrf-lab/orders")
                        .session(sessionA)
                        .header("X-CSRF-TOKEN", tokenFromSessionB)
                        .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                        .param("customerName", "Cross Session Token")
                        .param("phone", "0988888888")
                        .param("address", "99 Duong Thu Nghiem CSRF")
                        .param("membershipVoucherId", String.valueOf(fixtureVoucher.getId())))
                .andExpect(status().isForbidden());

        // 4. Missing CSRF token on JSON /api/orders with session cookie
        String jsonPayload = json.writeValueAsString(Map.of(
                "customerName", "Missing Token JSON",
                "phone", "0900000002",
                "address", "45 Duong JSON",
                "orderType", "delivery",
                "items", List.of(Map.of("productId", fixtureProduct.getId(), "quantity", 1))
        ));
        mvc.perform(post("/api/orders")
                        .session(sessionA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(jsonPayload))
                .andExpect(status().isForbidden());

        assertEquals(0, orders.findByUserIdOrderByCreatedAtDesc(fixtureUser.getId()).size());
        assertEquals("available", vouchers.findById(fixtureVoucher.getId()).orElseThrow().getStatus());
    }

    @Test
    void validSessionBoundCsrfTokenCreatesOrderAndUpdatesVoucherAtomically() throws Exception {
        MockHttpSession session = loginWithCsrf();
        String csrfToken = fetchCsrfToken(session);

        mvc.perform(post("/api/csrf-lab/orders")
                        .session(session)
                        .header("X-CSRF-TOKEN", csrfToken)
                        .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                        .param("customerName", "Khach Hop Le")
                        .param("phone", "0911111111")
                        .param("address", "34 Duong Hop Le")
                        .param("productId", String.valueOf(fixtureProduct.getId()))
                        .param("quantity", "2")
                        .param("membershipVoucherId", String.valueOf(fixtureVoucher.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId").value(fixtureUser.getId()))
                .andExpect(jsonPath("$.address").value("34 Duong Hop Le"))
                .andExpect(jsonPath("$.membershipDiscount").value(10000.0))
                .andExpect(jsonPath("$.discountAmount").value(20000.0));

        assertEquals(1, orders.findByUserIdOrderByCreatedAtDesc(fixtureUser.getId()).size());
        assertEquals("used", vouchers.findById(fixtureVoucher.getId()).orElseThrow().getStatus());

        // Preflight in secured mode does not enable credentials
        mvc.perform(options("/api/csrf-lab/orders")
                        .header("Origin", "http://127.0.0.1:3000")
                        .header("Access-Control-Request-Method", "POST"))
                .andExpect(header().string("Access-Control-Allow-Credentials", nullValue()));
    }

    @Test
    void validationFailureInsideDelegatedOrderControllerRollsBackTransaction() throws Exception {
        MockHttpSession session = loginWithCsrf();
        String csrfToken = fetchCsrfToken(session);

        // Blank address fails OrderController validation after passing CsrfFilter
        mvc.perform(post("/api/csrf-lab/orders")
                        .session(session)
                        .header("X-CSRF-TOKEN", csrfToken)
                        .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                        .param("customerName", "Khach Hop Le")
                        .param("phone", "0911111111")
                        .param("address", "   ")
                        .param("productId", String.valueOf(fixtureProduct.getId()))
                        .param("quantity", "2")
                        .param("membershipVoucherId", String.valueOf(fixtureVoucher.getId())))
                .andExpect(status().isBadRequest());

        assertEquals(0, orders.findByUserIdOrderByCreatedAtDesc(fixtureUser.getId()).size());
        assertEquals("available", vouchers.findById(fixtureVoucher.getId()).orElseThrow().getStatus());
    }
}
