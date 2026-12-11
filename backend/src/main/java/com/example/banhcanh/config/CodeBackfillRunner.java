package com.example.banhcanh.config;

import com.example.banhcanh.model.Order;
import com.example.banhcanh.model.User;
import com.example.banhcanh.repository.OrderRepository;
import com.example.banhcanh.repository.UserRepository;
import com.example.banhcanh.util.CodeFormatUtil;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Ensures all existing and newly seeded users/orders have standardized sequential codes:
 * - User.userCode: >= 6 numeric digits (100001, 100002, ...)
 * - Order.orderCode: BCH + >= 6 digits (BCH000001, BCH000002, ...)
 */
@Component
@org.springframework.core.annotation.Order(50)
public class CodeBackfillRunner implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(CodeBackfillRunner.class);

    private final UserRepository userRepository;
    private final OrderRepository orderRepository;

    public CodeBackfillRunner(UserRepository userRepository, OrderRepository orderRepository) {
        this.userRepository = userRepository;
        this.orderRepository = orderRepository;
    }

    @Override
    public void run(String... args) {
        int updatedUsers = 0;
        List<User> users = userRepository.findAll();
        for (User u : users) {
            if (u.getId() != null && (u.getRawUserCode() == null || u.getRawUserCode().isBlank())) {
                u.setUserCode(CodeFormatUtil.formatUserCode(u.getId()));
                userRepository.save(u);
                updatedUsers++;
            }
        }

        int updatedOrders = 0;
        List<Order> orders = orderRepository.findAll();
        for (Order o : orders) {
            if (o.getId() != null && (o.getRawOrderCode() == null || o.getRawOrderCode().isBlank())) {
                o.setOrderCode(CodeFormatUtil.formatOrderCode(o.getId()));
                orderRepository.save(o);
                updatedOrders++;
            }
        }

        if (updatedUsers > 0 || updatedOrders > 0) {
            log.info("Đã chuẩn hóa mã tuần tự cho {} người dùng (100001+) và {} đơn hàng (BCHxxxxxx).",
                    updatedUsers, updatedOrders);
        }
    }
}
