# Changelog

## [11.0.0](https://github.com/totaldebug/atomic-calendar-revive/compare/v10.4.1...v11.0.0) (2026-12-20)


### ⚠ BREAKING CHANGES

* Dropping Babel removes iOS 12 downleveling; the published bundle now targets ES2021 (Safari 14.1+ / iOS 14.5+, Chrome 85+, Edge 85+, Firefox 79+).

### Bug Fixes

* guard view render() when called before initial update() ([07c12f9](https://github.com/totaldebug/atomic-calendar-revive/commit/07c12f93e21e8c654e9266fc9907ace784417766))
* guard view render() when called before initial update() ([afbbd77](https://github.com/totaldebug/atomic-calendar-revive/commit/afbbd773f9e03c8506daebf16e21a4a28c58b354))
* remove redundant Babel plugin and harden Rollup bundle checks ([4ebd8a8](https://github.com/totaldebug/atomic-calendar-revive/commit/4ebd8a80642f8ce96db44f8bd13aea7a5ef15420))
* remove redundant Babel plugin and harden Rollup bundle checks ([825e1ba](https://github.com/totaldebug/atomic-calendar-revive/commit/825e1ba08016bbb1439f87e997e750004d770df6)), closes [#1873](https://github.com/totaldebug/atomic-calendar-revive/issues/1873)


### Documentation

* document dropped iOS 12 support and ES2021 browser requirement ([426bb8f](https://github.com/totaldebug/atomic-calendar-revive/commit/426bb8f25629df2ba17d8c785a38b4f15ebef439))

## [10.4.1](https://github.com/totaldebug/atomic-calendar-revive/compare/v10.4.0...v10.4.1) (2026-12-20)


### Bug Fixes

* address codebase review findings for bugs, performance, and tooling ([4960006](https://github.com/totaldebug/atomic-calendar-revive/commit/4960006a4a15b50ed24da58b16769d8329834114))
* address codebase review findings for bugs, performance, and tooling ([c70bac9](https://github.com/totaldebug/atomic-calendar-revive/commit/c70bac9f20f9cc8c779c1bdbc048b087c2304d6d))
* address Sourcery review comments on sanitization, stale fetches, language, and editor helpers ([5f60980](https://github.com/totaldebug/atomic-calendar-revive/commit/5f609805419034a188515d50e6f69e72c42a746c))
* block data: and vbscript: URL schemes in HTML sanitizer ([3b3d389](https://github.com/totaldebug/atomic-calendar-revive/commit/3b3d389a85d76ae52a6e421df7efb235c0b5c72e))

## [10.4.0](https://github.com/totaldebug/atomic-calendar-revive/compare/v10.3.1...v10.4.0) (2026-12-20)


### Features

* add Arabic locale ([d50976c](https://github.com/totaldebug/atomic-calendar-revive/commit/d50976c741213bacefe555292fb91891664ac047))
* add Arabic locale ([fac6e93](https://github.com/totaldebug/atomic-calendar-revive/commit/fac6e93e16ff25d803043515284d8451f445b17a))
* add Italian locale ([d86477d](https://github.com/totaldebug/atomic-calendar-revive/commit/d86477d6d386cb047763328e0c8d46a8359a996e))
* **event:** add showTodayTomorrow option for relative day labels ([1183104](https://github.com/totaldebug/atomic-calendar-revive/commit/1183104be09b6a4325afb99d7efd946a4fb7ca0d))
* **event:** add showTodayTomorrow option for relative day labels ([e21b1ed](https://github.com/totaldebug/atomic-calendar-revive/commit/e21b1edc8976303f5b8e9e94f5568ad9fea964c0)), closes [#1815](https://github.com/totaldebug/atomic-calendar-revive/issues/1815)


### Bug Fixes

* complete Spanish (es) localization ([127e859](https://github.com/totaldebug/atomic-calendar-revive/commit/127e859b778fb181f9f7af7212f8b29f2a90afd8))
* complete Spanish (es) localization ([723ae2c](https://github.com/totaldebug/atomic-calendar-revive/commit/723ae2c80e294f19233ebd950899c0d7aa50a01a))
* **event:** preserve relative hours across midnight ([97c8683](https://github.com/totaldebug/atomic-calendar-revive/commit/97c8683a7fb63e0b9c6a52bd8553083c9f1e9816))
* **event:** preserve relative time across midnight ([#1825](https://github.com/totaldebug/atomic-calendar-revive/issues/1825)) ([dc6a02b](https://github.com/totaldebug/atomic-calendar-revive/commit/dc6a02b75e0d3973b32c336c90d894318303c31c))
* **inline:** make all-day events legible with no per-calendar color ([bc259cb](https://github.com/totaldebug/atomic-calendar-revive/commit/bc259cb5d5971ec82fe13a8760499ec529bd3cf0))
* **inline:** make all-day events legible with no per-calendar color ([c55d431](https://github.com/totaldebug/atomic-calendar-revive/commit/c55d431246c7d24b060ef419fcd0ab22a1c2c515)), closes [#1794](https://github.com/totaldebug/atomic-calendar-revive/issues/1794)
* keep entity order when fetching events so hideDuplicates is deterministic ([cb76b93](https://github.com/totaldebug/atomic-calendar-revive/commit/cb76b931bc3342429b65e592f3f943185c727ca5))
* keep entity order when fetching events so hideDuplicates is deterministic ([a1bf686](https://github.com/totaldebug/atomic-calendar-revive/commit/a1bf68605085ba446db944285da913f73ea2aa53))
* localize editor labels and language resolution ([69d7808](https://github.com/totaldebug/atomic-calendar-revive/commit/69d7808411a5ac2708bbd124bac82fe90f77b4a7))
* localize editor labels and language resolution ([813993d](https://github.com/totaldebug/atomic-calendar-revive/commit/813993dd6022c6d644b0d0653cdbed021d51fe4f))
* memoize editor schemas by active language ([6ab8c94](https://github.com/totaldebug/atomic-calendar-revive/commit/6ab8c9419dc7b662b5ba7ac718e7d6859a8f68bb))
* scale compact event title line-height with per-entity fontSize ([f56323f](https://github.com/totaldebug/atomic-calendar-revive/commit/f56323fd56cbf6bdfb0b4fa748a0b2e038b4be9a))
* scale compact event title line-height with per-entity fontSize ([322068d](https://github.com/totaldebug/atomic-calendar-revive/commit/322068dfda9417fb4fce903ffacbc46ff0c6099e)), closes [#1821](https://github.com/totaldebug/atomic-calendar-revive/issues/1821)
