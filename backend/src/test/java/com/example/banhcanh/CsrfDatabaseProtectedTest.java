package com.example.banhcanh;

import com.example.banhcanh.csrflocal.CsrfLocalAccount;
import com.example.banhcanh.security.JwtUtil;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.mock.web.MockHttpSession;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"spring.datasource.url=jdbc:h2:file:./.local/csrf-test-protected;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE", "csrf.local.mode=protected", "app.seed-initial-data=false"})
@AutoConfigureMockMvc
@ActiveProfiles("csrf-local")
class CsrfDatabaseProtectedTest extends CsrfDatabaseTestSupport {
    @Autowired JwtUtil jwt;
    @Autowired CsrfLocalAccount seeder;
    @BeforeEach void reset() { resetRow(); }
    @Test void missingOrInvalidTokenDoesNotWriteDatabase() throws Exception {
        var session = login();
        mvc.perform(post("/api/csrf-demo/address").session(session).param("address", "forged"))
            .andExpect(status().isForbidden());
        assertEquals(CsrfLocalAccount.INITIAL_ADDRESS, databaseAddress());
        mvc.perform(post("/api/csrf-demo/address").session(session).header("X-CSRF-TOKEN", "wrong")
            .param("address", "forged")).andExpect(status().isForbidden());
        assertEquals(CsrfLocalAccount.INITIAL_ADDRESS, databaseAddress());
    }
    @Test void tokenFromAnotherSessionDoesNotWriteDatabase() throws Exception {
        var session = login(); var other = login();
        mvc.perform(post("/api/csrf-demo/address").session(session).header("X-CSRF-TOKEN", token(other))
            .param("address", "forged")).andExpect(status().isForbidden());
        assertEquals(CsrfLocalAccount.INITIAL_ADDRESS, databaseAddress());
    }
    @Test void legitimateUpdateUsesRealUserRowAndProductionReadEndpoint() throws Exception {
        var session = login();
        mvc.perform(post("/api/csrf-demo/address").session(session).header("X-CSRF-TOKEN", token(session))
            .param("address", "persisted in actual users table")).andExpect(status().isOk());
        assertEquals("persisted in actual users table", databaseAddress());
        var user = users.findByUsername(CsrfLocalAccount.USERNAME).orElseThrow();
        assertNotEquals("demo-only", user.getPassword());
        mvc.perform(get("/api/users/" + user.getId()).header("Authorization", "Bearer " + jwt.generateToken(user.getId(), user.getUsername(), user.getRole())))
            .andExpect(status().isOk()).andExpect(jsonPath("$.address").value(databaseAddress()));
        mvc.perform(get("/api/csrf-demo/database-proof").session(session))
            .andExpect(status().isOk()).andExpect(jsonPath("$.table").value("users"))
            .andExpect(jsonPath("$.row.address").value(databaseAddress()));
    }
    @Test void logoutAndReseedingDoNotEraseDatabaseAddress() throws Exception {
        var session = login();
        mvc.perform(post("/api/csrf-demo/address").session(session).header("X-CSRF-TOKEN", token(session))
            .param("address", "durable address")).andExpect(status().isOk());
        mvc.perform(post("/api/csrf-demo/logout").session(session).header("X-CSRF-TOKEN", token(session)))
            .andExpect(status().isNoContent());
        assertTrue(session.isInvalid());
        seeder.run(); assertEquals("durable address", databaseAddress());
        mvc.perform(get("/api/csrf-demo/profile").session(login()))
            .andExpect(jsonPath("$.address").value("durable address"));
    }
    @Test void tokenAloneIsNotAuthenticationAndSessionDoesNotAuthorizeNormalApi() throws Exception {
        var anonymous = new MockHttpSession();
        mvc.perform(post("/api/csrf-demo/address").session(anonymous).header("X-CSRF-TOKEN", token(anonymous))
            .param("address", "forged")).andExpect(status().isUnauthorized());
        var account = users.findByUsername(CsrfLocalAccount.USERNAME).orElseThrow();
        mvc.perform(get("/api/users/" + account.getId()).session(login())).andExpect(status().isForbidden());
        assertEquals(CsrfLocalAccount.INITIAL_ADDRESS, databaseAddress());
    }
    @Test void getCannotChangeAddress() throws Exception {
        var session = login();
        mvc.perform(get("/api/csrf-demo/profile?address=forged").session(session)).andExpect(status().isOk());
        assertEquals(CsrfLocalAccount.INITIAL_ADDRESS, databaseAddress());
    }
    @Test void wrongCredentialsCannotAccessDatabaseProof() throws Exception {
        var session = new MockHttpSession();
        mvc.perform(post("/api/csrf-demo/login").session(session).header("X-CSRF-TOKEN", token(session))
            .param("username", "admin").param("password", "demo-only")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/csrf-demo/database-proof").session(session)).andExpect(status().isUnauthorized());
    }
}
