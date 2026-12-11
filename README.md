<!-- markdownlint-disable MD013 MD033 MD041 -->
<p align="center">
  <img src="assets/yasdah-logo.svg" alt="Yasdah logo" width="96">
</p>

<h1 align="center">Yasdah · يصدح</h1>

<p align="center"><strong>Post once. Resonate everywhere.</strong></p>

<p align="center"><a href="https://yasdah.com">yasdah.com</a> (launching soon)</p>

Yasdah is a social publishing workspace for Facebook Pages and Instagram accounts, fluent in Arabic, Turkish and English. You write a post, choose where it goes, publish it now or schedule it, follow it on a calendar and measure how each account is doing. Arabic runs fully right to left, designed that way rather than mirrored as an afterthought.

> The product source is private; this repository contains documentation, screenshots and curated code samples.

Yasdah is in private beta, by invitation.

## Screenshots

The screenshots come from the visual-regression suite and show sample data.

![Landing page with the composer preview](screenshots/landing-en.png)

| Home | Composer |
| --- | --- |
| ![Dashboard home: posts that need attention, the week ahead and activity](screenshots/home-en.png) | ![Composer with destinations, AI writing help and scheduling](screenshots/composer-en.png) |

![Content calendar in month view](screenshots/calendar-en.png)

### Arabic, right to left, dark theme

<p align="center">
  <img src="screenshots/home-ar-mobile.png" alt="Home screen in Arabic on a phone, dark theme" width="300">
  &nbsp;&nbsp;
  <img src="screenshots/composer-ar-mobile.png" alt="Composer in Arabic on a phone, dark theme" width="300">
</p>

## Features

### Publishing

- One draft for several connected Facebook Pages and Instagram accounts, with a preview as you type.
- Publish now, schedule, or keep as a draft. The composer publishes Facebook text and image posts and Instagram image posts. Video can be kept in drafts, but is not published from the composer yet.
- AI writing help in the composer: write, improve, or suggest hashtags.
- A content calendar showing scheduled, published and failed posts, with retry for failures.
- Campaigns to group posts.

### Media

- A private media library for images and videos: upload once, search by name or type, reuse.
- AI clipping: suggested short clips from a longer video, with timing, framing and caption adjustments, then download or save to the library.

### Insights

- Analytics per connected account by metric and period, with CSV export. Available metrics depend on the platform and account.
- Post insights and comments on published posts.
- An AI advisor conversation for each connected account.

### Workspaces

- Shared workspaces with their own accounts, posts and media, kept apart from personal ones.
- Owner, Admin, Editor and Viewer roles, invitations, and post review requests.
- Notifications and an activity view.

### Languages and plans

- English, Arabic and Turkish interface, with full right-to-left layout in Arabic and light and dark themes.
- Free, Pro and Business plans, with checkout through Paddle.

## Architecture

```mermaid
flowchart LR
    B[Browser] -->|pages and API proxy| W[Next.js]
    W --> A[NestJS API]
    A --> P[(PostgreSQL)]
    A --> R[(Redis / BullMQ)]
    R --> J[Background jobs]
    J --> P
    J --> M[Meta Graph API]
    J --> AI[AI provider]
    A --> S[(S3-compatible storage)]
    J --> S
    B -->|short-lived signed URLs| S
    B -->|checkout| PD[Paddle]
    PD -->|webhooks| A
```

- **Web.** Next.js serves the localized public site and the dashboard. API calls from the browser pass through a proxy on the same origin.
- **API.** NestJS modules hold the domain logic and publish an OpenAPI description, from which the typed frontend client is generated.
- **State.** PostgreSQL is the authority for publishing state. Redis holds delayed and retried work.
- **Jobs.** Background processors publish scheduled posts, collect analytics and process media and clips.
- **Media.** Files live in private object storage, behind a storage interface that keeps the provider replaceable.

## Tech stack

| Area | Tools |
| --- | --- |
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4, Radix UI, SWR, next-intl, Motion, Recharts, Zod |
| Backend | NestJS 11, TypeScript, MikroORM, BullMQ, OpenAPI with Orval client generation |
| Data and media | PostgreSQL, Redis, S3-compatible object storage, FFmpeg |
| Services | Meta Graph API, Google Gemini, Paddle |
| Quality and delivery | Jest, Vitest, Playwright, ESLint, Docker, GitHub Actions |

## Engineering highlights

- **Durable scheduling.** Publishing state lives in the database and queued jobs are idempotent, so queue and database can be brought back into agreement after a retry or restart.
- **One data layer.** Reads go through domain SWR hooks over a generated, typed client. Writes go through a single wrapper that handles errors and cache invalidation.
- **Copy that cannot drift.** A check compares the English, Arabic and Turkish catalogs: same keys, same ICU placeholders, consistent product terms.
- **Right-to-left under test.** Visual-regression baselines pair English light desktop with Arabic dark mobile. Arabic social preview images are pre-rendered in a real browser so the script is shaped correctly.
- **Change-aware CI.** Each diff is classified to decide which jobs run. An unrecognized path runs everything.
- **Traceable releases.** Container images are tied to a reviewed commit and referenced by digest, and the deployment contract is checked by hash.

A few of these are visible in [`samples/`](samples/README.md).

## Author

Built by Yahya Chanat.

- LinkedIn: <https://www.linkedin.com/in/yahya-chanat-827909223/>
- Portfolio: <https://yahyachanat.me>

## License

All rights reserved. See [LICENSE](LICENSE).
