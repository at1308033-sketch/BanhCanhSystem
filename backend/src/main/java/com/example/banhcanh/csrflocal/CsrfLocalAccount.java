package com.example.banhcanh.csrflocal;

import com.example.banhcanh.model.User;
import com.example.banhcanh.repository.UserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Profile("csrf-local")
@Order(100)
public class CsrfLocalAccount implements CommandLineRunner {
    public static final String USERNAME = "csrf_demo";
    public static final String EMAIL = "csrf-demo@local.test";
    public static final String INITIAL_ADDRESS = "12 Duong Ban Dau (du lieu gia)";
    private final UserRepository users;
    private final PasswordEncoder encoder;
    public CsrfLocalAccount(UserRepository users, PasswordEncoder encoder) { this.users = users; this.encoder = encoder; }
    public static boolean isFixture(User user) {
        return USERNAME.equals(user.getUsername()) && EMAIL.equals(user.getEmail())
            && "customer".equals(user.getRole()) && Boolean.TRUE.equals(user.getIsActive());
    }
    @Override @Transactional public void run(String... args) {
        User existing = users.findByUsername(USERNAME).orElse(null);
        if (existing != null) {
            if (!isFixture(existing)) throw new IllegalStateException("Reserved CSRF fixture name collision");
            return; // Never reset persisted address or password on startup.
        }
        User user = new User();
        user.setUsername(USERNAME); user.setEmail(EMAIL); user.setRole("customer");
        user.setFullName("Khách thử nghiệm CSRF"); user.setPhone("0900000000");
        user.setAddress(INITIAL_ADDRESS); user.setPassword(encoder.encode("demo-only"));
        users.save(user);
    }
}
