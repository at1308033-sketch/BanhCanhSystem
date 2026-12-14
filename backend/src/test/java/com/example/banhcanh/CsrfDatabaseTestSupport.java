package com.example.banhcanh;

import com.example.banhcanh.csrflocal.CsrfLocalAccount;
import com.example.banhcanh.repository.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

abstract class CsrfDatabaseTestSupport {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired UserRepository users;
    String token(MockHttpSession session) throws Exception {
        var result = mvc.perform(get("/api/csrf-demo/csrf").session(session)).andExpect(status().isOk()).andReturn();
        return json.readTree(result.getResponse().getContentAsString()).get("token").asText();
    }
    MockHttpSession login() throws Exception {
        var session = new MockHttpSession();
        mvc.perform(post("/api/csrf-demo/login").session(session).header("X-CSRF-TOKEN", token(session))
            .param("username", CsrfLocalAccount.USERNAME).param("password", "demo-only"))
            .andExpect(status().isNoContent());
        return session;
    }
    String databaseAddress() {
        return jdbc.queryForObject("select address from users where username = ?", String.class, CsrfLocalAccount.USERNAME);
    }
    void resetRow() {
        jdbc.update("update users set address = ? where username = ?", CsrfLocalAccount.INITIAL_ADDRESS, CsrfLocalAccount.USERNAME);
    }
}
