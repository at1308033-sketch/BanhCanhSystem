package com.example.banhcanh.model;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "dining_tables")
public class DiningTable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "table_number", length = 20, nullable = false, unique = true)
    private String tableNumber;

    private Integer capacity = 4;

    @Column(length = 100)
    private String position;

    @Column(length = 20, nullable = false)
    private String status = "available";

    @Column(name = "current_order_id")
    private Long currentOrderId;

    @Column(name = "is_active")
    private Boolean isActive = true;

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "updated_at")
    private LocalDateTime updatedAt = LocalDateTime.now();
}
