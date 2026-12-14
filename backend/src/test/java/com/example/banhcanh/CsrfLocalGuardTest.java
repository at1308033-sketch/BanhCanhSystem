package com.example.banhcanh;

import com.example.banhcanh.csrflocal.CsrfLocalEnvironmentGuard;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import static org.junit.jupiter.api.Assertions.*;

class CsrfLocalGuardTest {
    MockEnvironment local() {
        return new MockEnvironment().withProperty("server.address", "127.0.0.1")
            .withProperty("spring.datasource.url", "jdbc:h2:file:./.local/csrf-system;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE")
            .withProperty("spring.datasource.driver-class-name", "org.h2.Driver");
    }
    @Test void acceptsOnlyDedicatedLocalFile() { assertDoesNotThrow(() -> CsrfLocalEnvironmentGuard.validate(local())); }
    @Test void rejectsRemoteDatabaseBeforeConnecting() {
        assertThrows(IllegalStateException.class, () -> CsrfLocalEnvironmentGuard.validate(local().withProperty("spring.datasource.url", "jdbc:postgresql://remote.invalid/banhcanh")));
    }
    @Test void rejectsExternalBindAndJdbcInitCommands() {
        assertThrows(IllegalStateException.class, () -> CsrfLocalEnvironmentGuard.validate(local().withProperty("server.address", "0.0.0.0")));
        assertThrows(IllegalStateException.class, () -> CsrfLocalEnvironmentGuard.validate(local().withProperty("spring.datasource.url", "jdbc:h2:file:./.local/csrf-system;INIT=RUNSCRIPT FROM 'remote'")));
    }
    @Test void rejectsDeploymentProfileAndInheritedDatabaseUrl() {
        var env = local(); env.setActiveProfiles("csrf-local", "production");
        assertThrows(IllegalStateException.class, () -> CsrfLocalEnvironmentGuard.validate(env));
        assertThrows(IllegalStateException.class, () -> CsrfLocalEnvironmentGuard.validate(local().withProperty("DATABASE_URL", "postgres://remote.invalid/db")));
    }
}
