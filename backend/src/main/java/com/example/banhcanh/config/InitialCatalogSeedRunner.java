package com.example.banhcanh.config;

import com.example.banhcanh.model.*;
import com.example.banhcanh.repository.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Optional idempotent seeder for a brand-new empty PostgreSQL database on Railway.
 * Enable on first boot with {@code APP_SEED_INITIAL_DATA=true}; each table is only
 * populated when empty so re-running never duplicates or overwrites real data.
 */
@Component
@Order(50)
@ConditionalOnProperty(name = "app.seed-initial-data", havingValue = "true")
public class InitialCatalogSeedRunner implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(InitialCatalogSeedRunner.class);

    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;
    private final ProductOptionRepository productOptionRepository;
    private final DeliveryAreaRepository deliveryAreaRepository;
    private final MembershipTierRepository membershipTierRepository;
    private final PromotionRepository promotionRepository;
    private final RoleRepository roleRepository;

    public InitialCatalogSeedRunner(
            CategoryRepository categoryRepository,
            ProductRepository productRepository,
            ProductOptionRepository productOptionRepository,
            DeliveryAreaRepository deliveryAreaRepository,
            MembershipTierRepository membershipTierRepository,
            PromotionRepository promotionRepository,
            RoleRepository roleRepository) {
        this.categoryRepository = categoryRepository;
        this.productRepository = productRepository;
        this.productOptionRepository = productOptionRepository;
        this.deliveryAreaRepository = deliveryAreaRepository;
        this.membershipTierRepository = membershipTierRepository;
        this.promotionRepository = promotionRepository;
        this.roleRepository = roleRepository;
    }

    @Override
    @Transactional
    public void run(String... args) {
        seedRoles();
        seedMembershipTiers();
        seedDeliveryAreas();
        seedPromotions();
        seedMenuAndOptions();
    }

    private void seedRoles() {
        if (roleRepository.count() > 0) return;
        roleRepository.saveAll(List.of(
                role("SUPER_ADMIN", "Quản trị tối cao", "Toàn quyền quản lý hệ thống và phân quyền"),
                role("ADMIN", "Quản lý quán", "Quản lý thực đơn, đơn hàng, bàn ăn và tài xế"),
                role("DRIVER", "Tài xế giao hàng", "Nhận chuyến giao, cập nhật vị trí và trạng thái giao hàng"),
                role("CUSTOMER", "Khách hàng", "Đặt món online, ăn tại quán và tích điểm thành viên")
        ));
        log.info("Đã khởi tạo 4 vai trò RBAC mặc định.");
    }

    private void seedMembershipTiers() {
        if (membershipTierRepository.count() > 0) return;
        membershipTierRepository.saveAll(List.of(
                tier("bronze", "Thành Viên Mới", 0.0, 0, 0.0, 1, 5.0),
                tier("silver", "Thành Viên Bạc", 500000.0, 5, 3.0, 2, 10.0),
                tier("gold", "Thành Viên Vàng", 1500000.0, 15, 5.0, 3, 15.0),
                tier("platinum", "Thành Viên Bạch Kim", 3000000.0, 30, 10.0, 5, 20.0)
        ));
        log.info("Đã khởi tạo 4 hạng thành viên mặc định.");
    }

    private void seedDeliveryAreas() {
        if (deliveryAreaRepository.count() > 0) return;
        deliveryAreaRepository.saveAll(List.of(
                area("Thủ Đức", 10.8506, 106.7719, 8.0, 12000.0, 4000.0, 12.0),
                area("Bình Thạnh", 10.8106, 106.7091, 8.0, 15000.0, 5000.0, 15.0),
                area("Quận 1", 10.7769, 106.7009, 8.0, 18000.0, 5000.0, 15.0),
                area("Quận 3", 10.7844, 106.6844, 8.0, 18000.0, 5000.0, 15.0)
        ));
        log.info("Đã khởi tạo 4 khu vực giao hàng mặc định.");
    }

    private void seedPromotions() {
        if (promotionRepository.count() > 0) return;
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime nextYear = now.plusYears(1);
        promotionRepository.saveAll(List.of(
                promo("HUEMON", "Ưu đãi chuẩn vị miền Trung 10%", "percentage", 10.0, 50000.0, 30000.0, 500, now, nextYear),
                promo("FREESHIP", "Miễn phí giao hàng nội thành", "fixed_amount", 15000.0, 80000.0, 20000.0, 500, now, nextYear),
                promo("BANHCANH20", "Giảm 20.000đ cho đơn từ 120.000đ", "fixed_amount", 20000.0, 120000.0, 20000.0, 300, now, nextYear)
        ));
        log.info("Đã khởi tạo 3 mã khuyến mãi mặc định.");
    }

    private void seedMenuAndOptions() {
        if (categoryRepository.count() > 0 || productRepository.count() > 0) return;

        Category mainCat = categoryRepository.save(category("Bánh Canh Cá Lóc", "banh-canh-ca-loc", "Món chính nấu nước dùng xương cá và củ nén thơm lừng", 1));
        Category extraCat = categoryRepository.save(category("Đồ Ăn Kèm", "do-an-kem", "Topping thêm & quẩy giòn ăn kèm bánh canh", 2));
        Category drinkCat = categoryRepository.save(category("Đồ Uống", "do-uong", "Thức uống giải nhiệt nhà nấu", 3));
        Category comboCat = categoryRepository.save(category("Combo", "combo", "Combo tiết kiệm cho 1-2 người", 4));

        List<Product> mainProducts = productRepository.saveAll(List.of(
                product("Bánh Canh Cá Lóc Đặc Biệt", "Đầy đủ cá lóc hấp, cá chiên giòn, đầu lòng cá lóc béo ngậy, trứng cút và chả cua Huế.", 65000.0, mainCat, true, 12),
                product("Bánh Canh Cá Lóc Hấp Truyền Thống", "Phi lê cá lóc hấp chín ngọt, nước dùng ninh xương cá đậm đà chuẩn vị củ nén miền Trung.", 45000.0, mainCat, true, 10),
                product("Bánh Canh Cá Lóc Chiên Giòn", "Phi lê cá lóc tẩm bột chiên vàng giòn rụm bên ngoài, thịt bên trong mềm ngọt.", 48000.0, mainCat, false, 12),
                product("Bánh Canh Đầu Lòng Cá Lóc", "Đầu cá lóc béo ngậy cùng bộ lòng cá (bao tử, gan) giòn sần sật, ăn kèm ớt xanh.", 55000.0, mainCat, true, 12),
                product("Bánh Canh Cá Lóc Chả Cua Huế", "Kết hợp phi lê cá lóc hấp và chả cua quết tay thơm nức vị Huế.", 52000.0, mainCat, false, 10)
        ));

        productRepository.saveAll(List.of(
                product("Chả Cua Huế Thêm", "Chả cua quết tay dai ngon đậm vị miền Trung.", 15000.0, extraCat, false, 5),
                product("Bộ Lòng Cá Lóc Thêm", "Bao tử và gan cá lóc xào củ nén thơm lừng.", 25000.0, extraCat, false, 5),
                product("Bánh Quẩy Giòn (2 Cái)", "Quẩy chiên vàng giòn rụm, nhúng nước bánh canh cực hợp.", 6000.0, extraCat, false, 3),
                product("Trứng Cút Luộc (5 Quả)", "Trứng cút luộc chín tới bùi béo.", 8000.0, extraCat, false, 3),
                product("Nước Chè Xanh Huế", "Lá chè tươi om chuẩn vị miền Trung mát lành.", 10000.0, drinkCat, false, 3),
                product("Nước Sâm Cỏ Ngọt", "Sâm nhà nấu thanh nhiệt, ngọt dịu tự nhiên.", 15000.0, drinkCat, true, 3),
                product("Combo Đặc Biệt + Sâm + Quẩy", "1 tô Bánh Canh Cá Lóc Đặc Biệt + 1 Nước Sâm Cỏ Ngọt + 1 phần Quẩy Giòn.", 79000.0, comboCat, true, 12)
        ));

        if (productOptionRepository.count() == 0) {
            for (Product p : mainProducts) {
                productOptionRepository.saveAll(List.of(
                        option(p.getId(), "Bột gạo", "noodle", 0.0, true, 1),
                        option(p.getId(), "Bột lọc", "noodle", 0.0, true, 2),
                        option(p.getId(), "Bột mì", "noodle", 0.0, true, 3),
                        option(p.getId(), "Thêm cá lóc hấp", "topping", 15000.0, false, 1),
                        option(p.getId(), "Thêm chả cua Huế", "topping", 15000.0, false, 2),
                        option(p.getId(), "Thêm trứng cút (5 quả)", "topping", 8000.0, false, 3),
                        option(p.getId(), "Thêm đầu lòng cá lóc", "topping", 25000.0, false, 4)
                ));
            }
        }
        log.info("Đã khởi tạo 4 danh mục, 12 món Bánh Canh Cá Lóc và tùy chọn sợi/topping.");
    }

    private static Role role(String name, String displayName, String desc) {
        Role r = new Role();
        r.setName(name);
        r.setDisplayName(displayName);
        r.setDescription(desc);
        r.setIsActive(true);
        return r;
    }

    private static MembershipTier tier(String name, String displayName, double minSpent, int minOrders,
                                       double autoDiscount, int voucherCount, double voucherDiscount) {
        MembershipTier t = new MembershipTier();
        t.setName(name);
        t.setDisplayName(displayName);
        t.setMinTotalSpent(minSpent);
        t.setMinTotalOrders(minOrders);
        t.setAutoDiscountPercent(autoDiscount);
        t.setVoucherCount(voucherCount);
        t.setVoucherDiscountPercent(voucherDiscount);
        t.setIsActive(true);
        return t;
    }

    private static DeliveryArea area(String name, double lat, double lng, double radiusKm,
                                     double baseFee, double feePerKm, double maxDistanceKm) {
        DeliveryArea a = new DeliveryArea();
        a.setName(name);
        a.setCenterLat(lat);
        a.setCenterLng(lng);
        a.setRadiusKm(radiusKm);
        a.setBaseFee(baseFee);
        a.setFeePerKm(feePerKm);
        a.setMaxDistanceKm(maxDistanceKm);
        a.setIsActive(true);
        return a;
    }

    private static Promotion promo(String code, String name, String type, double value, double minOrder,
                                   double maxDiscount, int limit, LocalDateTime start, LocalDateTime end) {
        Promotion p = new Promotion();
        p.setCode(code);
        p.setName(name);
        p.setDescription(name);
        p.setDiscountType(type);
        p.setDiscountValue(value);
        p.setMinOrderAmount(minOrder);
        p.setMaxDiscount(maxDiscount);
        p.setUsageLimit(limit);
        p.setUsedCount(0);
        p.setStartDate(start);
        p.setEndDate(end);
        p.setIsActive(true);
        return p;
    }

    private static Category category(String name, String slug, String desc, int order) {
        Category c = new Category();
        c.setName(name);
        c.setSlug(slug);
        c.setDescription(desc);
        c.setDisplayOrder(order);
        c.setIsActive(true);
        return c;
    }

    private static Product product(String name, String desc, double price, Category cat, boolean bestSeller, int prepMin) {
        Product p = new Product();
        p.setName(name);
        p.setDescription(desc);
        p.setPrice(price);
        p.setCategoryId(cat.getId());
        p.setCategoryName(cat.getName());
        p.setIsBestSeller(bestSeller);
        p.setIsAvailable(true);
        p.setPreparationTime(prepMin);
        return p;
    }

    private static ProductOption option(Long productId, String name, String group, double price, boolean required, int order) {
        ProductOption o = new ProductOption();
        o.setProductId(productId);
        o.setName(name);
        o.setOptionGroup(group);
        o.setPrice(price);
        o.setIsRequired(required);
        o.setIsActive(true);
        o.setDisplayOrder(order);
        return o;
    }
}
