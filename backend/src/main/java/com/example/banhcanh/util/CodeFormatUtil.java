package com.example.banhcanh.util;

/**
 * Standardized sequential public identifiers for users and orders.
 * - User code: strictly numeric, at least 6 digits, sequential starting at 100001 (100000 + id).
 * - Order code: BCH + at least 6 zero-padded sequential digits (BCH000001, BCH000002, ...).
 */
public final class CodeFormatUtil {

    public static final long USER_CODE_OFFSET = 100_000L;
    public static final String ORDER_CODE_PREFIX = "BCH";

    private CodeFormatUtil() {
    }

    public static String formatUserCode(Long id) {
        if (id == null || id <= 0) {
            return null;
        }
        return String.valueOf(USER_CODE_OFFSET + id);
    }

    public static String formatOrderCode(Long id) {
        if (id == null || id <= 0) {
            return null;
        }
        return String.format("%s%06d", ORDER_CODE_PREFIX, id);
    }

    public static String normalizeOrderCode(String raw) {
        if (raw == null) {
            return null;
        }
        String trimmed = raw.trim();
        if (trimmed.startsWith("#")) {
            trimmed = trimmed.substring(1).trim();
        }
        return trimmed.toUpperCase();
    }

    public static boolean isOrderCodeFormat(String raw) {
        String norm = normalizeOrderCode(raw);
        return norm != null && norm.matches("^BCH\\d{6,}$");
    }

    public static Long extractOrderIdFromCode(String raw) {
        if (!isOrderCodeFormat(raw)) {
            return null;
        }
        String norm = normalizeOrderCode(raw);
        try {
            return Long.parseLong(norm.substring(ORDER_CODE_PREFIX.length()));
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
