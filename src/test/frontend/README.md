Frontend regression tests use Playwright and mocked API responses; no running backend or production connection is needed.

Install the verified Playwright runtime and its matching headless Chromium in a temporary directory:

```sh
npm install --prefix /tmp/jobtracker-ui playwright@1.66.1
node /tmp/jobtracker-ui/node_modules/playwright/cli.js install chromium --only-shell
NODE_PATH=/tmp/jobtracker-ui/node_modules node --test src/test/frontend/*.test.cjs
```

Each test-file worker reuses one browser, while every test receives a fresh browser context. Mock routes are drained before closing contexts. The standard command keeps test files parallel; no retries or extended timeouts are used.

The suite checks the NO/EN selector, SVG globe, selected state, keyboard navigation, repeated selection, language persistence, header placement and text contrast. It runs both themes at all three widths, checks theme persistence across reload/login/logout, theme selection before CSS loads, keyboard focus and modal navigation, translated auth dialogs, autofocus stability after changing dialog views, sticky header scrolling and modal layering, and the automatic copyright year. Status badges and primary controls are checked for a minimum text contrast ratio of 4.5:1. Auth and application requests are mocked; no real accounts or email requests are created.

Use the bundled Chromium by default. An optional `CHROME_PATH` is rejected before test execution when its browser major version differs from the installed Playwright browser metadata; local Chrome 159 hung during page creation with the Playwright 1.66.1 runtime for Chromium 161. The tests cover filter and dropdown order, separate status counts, the sent total (excluding planned applications), creation, status changes in both directions, deletion, empty lists, persistence after reload, both languages and footer translations, removal of the progress indicator, closed-application deadline styling and viewport overflow at 375, 768 and 1440 pixels. API responses and persistence are simulated in the browser tests; backend tests exercise actual API and database behavior. Set `SCREENSHOT_DIR` to an existing directory to save screenshots.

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
