package com.mediqueue.config;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.convert.converter.Converter;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.client.RestClient;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
@EnableMethodSecurity
public class SecurityConfig {
    private record CachedRole(String role, Instant expiresAt) {}

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http,
                                            Converter<Jwt, AbstractAuthenticationToken> jwtAuthConverter) throws Exception {
        return http
            .csrf(csrf -> csrf.disable())
            .cors(Customizer.withDefaults())
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                .requestMatchers(HttpMethod.GET, "/health", "/hospitals", "/departments", "/doctors", "/queue/live").permitAll()
                .requestMatchers(HttpMethod.POST, "/send-otp", "/verify-otp").permitAll()
                .requestMatchers("/error").permitAll()
                .anyRequest().authenticated())
            .oauth2ResourceServer(oauth -> oauth.jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthConverter)))
            .build();
    }

    @Bean
    Converter<Jwt, AbstractAuthenticationToken> jwtAuthenticationConverter(
            RestClient.Builder restBuilder,
            @Value("${app.clerk-secret-key:}") String clerkSecret) {
        JwtGrantedAuthoritiesConverter authorities = new JwtGrantedAuthoritiesConverter();
        authorities.setAuthoritiesClaimName("role");
        authorities.setAuthorityPrefix("ROLE_");
        JwtAuthenticationConverter delegate = new JwtAuthenticationConverter();
        delegate.setJwtGrantedAuthoritiesConverter(authorities);
        delegate.setPrincipalClaimName("sub");

        RestClient clerk = restBuilder.baseUrl("https://api.clerk.com/v1").build();
        ConcurrentHashMap<String, CachedRole> roleCache = new ConcurrentHashMap<>();

        return jwt -> {
            Jwt resolvedJwt = jwt;
            if (!hasRoleClaim(jwt) && !clerkSecret.isBlank()
                    && jwt.getSubject() != null && !jwt.getSubject().isBlank()) {
                String role = resolveClerkRole(jwt.getSubject(), clerk, clerkSecret, roleCache);
                resolvedJwt = Jwt.withTokenValue(jwt.getTokenValue())
                    .headers(headers -> headers.putAll(jwt.getHeaders()))
                    .claims(claims -> {
                        claims.putAll(jwt.getClaims());
                        claims.put("role", role);
                    })
                    .build();
            }
            return delegate.convert(resolvedJwt);
        };
    }

    private static boolean hasRoleClaim(Jwt jwt) {
        Object direct = jwt.getClaims().get("role");
        if (direct instanceof String role && !role.isBlank()) return true;
        for (String claim : new String[] {"public_metadata", "publicMetadata", "metadata"}) {
            Object metadata = jwt.getClaims().get(claim);
            if (metadata instanceof Map<?, ?> map && map.get("role") instanceof String role && !role.isBlank()) return true;
            if (metadata instanceof Map<?, ?> map && map.get("public_metadata") instanceof Map<?, ?> nested
                    && nested.get("role") instanceof String role && !role.isBlank()) return true;
        }
        return false;
    }

    @SuppressWarnings("unchecked")
    private static String resolveClerkRole(String userId, RestClient clerk, String clerkSecret,
                                           ConcurrentHashMap<String, CachedRole> cache) {
        Instant now = Instant.now();
        CachedRole cached = cache.get(userId);
        if (cached != null && cached.expiresAt().isAfter(now)) {
            return cached.role();
        }
        try {
            Map<String, Object> user = clerk.get()
                .uri("/users/{id}", userId)
                .header("Authorization", "Bearer " + clerkSecret)
                .retrieve()
                .body(Map.class);
            Object publicMetadata = user == null ? null : user.get("public_metadata");
            String role = (publicMetadata instanceof Map<?, ?> map
                    && map.get("role") instanceof String value && !value.isBlank())
                ? value
                : "patient";
            cache.put(userId, new CachedRole(role, now.plusSeconds(15)));
            return role;
        } catch (Exception ignored) {
            return "patient";
        }
    }

    @Bean
    CorsConfigurationSource corsConfigurationSource(@Value("${app.frontend-origin}") String frontendOrigin) {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(List.of(frontendOrigin));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("Authorization", "Content-Type", "Accept"));
        config.setExposedHeaders(List.of("Location"));
        config.setAllowCredentials(true);
        config.setMaxAge(3600L);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
