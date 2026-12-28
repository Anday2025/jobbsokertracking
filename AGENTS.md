# AGENTS: How to work with this codebase

This file collects concrete, actionable knowledge an AI coding agent needs to be productive immediately.

1) Big picture
- Java Spring Boot backend (Java 17). Main class: `src/main/java/com/example/jobtracker/JobTrackerApplication.java`.
- Responsibilities: authentication (JWT), user management, job-application CRUD, email sending via Mailgun, DB migrations via Flyway.
- API surface: REST controllers under `src/main/java/com/example/jobtracker/controller` and `web`.

2) Key architectural patterns and why
- Security: stateless JWT-based auth. JWT creation/validation in `security/JwtService.java` and enforced by `security/JwtAuthFilter.java` + `security/SecurityConfig.java`.
  - Important: JWT secret is read directly from the environment via `System.getenv("JWT_SECRET")` and must be >= 32 chars.
  - Session cookie name: `SESSION` (HTTP-only). Cookie behavior in `AuthController.setSessionCookie` (SameSite=None for secure requests, otherwise Lax).
- Email: `service/MailService.java` composes messages; `service/MailgunClient.java` performs HTTP calls to Mailgun. Mailgun configuration is injected via Spring properties (`MAILGUN_*`).
- Data: JPA entities and repositories; schema migrations live in `src/main/resources/db/migration/V1__init.sql` and Flyway runs automatically (see `application.properties`).

3) Developer workflows (commands)
- Run locally (uses Maven wrapper):
  - Start app: `./mvnw spring-boot:run`
  - Build jar: `./mvnw package` then `java -jar target/job-tracker-0.0.1-SNAPSHOT.jar`
  - Run tests: `./mvnw test`
- API docs (Swagger): available at `http://localhost:8080/swagger-ui.html` when app runs (`springdoc` configuration in `OpenApiConfig.java` and `application.properties`).

4) Required environment variables (explicit)
- DATABASE_URL, DATABASE_USERNAME, DATABASE_PASSWORD (Postgres). See `application.properties`.
- JWT_SECRET — required, must be at least 32 characters (used by `JwtService`).
- MAILGUN_API_KEY, MAILGUN_DOMAIN, MAIL_FROM — required for real email sending (used by `MailgunClient`).
- APP_BASE_URL — optional, used when building links in emails; otherwise `AuthController` builds it from the incoming request.
- MAILGUN_BASE_URL — optional (defaults to `https://api.eu.mailgun.net`).

5) Project-specific conventions & gotchas
- JWT secret is not configured through Spring properties but read directly with `System.getenv`. Tests or local runs must set this env var.
- CORS in `SecurityConfig.corsConfigurationSource()` is configured to allow only production origins (`https://www.jobbsokertracking.no`, `https://jobbsokertracking.no`). For local frontend development either add `http://localhost:...` here or run the frontend from same origin / proxy.
- Verification/reset tokens: tokens are strings used as primary keys in DB tables (`verification_token`, `password_reset_token`) — look at `V1__init.sql` and the `AuthService`/`AuthController` flows.
- Password strength enforcement is centralized in `AuthController.isStrongPassword` (regex: `^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$`). Tests and calls must satisfy this.
- Many controllers return simple Map responses or plain strings (see `AuthController`), not always exception-wrapped DTOs — agents should mirror this style when adding endpoints.

6) Integration points to be careful with
- Mailgun HTTP calls: `MailgunClient` throws RuntimeExceptions with body details on failures and logs request/response to stdout/stderr. When writing features that send mail, prefer to wrap calls or make them resilient.
- Flyway: migrations run at startup. Schema changes must be added to `src/main/resources/db/migration` with proper versioned filenames.
- Security: `SecurityConfig` permits `/api/auth/**` and Swagger endpoints; all `/api/**` otherwise require authentication. When adding endpoints under `/api/` ensure they are intentionally public or protected.

7) Files to open first when repairing or extending behavior
- `src/main/resources/application.properties` — runtime config and Flyway/JPA settings.
- `src/main/java/com/example/jobtracker/security/*` — auth, JWT, filters.
- `src/main/java/com/example/jobtracker/controller/AuthController.java` — registration/login/verify/reset flows and cookie handling.
- `src/main/java/com/example/jobtracker/service/MailgunClient.java` & `MailService.java` — mail sending details and required env vars.
- `src/main/resources/db/migration/V1__init.sql` — canonical schema & token designs.

8) Quick examples (copy-pasteable)
- To create a valid JWT secret locally (example):
  - export JWT_SECRET=$(python3 -c "import secrets; print(secrets.token_urlsafe(48))")
- Start app with env and Maven wrapper:
  - JWT_SECRET=... DATABASE_URL=jdbc:postgresql://... ./mvnw spring-boot:run

9) Where to look for tests and build artifacts
- Tests: `src/test/java/...` (H2 is in test scope). The project includes an H2 dependency for testing only.
- Compiled classes and resources under `target/` after build.

If you want, I can also add small helper scripts (run.sh / run-dev.sh) or a `.env.example` listing the environment variables.

