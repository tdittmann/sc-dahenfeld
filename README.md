# SC Dahenfeld 1946 e.V.

![Build Status](https://github.com/tdittmann/sc-dahenfeld/actions/workflows/main.yml/badge.svg)
![Known Vulnerabilities](https://snyk.io/test/github/tdittmann/sc-dahenfeld/badge.svg)
[![codecov](https://codecov.io/gh/tdittmann/sc-dahenfeld/graph/badge.svg?token=CdPZyndcfi)](https://codecov.io/gh/tdittmann/sc-dahenfeld)
[![Quality Gate Status](https://sonarcloud.io/api/project_badges/measure?project=tdittmann_sc-dahenfeld&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=tdittmann_sc-dahenfeld)
[![Vulnerabilities](https://sonarcloud.io/api/project_badges/measure?project=tdittmann_sc-dahenfeld&metric=vulnerabilities)](https://sonarcloud.io/summary/new_code?id=tdittmann_sc-dahenfeld)
[![Bugs](https://sonarcloud.io/api/project_badges/measure?project=tdittmann_sc-dahenfeld&metric=bugs)](https://sonarcloud.io/summary/new_code?id=tdittmann_sc-dahenfeld)
[![Security Rating](https://sonarcloud.io/api/project_badges/measure?project=tdittmann_sc-dahenfeld&metric=security_rating)](https://sonarcloud.io/summary/new_code?id=tdittmann_sc-dahenfeld)
[![Maintainability Rating](https://sonarcloud.io/api/project_badges/measure?project=tdittmann_sc-dahenfeld&metric=sqale_rating)](https://sonarcloud.io/summary/new_code?id=tdittmann_sc-dahenfeld)
[![Code Smells](https://sonarcloud.io/api/project_badges/measure?project=tdittmann_sc-dahenfeld&metric=code_smells)](https://sonarcloud.io/summary/new_code?id=tdittmann_sc-dahenfeld)
[![Lines of Code](https://sonarcloud.io/api/project_badges/measure?project=tdittmann_sc-dahenfeld&metric=ncloc)](https://sonarcloud.io/summary/new_code?id=tdittmann_sc-dahenfeld)

Club app of SC Dahenfeld 1946 e.V. Since **7.0.0** it is built with **Ionic + Vue + Capacitor**
and reads the Joomla Web Services API of the club website (`/api/index.php/v1/scdapp|scdevents|scdstats`).

## Setup

```bash
npm install
npm run dev            # Vite dev server (browser), API from .env.development
```

`VITE_API_BASE` (public API URL) lives in `.env.development` / `.env.production`. Local overrides go into
`.env.*.local` (git-ignored). No secrets belong in this repo: no credentials, keystores, `.p8`/`.p12` files
or `google-services.json`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | dev server with hot reload |
| `npm run lint` · `npm run format:check` | ESLint (Vue + TS) · Prettier |
| `npm test` | Vitest unit/component tests (API mocked with MSW) |
| `npm run build` | type check (`vue-tsc`) + production build into `www/` (with CSP) |
| `npm run sync` | build + `npx cap sync` (copies `www/` into the native projects) |

## Structure

```
src/
  api/          fetch wrapper (timeout, typed errors), JSON:API reader, one module per resource
  models/       domain types
  stores/       Pinia stores (news, navigation, device …)
  composables/  useResource (offline cache), useTheme, usePush, useOnline
  native/       wrappers around Capacitor plugins (storage, secure storage, push, browser …)
  router/       routes + menu entry → route mapping
  views/        one view per route (IonPage)
  components/   presentational pieces ported from the mockups
  theme/        design tokens → Ionic variables, app styles (light + dark)
  i18n/de.ts    all UI strings
tests/          Vitest specs + MSW mocks (fake data only)
```

## Local data from 6.x

The Angular app stored `pushToken`, `darkMode` and `devMode` in `@ionic/storage` (default database). 7.x reads
the same database: `darkMode` seeds the theme setting, `pushToken` is sent once as `legacyToken` when the
device registers (server moves it from `#__tdwapp`), `devMode` is deleted. The device secret (and later the
admin token) is stored in the iOS keychain / Android keystore (`@capgo/capacitor-secure-storage`).

## Release

1. Set the same version on both platforms (`package.json`, Android `versionName` + higher `versionCode`,
   iOS `MARKETING_VERSION` + higher build number).
2. `npm run sync` (iOS uses Swift Package Manager: `ios/App/CapApp-SPM`, no CocoaPods).
3. Android: `npx cap open android` → signed AAB → Play Console internal testing → staged rollout.
   Push needs `android/app/google-services.json` (Firebase, not in git).
4. iOS: `npx cap open ios` → Archive → TestFlight → App Store review.
5. Before each store release: install the current store build, then the new build over it, and check
   dark mode, the device migration and that a test push arrives exactly once (spec §4.13.8.11, 1–2).
