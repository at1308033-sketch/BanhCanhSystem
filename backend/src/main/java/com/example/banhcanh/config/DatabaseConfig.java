package com.example.banhcanh.config;

import org.springframework.context.annotation.Configuration;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;

@Configuration
public class DatabaseConfig {

    public record ParsedDatabaseUrl(String jdbcUrl, String username, String password) {}

    /**
     * Parses a Railway/Heroku style PostgreSQL URL
     * ({@code postgres://user:pass@host:port/db} or {@code postgresql://...})
     * into a JDBC PostgreSQL URL and credentials.
     *
     * @return parsed result, or {@code null} if the input is not a postgres URI.
     */
    public static ParsedDatabaseUrl parseDatabaseUrl(String databaseUrl) {
        if (databaseUrl == null || databaseUrl.isBlank()) {
            return null;
        }
        String trimmed = databaseUrl.trim();
        if (!trimmed.startsWith("postgres://") && !trimmed.startsWith("postgresql://")) {
            return null;
        }
        URI uri = URI.create(trimmed);
        String host = uri.getHost();
        if (host == null || host.isBlank()) {
            throw new IllegalArgumentException("DATABASE_URL is missing host");
        }
        int port = uri.getPort() > 0 ? uri.getPort() : 5432;
        String path = uri.getRawPath();
        if (path == null || path.isBlank() || "/".equals(path)) {
            throw new IllegalArgumentException("DATABASE_URL is missing database name");
        }

        String username = null;
        String password = null;
        String rawUserInfo = uri.getRawUserInfo();
        if (rawUserInfo != null && !rawUserInfo.isBlank()) {
            int colonIdx = rawUserInfo.indexOf(':');
            if (colonIdx >= 0) {
                username = URLDecoder.decode(rawUserInfo.substring(0, colonIdx), StandardCharsets.UTF_8);
                password = URLDecoder.decode(rawUserInfo.substring(colonIdx + 1), StandardCharsets.UTF_8);
            } else {
                username = URLDecoder.decode(rawUserInfo, StandardCharsets.UTF_8);
            }
        }

        String rawQuery = uri.getRawQuery();
        StringBuilder jdbc = new StringBuilder();
        jdbc.append("jdbc:postgresql://").append(host).append(":").append(port).append(path);
        boolean isInternalOrLocal = host.endsWith(".railway.internal")
                || "localhost".equalsIgnoreCase(host)
                || "127.0.0.1".equals(host);
        String defaultSslMode = isInternalOrLocal ? "sslmode=prefer" : "sslmode=require";
        if (rawQuery != null && !rawQuery.isBlank()) {
            jdbc.append("?").append(rawQuery);
            if (!rawQuery.toLowerCase().contains("sslmode=")) {
                jdbc.append("&").append(defaultSslMode);
            }
        } else {
            jdbc.append("?").append(defaultSslMode);
        }

        return new ParsedDatabaseUrl(jdbc.toString(), username, password);
    }
}
