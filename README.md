# MediConnect articles and health texts

The content system of [MediConnect](https://mediconnect.zahidul-islam.com): articles, illnesses, doctors, medicines, questions, health tips and wellness programs, written and reviewed in one place and read by the website. Built with Strapi 5 and TypeScript. Patient records are never stored here.

**[Website](https://mediconnect.zahidul-islam.com)** · **[All documents](https://github.com/Zahidulislam2222/mediconnect-infrastructure-production/blob/main/docs/README.md)** · **[What is live](https://github.com/Zahidulislam2222/mediconnect-infrastructure-production/blob/main/docs/RELEASE-STATUS.md)** · Maintainer: [Zahidul Islam](https://github.com/Zahidulislam2222)

## State, 25 December 2026

| Part | State |
|---|---|
| Content system on the server | Live since October 2026, with the five original articles, all 51 paragraphs and three covers |
| This branch | Strapi 5.67.0 with current packages, tested with a copy of the content; the server still runs the version before |
| Upgrade, backup and restore on the server | Rehearsed on a copy, still to do on the server |
| Two old cover images | Missing in the original storage; to be replaced |

## Development and checks

Copy `.env.example` to an ignored local environment file, configure approved database/upload/bootstrap settings and use the package's supported Node version.

```bash
npm ci
npm run dev
npm test
npm run typecheck:migration
npm run typecheck:runtime
npm run build
```

`npm start` requires the approved runtime configuration. The tests cover migration, runtime/proxy behavior and container packaging. The package has no generic lint script. Do not use the cloud deployment command as a local startup step.

For admin compilation without runtime credentials, run `node scripts/container-build.cjs`. It supplies the maintained build-only placeholders to the compiler child process; those values are never runtime credentials. The normal `npm run build` requires valid configuration.

Article and asset migrations require a plan, explicit authorization for writes and verification of destination content/media. See [article migration](scripts/ARTICLE-MIGRATION.md). Preserve originals and reconcile partial writes before retrying.

## Editorial and operational controls

Require qualified review, provenance and review dates for health content. Restrict editor/admin permissions, protect administration with the approved identity/access policy and verify public delivery separately. Never upload patient records or private recovery material. Back up the database and referenced media consistently and prove restoration before closing operational acceptance.

The [retired content type](retired/README.md) remains inactive. Configuration, source/live parity and complete content/media recovery are independent checks.

[Security](https://github.com/Zahidulislam2222/mediconnect-infrastructure-production/blob/main/docs/SECURITY-ARCHITECTURE.md) · [Privacy](https://github.com/Zahidulislam2222/mediconnect-infrastructure-production/blob/main/docs/PRIVACY-AND-DATA.md) · [Law](https://github.com/Zahidulislam2222/mediconnect-infrastructure-production/blob/main/docs/COMPLIANCE-AND-LAW.md) · [Operations](https://github.com/Zahidulislam2222/mediconnect-infrastructure-production/blob/main/docs/OPERATIONS.md) · [Roadmap](https://github.com/Zahidulislam2222/mediconnect-infrastructure-production/blob/main/docs/ROADMAP.md)

[Contributing](CONTRIBUTING.md) · [Code of conduct](CODE_OF_CONDUCT.md) · [Private vulnerability reporting](SECURITY.md) · [MIT license](LICENSE) · [Third-party notices](THIRD-PARTY-NOTICES.md)
