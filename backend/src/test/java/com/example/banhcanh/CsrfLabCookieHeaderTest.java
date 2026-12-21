package com.example.banhcanh;

import com.example.banhcanh.csrflab.CsrfLabFixtureSeeder;
import com.example.banhcanh.csrflab.CsrfLabSecurity;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.*;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Verifies real embedded Tomcat {@code Set-Cookie} headers (HttpOnly and SameSite)
 * for {@code CSRFLAB_SESSION}.
 */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
                "server.address=127.0.0.1",
                "spring.datasource.url=jdbc:h2:mem:csrf-lab-cookie;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
                "spring.datasource.driver-class-name=org.h2.Driver",
                "spring.jpa.hibernate.ddl-auto=create-drop",
                "server.servlet.session.cookie.name=CSRFLAB_SESSION",
                "server.servlet.session.cookie.http-only=true",
                "server.servlet.session.cookie.path=/",
                "csrf.lab.mode=secured",
                "csrf.lab.https=false",
                "csrf.lab.cookie-same-site=Strict",
                "csrf.lab.allowed-origins=http://127.0.0.1:3000"
        }
)
@ActiveProfiles("csrf-lab")
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class CsrfLabCookieHeaderTest {

    @LocalServerPort
    private int port;

    @Autowired
    private TestRestTemplate rest;

    @Test
    void embeddedTomcatEmitsHttpOnlyAndSameSiteOnSessionCookie() {
        String baseUrl = "http://127.0.0.1:" + port;
        ResponseEntity<Map> csrfRes = rest.getForEntity(baseUrl + "/api/csrf-lab/csrf", Map.class);
        assertEquals(HttpStatus.OK, csrfRes.getStatusCode());

        List<String> setCookies = csrfRes.getHeaders().get(HttpHeaders.SET_COOKIE);
        assertNotNull(setCookies, "Expected Set-Cookie header when HttpSessionCsrfTokenRepository creates session");
        String sessionCookie = setCookies.stream()
                .filter(c -> c.startsWith(CsrfLabSecurity.SESSION_COOKIE_NAME + "="))
                .findFirst()
                .orElseThrow(() -> new AssertionError("Missing CSRFLAB_SESSION cookie in " + setCookies));

        assertTrue(sessionCookie.contains("HttpOnly"), "Cookie must be HttpOnly: " + sessionCookie);
        assertTrue(sessionCookie.contains("SameSite=Strict"), "Cookie must emit SameSite=Strict: " + sessionCookie);

        String csrfToken = String.valueOf(csrfRes.getBody().get("token"));
        HttpHeaders loginHeaders = new HttpHeaders();
        loginHeaders.setContentType(MediaType.APPLICATION_JSON);
        loginHeaders.set(HttpHeaders.COOKIE, sessionCookie.split(";", 2)[0]);
        loginHeaders.set("X-CSRF-TOKEN", csrfToken);

        ResponseEntity<Map> loginRes = rest.postForEntity(
                baseUrl + "/api/csrf-lab/login",
                new HttpEntity<>(Map.of(
                        "username", CsrfLabFixtureSeeder.USERNAME,
                        "password", CsrfLabFixtureSeeder.PASSWORD
                ), loginHeaders),
                Map.class
        );
        assertEquals(HttpStatus.OK, loginRes.getStatusCode());
        assertEquals(CsrfLabFixtureSeeder.USERNAME, loginRes.getBody().get("username"));

        // Login must rotate session ID (Session Fixation defense) and preserve HttpOnly + SameSite=Strict
        List<String> postLoginCookies = loginRes.getHeaders().get(HttpHeaders.SET_COOKIE);
        assertNotNull(postLoginCookies, "Expected rotated Set-Cookie header on authentication");
        String rotatedSessionCookie = postLoginCookies.stream()
                .filter(c -> c.startsWith(CsrfLabSecurity.SESSION_COOKIE_NAME + "="))
                .findFirst()
                .orElseThrow(() -> new AssertionError("Missing rotated CSRFLAB_SESSION cookie in " + postLoginCookies));
        assertNotEquals(sessionCookie.split(";", 2)[0], rotatedSessionCookie.split(";", 2)[0],
                "Session ID must rotate after login to prevent session fixation");
        assertTrue(rotatedSessionCookie.contains("HttpOnly"));
        assertTrue(rotatedSessionCookie.contains("SameSite=Strict"));
    }
}
