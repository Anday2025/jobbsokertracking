Frontend regression tests use Playwright and mocked API responses; no running backend or production connection is needed.

Install Playwright in a temporary directory, then run using locally installed Chrome:

```sh
npm install --prefix /tmp/jobtracker-ui playwright
NODE_PATH=/tmp/jobtracker-ui/node_modules \
CHROME_PATH='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' \
node --test src/test/frontend/*.test.cjs
```

The suite checks the NO/EN selector, SVG globe, selected state, keyboard navigation, repeated selection, language persistence, header placement and text contrast. It runs both themes at all three widths, checks theme persistence across reload/login/logout, theme selection before CSS loads, keyboard focus and modal navigation, translated auth dialogs and the automatic copyright year. Status badges and primary controls are checked for a minimum text contrast ratio of 4.5:1. Auth and application requests are mocked; no real accounts or email requests are created.

Alternatively, install Playwright Chromium and omit `CHROME_PATH`. The tests cover filter and dropdown order, separate status counts, the sent total (excluding planned applications), creation, status changes in both directions, deletion, empty lists, persistence after reload, both languages and footer translations, removal of the progress indicator, closed-application deadline styling and viewport overflow at 375, 768 and 1440 pixels. API responses and persistence are simulated in the browser tests; backend tests exercise actual API and database behavior. Set `SCREENSHOT_DIR` to an existing directory to save screenshots.

Backend tests use an isolated H2 database by default:

```sh
JWT_SECRET=local-test-secret-at-least-32-characters ./mvnw test
```

To verify PostgreSQL persistence and the existing Flyway schema, explicitly override the test datasource with a disposable local PostgreSQL database. Never use a production connection:

```sh
JWT_SECRET=local-test-secret-at-least-32-characters ./mvnw test \
  -Dspring.datasource.url=jdbc:postgresql://localhost:55439/postgres \
  -Dspring.datasource.username=andayberhe \
  -Dspring.datasource.password= \
  -Dspring.datasource.driver-class-name=org.postgresql.Driver \
  -Dspring.flyway.enabled=true \
  -Dspring.jpa.hibernate.ddl-auto=validate
```

No migration is needed: `job_application.status` is `VARCHAR(50)` and JPA stores enum names. Existing status values are unchanged. Once `INTERVJU_AVSLATT` has been saved, rolling back to a backend without that enum value would require handling those rows first.
