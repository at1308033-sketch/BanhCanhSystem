package com.example.banhcanh.csrflab;

import com.example.banhcanh.security.JwtAuthenticationFilter;
import java.util.Arrays;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.server.Cookie;
import org.springframework.boot.web.servlet.server.CookieSameSiteSupplier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

/**
 * Isolated Cookie/Session SecurityFilterChain for {@code csrf-lab} only.
 * Leaves {@link com.example.banhcanh.config.SecurityConfig} (@Order 100, JWT Bearer) untouched.
 */
@Configuration
@Profile("csrf-lab")
public class CsrfLabSecurity {

    public static final String SESSION_COOKIE_NAME = "CSRFLAB_SESSION";

    @Bean
    HttpSessionCsrfTokenRepository labCsrfRepository() {
        return new HttpSessionCsrfTokenRepository();
    }

    @Bean
    HttpSessionSecurityContextRepository labSecurityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    @Bean
    CookieSameSiteSupplier labSessionCookieSameSite(
            @Value("${csrf.lab.mode:secured}") String mode,
            @Value("${csrf.lab.https:false}") boolean https,
            @Value("${csrf.lab.cookie-same-site:Lax}") String configuredSameSite) {
        Cookie.SameSite sameSite = resolveSameSite(mode, https, configuredSameSite);
        return CookieSameSiteSupplier.of(sameSite).whenHasName(SESSION_COOKIE_NAME);
    }

    static Cookie.SameSite resolveSameSite(String mode, boolean https, String configuredSameSite) {
        if ("secured".equals(mode)) {
            if ("strict".equalsIgnoreCase(configuredSameSite)) {
                return Cookie.SameSite.STRICT;
            }
            if ("lax".equalsIgnoreCase(configuredSameSite)) {
                return Cookie.SameSite.LAX;
            }
            throw new IllegalStateException("secured mode requires SameSite=Lax or Strict");
        }
        if ("none".equalsIgnoreCase(configuredSameSite)) {
            if (!https) {
                throw new IllegalStateException("SameSite=None requires HTTPS local (csrf.lab.https=true)");
            }
            return Cookie.SameSite.NONE;
        }
        if ("strict".equalsIgnoreCase(configuredSameSite)) {
            return Cookie.SameSite.STRICT;
        }
        return Cookie.SameSite.LAX;
    }

    @Bean
    CorsConfigurationSource labCorsConfigurationSource(
            @Value("${csrf.lab.mode:secured}") String mode,
            @Value("${csrf.lab.allowed-origins:http://127.0.0.1:3000}") String allowedOrigins,
            @Value("${csrf.lab.cors-allow-credentials:false}") boolean corsAllowCredentials) {
        List<String> origins = Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
        if (origins.stream().anyMatch("*"::equals)) {
            throw new IllegalStateException("Wildcard '*' is forbidden in csrf-lab CORS configuration");
        }
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(origins);
        config.setAllowedMethods(List.of("GET", "POST", "OPTIONS"));
        config.setAllowedHeaders(List.of("Content-Type", "X-CSRF-TOKEN", "Authorization"));
        // Never emit wildcard + allowCredentials=true. In secured mode cross-origin credentials stay disabled.
        config.setAllowCredentials("vulnerable".equals(mode) && corsAllowCredentials);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/csrf-lab/**", config);
        source.registerCorsConfiguration("/api/orders", config);
        return source;
    }

    @Bean
    @Order(1)
    SecurityFilterChain labSessionChain(
            HttpSecurity http,
            JwtAuthenticationFilter jwtAuthenticationFilter,
            HttpSessionCsrfTokenRepository labCsrfRepository,
            HttpSessionSecurityContextRepository labSecurityContextRepository,
            CorsConfigurationSource labCorsConfigurationSource,
            @Value("${csrf.lab.mode:secured}") String mode) throws Exception {
        http.securityMatcher("/api/csrf-lab/**", "/api/orders")
                .cors(cors -> cors.configurationSource(labCorsConfigurationSource))
                .requestCache(cache -> cache.disable())
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED))
                .securityContext(sc -> sc.securityContextRepository(labSecurityContextRepository))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/csrf-lab/info", "/api/csrf-lab/csrf").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/csrf-lab/login", "/api/csrf-lab/logout").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/orders").permitAll()
                        .anyRequest().authenticated())
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint((req, res, ex) -> {
                            res.setStatus(401);
                            res.setContentType("application/json;charset=UTF-8");
                            res.getWriter().write("{\"status\":401,\"error\":\"Authentication required\"}");
                        })
                        .accessDeniedHandler((req, res, ex) -> {
                            res.setStatus(403);
                            res.setContentType("application/json;charset=UTF-8");
                            res.getWriter().write("{\"status\":403,\"error\":\"CSRF token invalid or access denied\"}");
                        }));

        if ("vulnerable".equals(mode)) {
            http.csrf(csrf -> csrf.disable());
        } else {
            http.csrf(csrf -> csrf
                    .csrfTokenRepository(labCsrfRepository)
                    .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler()));
        }

        return http.build();
    }
}
