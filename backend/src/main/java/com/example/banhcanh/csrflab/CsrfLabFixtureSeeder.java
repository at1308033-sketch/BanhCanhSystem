package com.example.banhcanh.csrflab;

import com.example.banhcanh.model.*;
import com.example.banhcanh.repository.*;
import com.example.banhcanh.util.CodeFormatUtil;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Seeds isolated synthetic test fixtures for {@code csrf-lab} in local H2 only.
 * Never alters non-fixture users or non-lab orders.
 */
@Component
@Profile("csrf-lab")
@Order(100)
public class CsrfLabFixtureSeeder implements CommandLineRunner {

    public static final String USERNAME = "csrf_lab_customer";
    public static final String PASSWORD = "lab-only";
    public static final String EMAIL = "csrf-lab@local.test";
    public static final String INITIAL_ADDRESS = "10 Duong Thu Nghiem, Quan 1";
    public static final String PRODUCT_NAME = "Bánh Canh Cá Lóc Lab";
    public static final String VOUCHER_CODE = "LAB-VOUCHER-20";
    public static final String TIER_NAME = "silver_lab";

    private final UserRepository users;
    private final ProductRepository products;
    private final MembershipTierRepository tiers;
    private final MembershipVoucherRepository vouchers;
    private final OrderRepository orders;
    private final InvoiceRepository invoices;
    private final InvoiceDetailRepository invoiceDetails;
    private final PaymentTransactionRepository transactions;
    private final OrderStatusHistoryRepository histories;
    private final PasswordEncoder encoder;

    public CsrfLabFixtureSeeder(
            UserRepository users,
            ProductRepository products,
            MembershipTierRepository tiers,
            MembershipVoucherRepository vouchers,
            OrderRepository orders,
            InvoiceRepository invoices,
            InvoiceDetailRepository invoiceDetails,
            PaymentTransactionRepository transactions,
            OrderStatusHistoryRepository histories,
            PasswordEncoder encoder) {
        this.users = users;
        this.products = products;
        this.tiers = tiers;
        this.vouchers = vouchers;
        this.orders = orders;
        this.invoices = invoices;
        this.invoiceDetails = invoiceDetails;
        this.transactions = transactions;
        this.histories = histories;
        this.encoder = encoder;
    }

    public static boolean isFixture(User user) {
        return user != null
                && USERNAME.equals(user.getUsername())
                && EMAIL.equals(user.getEmail())
                && "customer".equals(user.getRole())
                && Boolean.TRUE.equals(user.getIsActive());
    }

    @Override
    @Transactional
    public void run(String... args) {
        MembershipTier tier = ensureTier();
        User customer = ensureFixtureUser(tier);
        ensureFixtureProduct();
        ensureFixtureVoucher(customer, tier);
    }

    @Transactional
    public void resetLabOrdersAndVoucher() {
        User customer = users.findByUsername(USERNAME).filter(CsrfLabFixtureSeeder::isFixture)
                .orElseThrow(() -> new IllegalStateException("Missing csrf_lab_customer fixture"));

        List<com.example.banhcanh.model.Order> labOrders = orders.findByUserIdOrderByCreatedAtDesc(customer.getId());
        for (com.example.banhcanh.model.Order order : labOrders) {
            for (Invoice invoice : invoices.findByOrderId(order.getId())) {
                invoiceDetails.deleteAll(invoiceDetails.findByInvoiceId(invoice.getId()));
                invoices.delete(invoice);
            }
            transactions.deleteAll(transactions.findByOrderId(order.getId()));
            histories.deleteAll(histories.findByOrderIdOrderByCreatedAtAsc(order.getId()));
            orders.delete(order);
        }

        MembershipVoucher voucher = vouchers.findByUserIdOrderByIssuedAtDesc(customer.getId()).stream()
                .filter(v -> VOUCHER_CODE.equals(v.getCode()))
                .findFirst()
                .orElse(null);
        if (voucher != null) {
            voucher.setStatus("available");
            voucher.setUsedAt(null);
            vouchers.save(voucher);
        }
    }

    public Product getFixtureProduct() {
        return products.findAll().stream()
                .filter(p -> PRODUCT_NAME.equals(p.getName()))
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("Missing csrf-lab fixture product"));
    }

    public MembershipVoucher getFixtureVoucher() {
        return vouchers.findAll().stream()
                .filter(v -> VOUCHER_CODE.equals(v.getCode()))
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("Missing csrf-lab fixture voucher"));
    }

    private MembershipTier ensureTier() {
        return tiers.findAll().stream()
                .filter(t -> TIER_NAME.equals(t.getName()))
                .findFirst()
                .orElseGet(() -> {
            MembershipTier t = new MembershipTier();
            t.setName(TIER_NAME);
            t.setDisplayName("Bạc Thử Nghiệm Lab");
            t.setMinTotalSpent(0.0);
            t.setMinTotalOrders(0);
            t.setAutoDiscountPercent(10.0);
            t.setVoucherCount(1);
            t.setVoucherDiscountPercent(20.0);
            t.setIsActive(true);
            return tiers.save(t);
        });
    }

    private User ensureFixtureUser(MembershipTier tier) {
        User existing = users.findByUsername(USERNAME).orElse(null);
        if (existing != null) {
            if (!isFixture(existing)) {
                throw new IllegalStateException("Reserved csrf_lab_customer name collision");
            }
            return existing;
        }
        User u = new User();
        u.setUsername(USERNAME);
        u.setEmail(EMAIL);
        u.setPassword(encoder.encode(PASSWORD));
        u.setRole("customer");
        u.setFullName("Khách Thử Nghiệm CSRF Lab");
        u.setPhone("0900000001");
        u.setAddress(INITIAL_ADDRESS);
        u.setIsActive(true);
        u.setTotalSpent(0.0);
        u.setTotalOrders(0);
        u.setMembershipTierId(tier.getId());
        User saved = users.save(u);
        if (saved.getRawUserCode() == null || saved.getRawUserCode().isBlank()) {
            saved.setUserCode(CodeFormatUtil.formatUserCode(saved.getId()));
            saved = users.save(saved);
        }
        return saved;
    }

    private Product ensureFixtureProduct() {
        return products.findAll().stream()
                .filter(p -> PRODUCT_NAME.equals(p.getName()))
                .findFirst()
                .orElseGet(() -> {
                    Product p = new Product();
                    p.setName(PRODUCT_NAME);
                    p.setDescription("Món thử nghiệm phục vụ bài thực hành CSRF Lab");
                    p.setPrice(50000.0);
                    p.setCategoryName("Bánh Canh");
                    p.setIsAvailable(true);
                    p.setIsBestSeller(false);
                    return products.save(p);
                });
    }

    private MembershipVoucher ensureFixtureVoucher(User customer, MembershipTier tier) {
        return vouchers.findByUserIdOrderByIssuedAtDesc(customer.getId()).stream()
                .filter(v -> VOUCHER_CODE.equals(v.getCode()))
                .findFirst()
                .orElseGet(() -> {
            MembershipVoucher v = new MembershipVoucher();
            v.setUserId(customer.getId());
            v.setTierId(tier.getId());
            v.setCode(VOUCHER_CODE);
            v.setDiscountPercent(20.0);
            v.setMaxDiscount(25000.0);
            v.setMinOrderAmount(30000.0);
            v.setStatus("available");
            v.setIssuedAt(LocalDateTime.now());
            v.setExpiresAt(LocalDateTime.now().plusDays(30));
            return vouchers.save(v);
        });
    }
}
