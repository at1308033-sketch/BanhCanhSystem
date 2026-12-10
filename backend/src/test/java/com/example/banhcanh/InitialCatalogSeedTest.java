package com.example.banhcanh;

import com.example.banhcanh.repository.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.annotation.DirtiesContext;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(properties = {
        "app.seed-initial-data=true",
        "spring.datasource.url=jdbc:h2:mem:seedtestdb;DB_CLOSE_DELAY=-1"
})
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class InitialCatalogSeedTest {

    @Autowired CategoryRepository categoryRepository;
    @Autowired ProductRepository productRepository;
    @Autowired ProductOptionRepository productOptionRepository;
    @Autowired DeliveryAreaRepository deliveryAreaRepository;
    @Autowired MembershipTierRepository membershipTierRepository;
    @Autowired PromotionRepository promotionRepository;
    @Autowired RoleRepository roleRepository;
    @Autowired DiningTableRepository diningTableRepository;

    @Test
    void seedsEmptyDatabaseWithBanhCanhCatalog() {
        assertEquals(4, categoryRepository.count());
        assertEquals(12, productRepository.count());
        assertEquals(35, productOptionRepository.count());
        assertEquals(4, deliveryAreaRepository.count());
        assertEquals(4, membershipTierRepository.count());
        assertEquals(3, promotionRepository.count());
        assertEquals(4, roleRepository.count());
        assertEquals(9, diningTableRepository.count());
        assertTrue(promotionRepository.findByCode("HUEMON").isPresent());
    }
}
