package com.example.banhcanh.repository;

import com.example.banhcanh.model.DiningTable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DiningTableRepository extends JpaRepository<DiningTable, Long> {
    Optional<DiningTable> findByTableNumberIgnoreCase(String tableNumber);

    List<DiningTable> findAllByOrderByTableNumberAsc();

    List<DiningTable> findByIsActiveTrueOrderByTableNumberAsc();

    Optional<DiningTable> findByCurrentOrderId(Long currentOrderId);
}
