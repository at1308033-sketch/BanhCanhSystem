package com.example.banhcanh.csrflocal;

import com.example.banhcanh.repository.UserRepository;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;

@Configuration
@Profile("csrf-local")
public class CsrfLocalSecurity {
    @Bean HttpSessionCsrfTokenRepository localCsrfRepository() { return new HttpSessionCsrfTokenRepository(); }
    @Bean UserDetailsService localFixtureUserDetails(UserRepository users) {
        return username -> {
            var account = users.findByUsername(username).filter(CsrfLocalAccount::isFixture)
                .orElseThrow(() -> new UsernameNotFoundException("Unknown local fixture account"));
            return User.withUsername(account.getUsername()).password(account.getPassword()).roles("CUSTOMER").build();
        };
    }
    @Bean @Order(1)
    SecurityFilterChain localSessionChain(HttpSecurity http, HttpSessionCsrfTokenRepository localCsrfRepository) throws Exception {
        http.securityMatcher("/api/csrf-demo/**")
            .cors(cors -> cors.disable()).requestCache(cache -> cache.disable())
            .authorizeHttpRequests(auth -> auth.requestMatchers("/api/csrf-demo/info", "/api/csrf-demo/csrf").permitAll()
                .anyRequest().authenticated())
            .formLogin(login -> login.loginProcessingUrl("/api/csrf-demo/login")
                .successHandler((req, res, auth) -> res.setStatus(204))
                .failureHandler((req, res, ex) -> res.setStatus(401)).permitAll())
            .logout(logout -> logout.logoutUrl("/api/csrf-demo/logout")
                .logoutSuccessHandler((req, res, auth) -> res.setStatus(204)))
            .exceptionHandling(errors -> errors
                .authenticationEntryPoint((req, res, ex) -> {
                    res.setStatus(401); res.setContentType("application/json");
                    res.getWriter().write("{\"status\":401,\"error\":\"Authentication required\"}");
                })
                .accessDeniedHandler((req, res, ex) -> {
                    res.setStatus(403); res.setContentType("application/json");
                    res.getWriter().write("{\"status\":403,\"error\":\"CSRF token invalid or access denied\"}");
                }));
        http.csrf(csrf -> csrf.csrfTokenRepository(localCsrfRepository)
            .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler()));
        return http.build();
    }
}
