package com.example.banhcanh.csrflocal;

import com.example.banhcanh.controller.UserController;
import com.example.banhcanh.model.User;
import com.example.banhcanh.repository.UserRepository;
import com.example.banhcanh.security.AuthenticatedUser;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import org.springframework.web.bind.annotation.*;

@RestController
@Profile("csrf-local")
@RequestMapping("/api/csrf-demo")
public class CsrfLocalController {
    private final UserRepository users;
    private final UserController userController;
    private final HttpSessionCsrfTokenRepository tokens;
    private final JdbcTemplate jdbc;
    public CsrfLocalController(UserRepository users, UserController userController,
            HttpSessionCsrfTokenRepository localCsrfRepository, JdbcTemplate jdbc) {
        this.users = users; this.userController = userController; this.tokens = localCsrfRepository;
        this.jdbc = jdbc;
    }
    @GetMapping("/info") Map<String, Object> info() {
        return Map.of("mode", "protected", "storage", "database", "table", "users", "persistent", true);
    }
    @GetMapping("/csrf") Map<String, String> csrf(HttpServletRequest request, HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store");
        var token = tokens.loadDeferredToken(request, response).get();
        return Map.of("token", token.getToken(), "headerName", token.getHeaderName());
    }
    private User fixture(Authentication auth) {
        return users.findByUsername(auth.getName()).filter(CsrfLocalAccount::isFixture)
            .orElseThrow(() -> new org.springframework.security.access.AccessDeniedException("Fixture account required"));
    }
    @GetMapping("/profile") User profile(Authentication auth, HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store"); return fixture(auth);
    }
    @PostMapping("/address") ResponseEntity<?> address(@RequestParam String address, Authentication auth) {
        User account = fixture(auth);
        if (address.isBlank() || address.length() > 200) return ResponseEntity.badRequest().body(Map.of("error", "Địa chỉ phải dài 1–200 ký tự"));
        User update = new User(); update.setAddress(address);
        // Same production handler, owner checks, entity and JPA save as normal profile edits.
        return userController.updateUser(account.getId(), update,
            new AuthenticatedUser(account.getId(), account.getUsername(), account.getRole()));
    }
    @PostMapping("/reset") ResponseEntity<?> reset(Authentication auth) { return address(CsrfLocalAccount.INITIAL_ADDRESS, auth); }
    @GetMapping("/database-proof") Map<String, Object> proof(Authentication auth, HttpServletResponse response) {
        User account = fixture(auth);
        response.setHeader("Cache-Control", "no-store");
        var row = jdbc.queryForMap("select id, username, address, updated_at from users where id = ?", account.getId());
        return Map.of("storage", "H2 file on local disk", "table", "users", "query", "SELECT id, username, address, updated_at FROM users WHERE id = ?", "row", row);
    }
}
