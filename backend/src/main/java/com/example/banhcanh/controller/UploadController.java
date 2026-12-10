package com.example.banhcanh.controller;

import com.example.banhcanh.service.S3Service;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.Duration;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api/upload")
public class UploadController {

    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "image/jpeg", "image/png", "image/webp", "image/gif");

    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(
            ".jpg", ".jpeg", ".png", ".webp", ".gif");

    private static final Pattern SAFE_ENTITY_ID = Pattern.compile("^[a-zA-Z0-9_-]{1,64}$");

    @Autowired
    private S3Service s3Service;

    @PostMapping("/image")
    public ResponseEntity<?> uploadImage(
            @RequestParam("file") MultipartFile file,
            @RequestParam("folder") String folder,
            @RequestParam(value = "id", required = false) String entityId,
            @RequestParam(value = "name", required = false) String entityName) {

        if (!s3Service.isConfigured()) {
            return ResponseEntity.status(503).body(Map.of(
                "error", "Tính năng tải ảnh chưa được cấu hình trên server. Vui lòng liên hệ quản trị viên để thiết lập Object Storage."
            ));
        }

        if (folder == null || !S3Service.ALLOWED_FOLDERS.contains(folder)) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid folder: " + folder));
        }

        if (file == null || file.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "File tải lên không được để trống"));
        }

        String contentType = file.getContentType();
        if (contentType == null || !ALLOWED_CONTENT_TYPES.contains(contentType.toLowerCase())) {
            return ResponseEntity.badRequest().body(Map.of("error", "Định dạng ảnh không được hỗ trợ (chỉ chấp nhận JPEG, PNG, WEBP, GIF)"));
        }

        String originalName = file.getOriginalFilename();
        String ext = "";
        if (originalName != null && originalName.contains(".")) {
            ext = originalName.substring(originalName.lastIndexOf(".")).toLowerCase();
        }
        if (!ALLOWED_EXTENSIONS.contains(ext)) {
            return ResponseEntity.badRequest().body(Map.of("error", "Phần mở rộng tệp không hợp lệ"));
        }

        if (entityId != null && !entityId.isBlank() && !SAFE_ENTITY_ID.matcher(entityId).matches()) {
            return ResponseEntity.badRequest().body(Map.of("error", "ID đối tượng chứa ký tự không hợp lệ"));
        }

        try {
            String url = s3Service.uploadFile(file, folder, entityId, entityName);
            return ResponseEntity.ok(Map.of(
                "url", url,
                "folder", folder
            ));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/presigned")
    public ResponseEntity<?> getPresignedUrl(
            @RequestParam("key") String key,
            @RequestParam(value = "expireHours", defaultValue = "24") int expireHours) {
        if (!S3Service.isValidKey(key)) {
            return ResponseEntity.badRequest().body(Map.of("error", "Key lưu trữ không hợp lệ"));
        }
        if (!s3Service.isConfigured()) {
            return ResponseEntity.status(503).body(Map.of("error", "Dịch vụ lưu trữ file chưa được cấu hình trên server"));
        }
        int safeHours = Math.max(1, Math.min(24, expireHours));
        try {
            String url = s3Service.getPresignedUrl(key, Duration.ofHours(safeHours));
            return ResponseEntity.ok(Map.of("url", url, "key", key));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", e.getMessage()));
        }
    }
}
