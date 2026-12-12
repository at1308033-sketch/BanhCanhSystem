package com.example.banhcanh.config;

import com.example.banhcanh.model.Product;
import com.example.banhcanh.repository.ProductRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;

/**
 * Idempotently upgrades legacy stock Unsplash / empty product images to curated
 * Nano Banana local menu photographs served from {@code /assets/menu/*}.
 * Never overwrites custom images uploaded by admins to S3/bucket or custom hosts.
 */
@Component
@Order(55)
public class ProductImageUpgradeRunner implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(ProductImageUpgradeRunner.class);

    public static final Map<String, String> CURATED_MENU_IMAGES = Map.ofEntries(
            Map.entry("Bánh Canh Cá Lóc Đặc Biệt", "/assets/menu/banh-canh-dac-biet.jpg"),
            Map.entry("Bánh Canh Cá Lóc Hấp Truyền Thống", "/assets/menu/banh-canh-ca-hap.jpg"),
            Map.entry("Bánh Canh Cá Lóc Chiên Giòn", "/assets/menu/banh-canh-ca-chien.jpg"),
            Map.entry("Bánh Canh Đầu Lòng Cá Lóc", "/assets/menu/banh-canh-dau-long.jpg"),
            Map.entry("Bánh Canh Cá Lóc Chả Cua Huế", "/assets/menu/banh-canh-cha-cua.jpg"),
            Map.entry("Chả Cua Huế Thêm", "/assets/menu/cha-cua-hue.jpg"),
            Map.entry("Bộ Lòng Cá Lóc Thêm", "/assets/menu/bo-long-ca-loc.jpg"),
            Map.entry("Bánh Quẩy Giòn (2 Cái)", "/assets/menu/banh-quay-gion.jpg"),
            Map.entry("Trứng Cút Luộc (5 Quả)", "/assets/menu/trung-cut-luoc.jpg"),
            Map.entry("Nước Chè Xanh Huế", "/assets/menu/nuoc-che-xanh-hue.jpg"),
            Map.entry("Nước Sâm Cỏ Ngọt", "/assets/menu/nuoc-sam-co-ngot.jpg"),
            Map.entry("Combo Đặc Biệt + Sâm + Quẩy", "/assets/menu/combo-dac-biet.jpg")
    );

    private final ProductRepository productRepository;

    public ProductImageUpgradeRunner(ProductRepository productRepository) {
        this.productRepository = productRepository;
    }

    @Override
    @Transactional
    public void run(String... args) {
        List<Product> products = productRepository.findAll();
        int upgraded = 0;
        for (Product p : products) {
            String curated = CURATED_MENU_IMAGES.get(p.getName());
            if (curated == null) continue;
            String current = p.getImageUrl();
            boolean isEmptyOrLegacyStock = current == null
                    || current.isBlank()
                    || current.startsWith("https://images.unsplash.com/");
            if (isEmptyOrLegacyStock && !curated.equals(current)) {
                p.setImageUrl(curated);
                productRepository.save(p);
                upgraded++;
            }
        }
        if (upgraded > 0) {
            log.info("Đã nâng cấp {} ảnh món ăn lên bộ ảnh Nano Banana chuẩn thực đơn.", upgraded);
        }
    }
}
