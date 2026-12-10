package com.example.banhcanh.config;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

import java.util.HashMap;
import java.util.Map;

/**
 * Translates Railway's {@code DATABASE_URL} ({@code postgres://...} / {@code postgresql://...})
 * into standard {@code spring.datasource.*} properties when {@code SPRING_DATASOURCE_URL} is not set
 * and the active test/app config is not already targeting H2.
 */
public class DatabaseUrlEnvironmentPostProcessor implements EnvironmentPostProcessor {

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        String explicitJdbcUrl = environment.getProperty("SPRING_DATASOURCE_URL");
        if (explicitJdbcUrl != null && !explicitJdbcUrl.isBlank()) {
            return;
        }

        String configuredUrl = environment.getProperty("spring.datasource.url");
        if (configuredUrl != null && configuredUrl.startsWith("jdbc:h2:")) {
            return;
        }

        String databaseUrl = environment.getProperty("DATABASE_URL");
        DatabaseConfig.ParsedDatabaseUrl parsed = DatabaseConfig.parseDatabaseUrl(databaseUrl);
        if (parsed == null) {
            return;
        }

        Map<String, Object> props = new HashMap<>();
        props.put("spring.datasource.url", parsed.jdbcUrl());
        props.put("spring.datasource.driver-class-name", "org.postgresql.Driver");
        if (parsed.username() != null) {
            props.put("spring.datasource.username", parsed.username());
        }
        if (parsed.password() != null) {
            props.put("spring.datasource.password", parsed.password());
        }
        environment.getPropertySources().addFirst(new MapPropertySource("railwayDatabaseUrl", props));
    }
}
