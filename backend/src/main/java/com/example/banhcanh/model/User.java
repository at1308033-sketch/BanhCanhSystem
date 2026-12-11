package com.example.banhcanh.model;

import com.example.banhcanh.util.CodeFormatUtil;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.Set;

@Data
@Entity
@Table(name = "users")
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_code", length = 20, unique = true)
    private String userCode;

    public String getUserCode() {
        if (this.userCode != null && !this.userCode.isBlank()) {
            return this.userCode;
        }
        return CodeFormatUtil.formatUserCode(this.id);
    }

    @JsonIgnore
    public String getRawUserCode() {
        return this.userCode;
    }

    @Column(nullable = false, unique = true)
    private String username;

    // Accepted on the way in (register/login request bodies) but never serialized back out
    // in any API response — the BCrypt hash has no business leaving the server.
    @JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
    @Column(nullable = false)
    private String password;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(length = 50, nullable = false)
    private String role = "customer";

    @Column(name = "full_name")
    private String fullName;

    @Column(length = 20)
    private String phone;

    @Column(columnDefinition = "TEXT")
    private String address;

    @Column(name = "avatar_url", length = 500)
    private String avatarUrl;

    @Column(name = "total_spent")
    private Double totalSpent = 0.0;

    @Column(name = "total_orders")
    private Integer totalOrders = 0;

    @Column(name = "membership_tier_id")
    private Long membershipTierId = 1L;

    @Column(name = "is_active")
    private Boolean isActive = true;

    @JsonProperty(access = JsonProperty.Access.WRITE_ONLY)
    @Column(name = "token_version")
    private Integer tokenVersion = 0;

    public void bumpTokenVersion() {
        this.tokenVersion = (this.tokenVersion == null ? 0 : this.tokenVersion) + 1;
    }

    @Column(name = "last_login")
    private LocalDateTime lastLogin;

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "updated_at")
    private LocalDateTime updatedAt = LocalDateTime.now();

    @ManyToMany(fetch = FetchType.EAGER)
    @JoinTable(
        name = "user_roles",
        joinColumns = @JoinColumn(name = "user_id"),
        inverseJoinColumns = @JoinColumn(name = "role_id")
    )
    private Set<Role> roles;
}
