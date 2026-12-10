package com.example.banhcanh.config;

import com.example.banhcanh.model.DiningTable;
import com.example.banhcanh.repository.DiningTableRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;

@Component
@Order(40)
public class DiningTableSeedRunner implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DiningTableSeedRunner.class);

    private final DiningTableRepository diningTableRepository;

    public DiningTableSeedRunner(DiningTableRepository diningTableRepository) {
        this.diningTableRepository = diningTableRepository;
    }

    private record TableSeed(String tableNumber, int capacity, String position) {}

    @Override
    public void run(String... args) {
        seedDefaultTablesIfEmpty();
    }

    public void seedDefaultTablesIfEmpty() {
        if (diningTableRepository.count() > 0) {
            return;
        }

        LocalDateTime now = LocalDateTime.now();
        List<TableSeed> seeds = List.of(
                new TableSeed("A01", 4, "Khu A - Trong nhà"),
                new TableSeed("A02", 4, "Khu A - Trong nhà"),
                new TableSeed("A03", 4, "Khu A - Trong nhà"),
                new TableSeed("A04", 4, "Khu A - Trong nhà"),
                new TableSeed("B01", 6, "Khu B - Sân vườn"),
                new TableSeed("B02", 6, "Khu B - Sân vườn"),
                new TableSeed("B03", 6, "Khu B - Sân vườn"),
                new TableSeed("B04", 6, "Khu B - Sân vườn"),
                new TableSeed("VIP01", 8, "Phòng VIP - Máy lạnh")
        );

        for (TableSeed seed : seeds) {
            DiningTable table = new DiningTable();
            table.setTableNumber(seed.tableNumber());
            table.setCapacity(seed.capacity());
            table.setPosition(seed.position());
            table.setStatus("available");
            table.setCurrentOrderId(null);
            table.setIsActive(true);
            table.setCreatedAt(now);
            table.setUpdatedAt(now);
            diningTableRepository.save(table);
        }

        log.info("Đã khởi tạo {} bàn ăn mặc định cho chế độ bán tại chỗ.", seeds.size());
    }
}
