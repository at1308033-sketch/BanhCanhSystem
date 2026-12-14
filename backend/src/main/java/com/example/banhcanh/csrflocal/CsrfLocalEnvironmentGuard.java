package com.example.banhcanh.csrflocal;

import java.util.Arrays;
import java.util.Map;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.context.config.ConfigDataEnvironmentPostProcessor;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.Ordered;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

/** Validate before DataSource/ORM initialization, not after connecting to a database. */
public class CsrfLocalEnvironmentGuard implements EnvironmentPostProcessor, Ordered {
    @Override public int getOrder() { return ConfigDataEnvironmentPostProcessor.ORDER + 1; }
    @Override public void postProcessEnvironment(ConfigurableEnvironment env, SpringApplication app) {
        if (!Arrays.asList(env.getActiveProfiles()).contains("csrf-local")) return;
        validate(env);
        // No external gateway, email or object storage in this local fixture profile.
        env.getPropertySources().addFirst(new MapPropertySource("csrfLocalIsolation", Map.of(
            "app.seed-demo-admins", false, "momo.allow-mock", false,
            "spring.mail.host", "", "spring.mail.username", "", "spring.mail.password", "",
            "s3.access-key", "", "s3.secret-key", "", "s3.endpoint", "")));
    }
    public static void validate(ConfigurableEnvironment env) {
        if (Arrays.stream(env.getActiveProfiles()).anyMatch(p ->
                java.util.Set.of("prod", "production", "railway", "render").contains(p))) {
            throw new IllegalStateException("csrf-local cannot be combined with a deployment profile");
        }
        if (!"127.0.0.1".equals(env.getProperty("server.address"))) {
            throw new IllegalStateException("csrf-local requires server.address=127.0.0.1");
        }
        String url = env.getProperty("spring.datasource.url", "");
        if (!url.matches("jdbc:h2:file:\\./\\.local/csrf-[a-z0-9-]+(;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE)?")) {
            throw new IllegalStateException("csrf-local requires its dedicated H2 file under .local/csrf-*");
        }
        if (!"org.h2.Driver".equals(env.getProperty("spring.datasource.driver-class-name"))) {
            throw new IllegalStateException("csrf-local requires the H2 driver");
        }
        if (env.getProperty("DATABASE_URL") != null && !env.getProperty("DATABASE_URL", "").isBlank()) {
            throw new IllegalStateException("Unset DATABASE_URL before starting csrf-local");
        }
        if (!"protected".equals(env.getProperty("csrf.local.mode", "protected"))) {
            throw new IllegalStateException("csrf-local requires CSRF protection");
        }
    }
}
