package com.example.banhcanh.controller;

import com.example.banhcanh.model.DeliveryArea;
import com.example.banhcanh.repository.DeliveryAreaRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/delivery-areas")
public class DeliveryAreaController {

    private static final double FREE_SHIP_THRESHOLD = 150000.0;
    private static final double DEFAULT_SHIPPING_FEE = 15000.0;

    @Autowired
    private DeliveryAreaRepository repo;

    @GetMapping
    public List<DeliveryArea> getAll() {
        return repo.findAll();
    }

    @GetMapping("/calculate-fee")
    public ResponseEntity<?> calculateFee(@RequestParam(required = false) Long areaId,
                                          @RequestParam(required = false) Double subtotal) {
        DeliveryArea area = null;
        if (areaId != null) {
            area = repo.findById(areaId)
                    .filter(a -> Boolean.TRUE.equals(a.getIsActive()))
                    .orElse(null);
        }
        double baseFee = (area != null && area.getBaseFee() != null) ? area.getBaseFee() : DEFAULT_SHIPPING_FEE;
        String areaName = area != null ? area.getName() : "Khu vực tiêu chuẩn";
        boolean isFreeShip = subtotal != null && subtotal >= FREE_SHIP_THRESHOLD;
        double shippingFee = isFreeShip ? 0.0 : baseFee;

        return ResponseEntity.ok(Map.of(
                "shippingFee", shippingFee,
                "freeShipThreshold", FREE_SHIP_THRESHOLD,
                "isFreeShip", isFreeShip,
                "areaName", areaName
        ));
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getById(@PathVariable String id) {
        Long longId;
        try { longId = Long.parseLong(id); }
        catch (NumberFormatException e) { return ResponseEntity.badRequest().body(Map.of("error", "ID không hợp lệ")); }
        return repo.findById(longId)
            .map(ResponseEntity::ok)
            .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<?> create(@RequestBody DeliveryArea area) {
        try {
            return ResponseEntity.ok(repo.save(area));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> update(@PathVariable String id, @RequestBody DeliveryArea update) {
        Long longId;
        try { longId = Long.parseLong(id); }
        catch (NumberFormatException e) { return ResponseEntity.badRequest().body(Map.of("error", "ID không hợp lệ")); }
        return repo.findById(longId).map(area -> {
            if (update.getName() != null) area.setName(update.getName());
            if (update.getCenterLat() != null) area.setCenterLat(update.getCenterLat());
            if (update.getCenterLng() != null) area.setCenterLng(update.getCenterLng());
            if (update.getRadiusKm() != null) area.setRadiusKm(update.getRadiusKm());
            if (update.getBaseFee() != null) area.setBaseFee(update.getBaseFee());
            if (update.getFeePerKm() != null) area.setFeePerKm(update.getFeePerKm());
            if (update.getMaxDistanceKm() != null) area.setMaxDistanceKm(update.getMaxDistanceKm());
            if (update.getIsActive() != null) area.setIsActive(update.getIsActive());
            return ResponseEntity.ok(repo.save(area));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> delete(@PathVariable String id) {
        Long longId;
        try { longId = Long.parseLong(id); }
        catch (NumberFormatException e) { return ResponseEntity.badRequest().body(Map.of("error", "ID không hợp lệ")); }
        if (repo.existsById(longId)) {
            repo.deleteById(longId);
            return ResponseEntity.ok(Map.of("message", "Đã xoá khu vực giao hàng"));
        }
        return ResponseEntity.notFound().build();
    }
}
