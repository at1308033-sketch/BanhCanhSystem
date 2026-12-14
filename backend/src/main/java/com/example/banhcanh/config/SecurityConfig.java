package com.example.banhcanh.config;

import com.example.banhcanh.security.JwtAuthenticationFilter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final String allowedOrigins;

    public SecurityConfig(
            JwtAuthenticationFilter jwtAuthenticationFilter,
            @Value("${cors.allowed-origins:*}") String allowedOrigins) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
        this.allowedOrigins = allowedOrigins;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        List<String> origins = Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
        config.setAllowedOriginPatterns(origins.isEmpty() ? List.of("*") : origins);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        // This API authenticates only explicit Bearer headers, never browser cookies.
        // Do not opt cross-origin clients into ambient cookie authentication.
        config.setAllowCredentials(false);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    @Bean
    @Order(100)
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
                // Safe only while JwtAuthenticationFilter accepts Authorization headers exclusively.
                // Cookie/session authentication must use a separate chain with CSRF enabled.
                .csrf(csrf -> csrf.disable())
                .cors(cors -> {
                })
                .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .requestCache(cache -> cache.disable())
                // Logout is client-side Bearer removal; no implicit session logout endpoint.
                .logout(logout -> logout.disable())
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()

                        // ==== PUBLIC endpoints ====
                        .requestMatchers(HttpMethod.GET, "/api/health").permitAll()
                        .requestMatchers("/api/auth/register", "/api/auth/login", "/api/auth/forgot-password",
                                "/api/auth/reset-password", "/api/auth/me")
                        .permitAll()
                        .requestMatchers(HttpMethod.GET,
                                "/api/products/**", "/api/categories/**", "/api/promotions", "/api/promotions/*",
                                "/api/reviews/**", "/api/product-options/**", "/api/delivery-areas/**",
                                "/api/membership-tiers/**", "/api/upload/presigned")
                        .permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/promotions/*/validate").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/orders").permitAll()
                        .requestMatchers("/api/payments/momo/**").permitAll()
                        .requestMatchers("/api/uploads/**").permitAll()

                        // ==== Authenticated voucher consumption (controller enforces owner or admin) ====
                        .requestMatchers(HttpMethod.PUT, "/api/memberships/vouchers/*/use").authenticated()

                        // ==== Driver & Admin operational endpoints ====
                        .requestMatchers(HttpMethod.GET, "/api/orders")
                        .hasAnyRole("ADMIN", "SUPER_ADMIN", "DRIVER")
                        .requestMatchers(HttpMethod.PUT, "/api/drivers/*/status", "/api/drivers/*/location")
                        .hasAnyRole("ADMIN", "SUPER_ADMIN", "DRIVER")
                        .requestMatchers(HttpMethod.PUT, "/api/delivery-trips/*/status",
                                "/api/delivery-trips/*/location")
                        .hasAnyRole("ADMIN", "SUPER_ADMIN", "DRIVER")

                        // ==== ADMIN / SUPER_ADMIN only ====
                        .requestMatchers(HttpMethod.POST,
                                "/api/products", "/api/categories", "/api/product-options", "/api/promotions",
                                "/api/membership-tiers", "/api/delivery-areas", "/api/drivers/register", "/api/drivers",
                                "/api/upload/image", "/api/delivery-trips", "/api/invoices", "/api/invoice-details",
                                "/api/payments", "/api/memberships/*",
                                "/api/memberships/admin/vouchers", "/api/memberships/admin/vouchers/batch",
                                "/api/tables", "/api/tables/**")
                        .hasAnyRole("ADMIN", "SUPER_ADMIN")
                        .requestMatchers(HttpMethod.PUT,
                                "/api/products/**", "/api/categories/**", "/api/product-options/**",
                                "/api/promotions/**",
                                "/api/membership-tiers/**", "/api/delivery-areas/**", "/api/drivers/**",
                                "/api/orders/*/assign-driver/**", "/api/orders/*/progress",
                                "/api/users/*/role", "/api/users/*/toggle-active", "/api/users/*/admin-reset-password",
                                "/api/invoices/**", "/api/payments/*/status", "/api/memberships/vouchers/**",
                                "/api/tables/**")
                        .hasAnyRole("ADMIN", "SUPER_ADMIN")
                        .requestMatchers(HttpMethod.DELETE,
                                "/api/products/**", "/api/categories/**", "/api/product-options/**",
                                "/api/promotions/**",
                                "/api/membership-tiers/**", "/api/delivery-areas/**", "/api/drivers/**",
                                "/api/users/**", "/api/tables/**")
                        .hasAnyRole("ADMIN", "SUPER_ADMIN")
                        .requestMatchers(HttpMethod.GET,
                                "/api/users", "/api/orders/stats", "/api/invoices/**",
                                "/api/invoice-details/**", "/api/order-history/**", "/api/payments",
                                "/api/payments/order/**",
                                "/api/delivery-trips", "/api/memberships/admin/**",
                                "/api/tables", "/api/tables/**")
                        .hasAnyRole("ADMIN", "SUPER_ADMIN")
                        .requestMatchers("/api/roles/**", "/api/permissions/**", "/api/role-permissions/**",
                                "/api/users/*/roles/**", "/api/users/current/permissions")
                        .hasAnyRole("ADMIN", "SUPER_ADMIN")

                        // ==== Remaining endpoints require authentication (controllers enforce ownership) ====
                        .anyRequest().authenticated())
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }
}
