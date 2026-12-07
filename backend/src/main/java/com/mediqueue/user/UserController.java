package com.mediqueue.user;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mediqueue.api.ApiException;
import com.mediqueue.security.CurrentUser;

@RestController
@RequestMapping
public class UserController {
    private final JdbcClient jdbc;
    private final ObjectMapper json;

    public UserController(JdbcClient jdbc, ObjectMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    @PostMapping("/ensure-user")
    Map<String, Object> ensureUser(@AuthenticationPrincipal Jwt jwt, @RequestBody Map<String, Object> body) {
        String authenticatedId = CurrentUser.id(jwt);
        String requestedId = string(body.get("userId"));
        if (requestedId != null && !authenticatedId.equals(requestedId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "userId must match the authenticated user");
        }
        String name = required(body, "name");
        String email = required(body, "email");
        String patientId = "PAT" + Math.abs(authenticatedId.hashCode());
        Map<String, Object> user = jdbc.sql("""
            INSERT INTO users (id,name,email,mobile,patient_id)
            VALUES (:id,:name,:email,:mobile,:patientId)
            ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name,email=EXCLUDED.email,mobile=COALESCE(EXCLUDED.mobile,users.mobile)
            RETURNING *
            """).param("id", authenticatedId).param("name", name).param("email", email)
            .param("mobile", string(body.get("mobile"))).param("patientId", patientId).query().singleRow();
        return Map.of("success", true, "message", "User ensured successfully", "data", user);
    }

    @GetMapping("/users/me")
    Map<String, Object> me(@AuthenticationPrincipal Jwt jwt) {
        Map<String, Object> user = jdbc.sql("SELECT * FROM users WHERE id=:id").param("id", CurrentUser.id(jwt))
            .query().listOfRows().stream().findFirst().orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User profile not found"));
        return Map.of("success", true, "data", user);
    }

    @GetMapping("/users/me/dashboard")
    Map<String, Object> dashboard(@AuthenticationPrincipal Jwt jwt) {
        String id = CurrentUser.id(jwt);
        var queue = jdbc.sql("""
            SELECT q.*,h.name AS hospital_name,h.address AS hospital_address,h.city AS hospital_city,
              h.state AS hospital_state,h.pincode AS hospital_pincode,h.phone AS hospital_phone,
              d.name AS department_name,d.floor AS department_floor,d.counter_numbers,
              doc.name AS doctor_name,
              CASE WHEN q.status='waiting' THEN (
                SELECT COUNT(*) FROM queue q2
                WHERE q2.hospital_id IS NOT DISTINCT FROM q.hospital_id
                  AND q2.department_id IS NOT DISTINCT FROM q.department_id
                  AND q2.status='waiting'
                  AND (
                    (q2.is_emergency = true AND q.is_emergency = false)
                    OR (q2.is_emergency = q.is_emergency AND COALESCE(q2.position, 999999) < COALESCE(q.position, 999999))
                    OR (q2.is_emergency = q.is_emergency AND COALESCE(q2.position, 999999) = COALESCE(q.position, 999999) AND q2.created_at < q.created_at)
                  )
              ) ELSE 0 END AS people_ahead
            FROM queue q LEFT JOIN hospitals h ON h.id=q.hospital_id LEFT JOIN departments d ON d.id=q.department_id
              LEFT JOIN doctors doc ON doc.id=q.doctor_id WHERE q.patient_id=:patient ORDER BY q.created_at DESC
            """).param("patient", id).query().listOfRows();
        var appointments = jdbc.sql("""
            SELECT a.*,COALESCE(a.hospital_name,h.name) AS resolved_hospital_name,
              COALESCE(a.department_name,d.name) AS resolved_department_name,COALESCE(a.doctor_name,doc.name) AS resolved_doctor_name,
              h.address AS hospital_address,h.city AS hospital_city,h.state AS hospital_state,h.pincode AS hospital_pincode,
              h.phone AS hospital_phone,h.email AS hospital_email,d.floor AS department_floor,doc.specialization AS doctor_specialization
            FROM appointments a LEFT JOIN hospitals h ON h.id=a.hospital_id LEFT JOIN departments d ON d.id=a.department_id
              LEFT JOIN doctors doc ON doc.id=a.doctor_id WHERE a.patient_id=:patient ORDER BY a.created_at DESC
            """).param("patient", id).query().listOfRows();
        return Map.of("success", true, "data", Map.of("queue", queue, "appointments", appointments));
    }

    @PatchMapping("/users/me")
    Map<String, Object> updateMe(@AuthenticationPrincipal Jwt jwt, @RequestBody Map<String, Object> body) {
        String id = CurrentUser.id(jwt);
        Map<String, Object> current = jdbc.sql("SELECT * FROM users WHERE id=:id").param("id", id).query().listOfRows().stream().findFirst()
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User profile not found"));
        String medicalProfileJson = body.containsKey("medical_profile") ? toJson(body.get("medical_profile")) : null;
        String preferencesJson = body.containsKey("preferences") ? toJson(body.get("preferences")) : null;
        Map<String, Object> user = jdbc.sql("""
            UPDATE users
            SET name=:name,email=:email,mobile=:mobile,
              medical_profile=COALESCE(CAST(:medicalProfile AS jsonb), medical_profile),
              preferences=COALESCE(CAST(:preferences AS jsonb), preferences)
            WHERE id=:id RETURNING *
            """)
            .param("id", id)
            .param("name", body.getOrDefault("name", current.get("name")))
            .param("email", body.getOrDefault("email", current.get("email")))
            .param("mobile", body.containsKey("mobile") ? body.get("mobile") : current.get("mobile"))
            .param("medicalProfile", medicalProfileJson)
            .param("preferences", preferencesJson)
            .query().singleRow();
        return Map.of("success", true, "data", user);
    }

    @GetMapping("/notifications")
    Map<String, Object> notifications(@AuthenticationPrincipal Jwt jwt,
                                      @RequestParam(defaultValue = "false") boolean unreadOnly) {
        String sql = "SELECT * FROM notifications WHERE user_id=:id" + (unreadOnly ? " AND read=false" : "") + " ORDER BY created_at DESC LIMIT 50";
        var rows = jdbc.sql(sql).param("id", CurrentUser.id(jwt)).query().listOfRows();
        return Map.of("success", true, "data", rows, "count", rows.size());
    }

    @PatchMapping("/notifications/{notificationId}/read")
    Map<String, Object> markNotificationRead(@AuthenticationPrincipal Jwt jwt, @PathVariable String notificationId) {
        UUID uuid = parseUuid(notificationId, "notificationId");
        int updated = jdbc.sql("UPDATE notifications SET read=true WHERE id=:id AND user_id=:user")
            .param("id", uuid).param("user", CurrentUser.id(jwt)).update();
        if (updated == 0) throw new ApiException(HttpStatus.NOT_FOUND, "Notification not found");
        return Map.of("success", true);
    }

    @PatchMapping("/notifications/read-all")
    Map<String, Object> markAllNotificationsRead(@AuthenticationPrincipal Jwt jwt) {
        int updated = jdbc.sql("UPDATE notifications SET read=true WHERE user_id=:user AND read=false")
            .param("user", CurrentUser.id(jwt)).update();
        return Map.of("success", true, "updated", updated);
    }

    @GetMapping("/users/me/feedback")
    Map<String, Object> listFeedback(@AuthenticationPrincipal Jwt jwt) {
        var rows = jdbc.sql("""
            SELECT f.*, h.name AS hospital_name, doc.name AS doctor_name
            FROM patient_feedback f
            LEFT JOIN hospitals h ON h.id=f.hospital_id
            LEFT JOIN doctors doc ON doc.id=f.doctor_id
            WHERE f.user_id=:user
            ORDER BY f.created_at DESC
            LIMIT 30
            """).param("user", CurrentUser.id(jwt)).query().listOfRows();
        return Map.of("success", true, "data", rows);
    }

    @PostMapping("/users/me/feedback")
    Map<String, Object> submitFeedback(@AuthenticationPrincipal Jwt jwt, @RequestBody Map<String, Object> body) {
        String userId = CurrentUser.id(jwt);
        int rating = integer(body.get("rating"));
        if (rating < 1 || rating > 5) throw new ApiException(HttpStatus.BAD_REQUEST, "rating must be between 1 and 5");
        String comment = required(body, "comment");
        String referenceType = string(body.get("referenceType"));
        if (referenceType == null || !List.of("visit", "appointment", "general").contains(referenceType)) {
            referenceType = "general";
        }
        String category = string(body.get("category"));
        if (category == null || category.isBlank()) category = "general";
        UUID hospitalId = optionalUuid(body.get("hospitalId"), "hospitalId");
        UUID doctorId = optionalUuid(body.get("doctorId"), "doctorId");

        Map<String, Object> row = jdbc.sql("""
            INSERT INTO patient_feedback (user_id, reference_type, reference_id, hospital_id, doctor_id, rating, category, comment)
            VALUES (:userId, :referenceType, :referenceId, :hospitalId, :doctorId, :rating, :category, :comment)
            RETURNING *
            """)
            .param("userId", userId)
            .param("referenceType", referenceType)
            .param("referenceId", string(body.get("referenceId")))
            .param("hospitalId", hospitalId)
            .param("doctorId", doctorId)
            .param("rating", rating)
            .param("category", category)
            .param("comment", comment.trim())
            .query().singleRow();
        return Map.of("success", true, "data", row);
    }

    private String toJson(Object value) {
        if (value == null) return "{}";
        if (value instanceof String str) return str;
        try { return json.writeValueAsString(value); }
        catch (JsonProcessingException exception) { throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid JSON payload"); }
    }

    private static UUID parseUuid(String raw, String field) {
        try { return UUID.fromString(raw); }
        catch (IllegalArgumentException exception) { throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid " + field); }
    }

    private static UUID optionalUuid(Object raw, String field) {
        String value = string(raw);
        if (value == null || value.isBlank()) return null;
        return parseUuid(value, field);
    }

    private static int integer(Object value) {
        if (value instanceof Number number) return number.intValue();
        try { return value == null ? 0 : Integer.parseInt(value.toString()); }
        catch (NumberFormatException ignored) { return 0; }
    }

    private static String required(Map<String, Object> body, String key) {
        String value = string(body.get(key));
        if (value == null || value.isBlank()) throw new ApiException(HttpStatus.BAD_REQUEST, key + " is required");
        return value;
    }

    private static String string(Object value) {
        return value == null ? null : value.toString();
    }
}
