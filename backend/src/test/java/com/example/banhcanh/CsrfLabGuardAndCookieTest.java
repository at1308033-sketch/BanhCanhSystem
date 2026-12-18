package com.example.banhcanh;

import com.example.banhcanh.config.SecurityConfig;
import com.example.banhcanh.csrflab.CsrfLabEnvironmentGuard;
import com.example.banhcanh.csrflab.CsrfLabSecurity;
import com.example.banhcanh.security.JwtAuthenticationFilter;
import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.Test;
import org.springframework.boot.web.server.Cookie;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.cors.CorsConfiguration;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;

class CsrfLabGuardAndCookieTest {

    private MockEnvironment validLabEnv(String mode) {
        return new MockEnvironment()
                .withProperty("server.address", "127.0.0.1")
                .withProperty("spring.datasource.url", "jdbc:h2:file:./.local/csrf-lab;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE")
                .withProperty("spring.datasource.driver-class-name", "org.h2.Driver")
                .withProperty("csrf.lab.mode", mode)
                .withProperty("csrf.lab.allowed-origins", "http://127.0.0.1:3000")
                .withProperty("csrf.lab.cookie-same-site", "Lax")
                .withProperty("server.servlet.session.cookie.secure", "false");
    }

    @Test
    void acceptsValidVulnerableAndSecuredConfigurations() {
        assertDoesNotThrow(() -> CsrfLabEnvironmentGuard.validate(validLabEnv("vulnerable")));
        assertDoesNotThrow(() -> CsrfLabEnvironmentGuard.validate(validLabEnv("secured")));
    }

    @Test
    void rejectsProductionProfilesNonLoopbackNonH2AndWildcardCors() {
        MockEnvironment prodEnv = validLabEnv("secured");
        prodEnv.setActiveProfiles("csrf-lab", "prod");
        assertThrows(IllegalStateException.class, () -> CsrfLabEnvironmentGuard.validate(prodEnv));

        MockEnvironment nonLoopback = validLabEnv("secured").withProperty("server.address", "0.0.0.0");
        assertThrows(IllegalStateException.class, () -> CsrfLabEnvironmentGuard.validate(nonLoopback));

        MockEnvironment dbUrl = validLabEnv("secured").withProperty("DATABASE_URL", "postgres://user:pass@host/db");
        assertThrows(IllegalStateException.class, () -> CsrfLabEnvironmentGuard.validate(dbUrl));

        MockEnvironment pgJdbc = validLabEnv("secured").withProperty("spring.datasource.url", "jdbc:postgresql://localhost/banhcanh");
        assertThrows(IllegalStateException.class, () -> CsrfLabEnvironmentGuard.validate(pgJdbc));

        MockEnvironment wildcardCors = validLabEnv("vulnerable").withProperty("csrf.lab.allowed-origins", "*");
        assertThrows(IllegalStateException.class, () -> CsrfLabEnvironmentGuard.validate(wildcardCors));
    }

    @Test
    void rejectsSameSiteNoneWithoutSecureAndRejectsSameSiteNoneInSecuredMode() {
        MockEnvironment noneNoSecure = validLabEnv("vulnerable")
                .withProperty("csrf.lab.cookie-same-site", "None")
                .withProperty("server.servlet.session.cookie.secure", "false");
        assertThrows(IllegalStateException.class, () -> CsrfLabEnvironmentGuard.validate(noneNoSecure));

        MockEnvironment noneSecured = validLabEnv("secured")
                .withProperty("csrf.lab.cookie-same-site", "None")
                .withProperty("server.servlet.session.cookie.secure", "true");
        assertThrows(IllegalStateException.class, () -> CsrfLabEnvironmentGuard.validate(noneSecured));

        MockEnvironment noneWithHttps = validLabEnv("vulnerable")
                .withProperty("csrf.lab.cookie-same-site", "None")
                .withProperty("server.servlet.session.cookie.secure", "true");
        assertDoesNotThrow(() -> CsrfLabEnvironmentGuard.validate(noneWithHttps));
    }

    @Test
    void resolvesSameSitePoliciesPerModeAndHttps() throws Exception {
        var method = CsrfLabSecurity.class.getDeclaredMethod("resolveSameSite", String.class, boolean.class, String.class);
        method.setAccessible(true);

        assertEquals(Cookie.SameSite.NONE, method.invoke(null, "vulnerable", true, "None"));
        assertEquals(Cookie.SameSite.LAX, method.invoke(null, "vulnerable", false, "Lax"));
        assertEquals(Cookie.SameSite.STRICT, method.invoke(null, "secured", false, "Strict"));
        assertEquals(Cookie.SameSite.LAX, method.invoke(null, "secured", true, "Lax"));
    }

    @Test
    void mainSecurityConfigDisablesCorsCredentialsWhenWildcardOriginPatternUsed() {
        SecurityConfig config = new SecurityConfig(mock(JwtAuthenticationFilter.class), "*");
        CorsConfiguration cors = config.corsConfigurationSource().getCorsConfiguration((HttpServletRequest) new MockHttpServletRequest());
        assertNotNull(cors);
        assertEquals(Boolean.FALSE, cors.getAllowCredentials());
    }
}
