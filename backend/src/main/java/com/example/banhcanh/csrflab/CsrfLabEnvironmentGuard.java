package com.example.banhcanh.csrflab;

import java.util.Arrays;
import java.util.Map;
import java.util.Set;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.context.config.ConfigDataEnvironmentPostProcessor;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.Ordered;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

/**
 * Fail-fast environment guard for {@code csrf-lab} before DataSource or JPA initialization.
 * Prevents the lab profile from ever running in production, binding non-loopback addresses,
 * connecting to non-H2 databases, or using wildcard CORS with credentials.
 */
public class CsrfLabEnvironmentGuard implements EnvironmentPostProcessor, Ordered {

    private static final Set<String> FORBIDDEN_PROFILES = Set.of(
            "prod", "production", "railway", "render", "staging"
    );

    @Override
    public int getOrder() {
        return ConfigDataEnvironmentPostProcessor.ORDER + 1;
    }

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment env, SpringApplication application) {
        if (!Arrays.asList(env.getActiveProfiles()).contains("csrf-lab")) {
            return;
        }
        validate(env);
        env.getPropertySources().addFirst(new MapPropertySource("csrfLabIsolation", Map.of(
                "app.seed-demo-admins", false,
                "app.seed-initial-data", false,
                "momo.allow-mock", false,
                "spring.mail.host", "",
                "spring.mail.username", "",
                "spring.mail.password", "",
                "s3.access-key", "",
                "s3.secret-key", "",
                "s3.endpoint", ""
        )));
    }

    public static void validate(ConfigurableEnvironment env) {
        if (Arrays.stream(env.getActiveProfiles())
                .map(String::toLowerCase)
                .anyMatch(FORBIDDEN_PROFILES::contains)) {
            throw new IllegalStateException("csrf-lab cannot be combined with any deployment profile");
        }

        if (!"127.0.0.1".equals(env.getProperty("server.address"))) {
            throw new IllegalStateException("csrf-lab requires server.address=127.0.0.1");
        }

        String databaseUrlEnv = env.getProperty("DATABASE_URL");
        if (databaseUrlEnv != null && !databaseUrlEnv.isBlank()) {
            throw new IllegalStateException("Unset DATABASE_URL before starting csrf-lab");
        }

        String jdbcUrl = env.getProperty("spring.datasource.url", "");
        if (!jdbcUrl.matches("jdbc:h2:(file:\\./\\.local/csrf-lab(-[a-z0-9-]+)?|mem:csrf-lab-[a-z0-9-]+)(;.*)?")) {
            throw new IllegalStateException("csrf-lab requires an isolated local H2 JDBC URL");
        }

        if (!"org.h2.Driver".equals(env.getProperty("spring.datasource.driver-class-name"))) {
            throw new IllegalStateException("csrf-lab requires org.h2.Driver");
        }

        String mode = env.getProperty("csrf.lab.mode", "secured");
        if (!"vulnerable".equals(mode) && !"secured".equals(mode)) {
            throw new IllegalStateException("csrf.lab.mode must be either 'vulnerable' or 'secured'");
        }

        String origins = env.getProperty("csrf.lab.allowed-origins", "");
        if (Arrays.stream(origins.split(",")).map(String::trim).anyMatch("*"::equals)) {
            throw new IllegalStateException("csrf-lab forbids wildcard '*' in csrf.lab.allowed-origins");
        }

        String sameSite = env.getProperty("csrf.lab.cookie-same-site", "Lax").trim();
        if (!Set.of("none", "lax", "strict").contains(sameSite.toLowerCase())) {
            throw new IllegalStateException("csrf.lab.cookie-same-site must be None, Lax, or Strict");
        }

        if ("secured".equals(mode) && "none".equalsIgnoreCase(sameSite)) {
            throw new IllegalStateException("secured mode forbids SameSite=None");
        }

        boolean secureCookie = Boolean.parseBoolean(env.getProperty("server.servlet.session.cookie.secure", "false"));
        if ("none".equalsIgnoreCase(sameSite) && !secureCookie) {
            throw new IllegalStateException("SameSite=None requires server.servlet.session.cookie.secure=true (HTTPS local)");
        }
    }
}
