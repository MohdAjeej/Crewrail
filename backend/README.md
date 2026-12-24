<div align="center">

# Agentic AI Platform — Core Backend Service

**Multi-tenant enterprise backend for zero-trust identity, intelligent document intake, AI-driven revenue operations, proposal lifecycle management, email engagement intelligence, and SEO rank analytics.**

![Java](https://img.shields.io/badge/Java-21%20LTS-ED8B00?style=flat-square&logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.1.1-6DB33F?style=flat-square&logo=springboot&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8.0%2B-4479A1?style=flat-square&logo=mysql&logoColor=white)
![Flyway](https://img.shields.io/badge/Flyway-Migrations%20V1--V11-CC0200?style=flat-square)
![Apache Tika](https://img.shields.io/badge/Apache%20Tika-3.2.2-D22128?style=flat-square)

</div>

---

## Table of Contents

- [Overview](#-overview)
- [Architecture](#-architecture)
- [Core Domain Modules](#-core-domain-modules)
- [Technology Stack](#-technology-stack)
- [Database Schema & Migrations](#-database-schema--migrations)
- [Prerequisites](#-prerequisites)
- [Local Development Setup](#-local-development-setup)
- [Configuration Reference](#-configuration-reference)
- [API Reference](#-api-reference)
- [Build, Test & Production Deployment](#-build-test--production-deployment)
- [Security & Data Privacy Model](#-security--data-privacy-model)

---

## Overview

`agentic-ai-platform` is the Spring Boot REST API powering the **Agentic AI Platform**. It enforces strict tenant isolation across every domain entity (`tenant_id`), authenticates requests via stateless HMAC-SHA256 JWT access tokens + rotating HttpOnly refresh sessions, extracts text from multi-format enterprise documents via Apache Tika, orchestrates Groq LLM workflows (AI list segmentation, email generation grounded in marketing collateral, proposal drafting, tender metadata extraction, and SEO optimization), and runs rate-limited SMTP outreach with pixel/link tracking and IMAP reply synchronization.

---

## Architecture

```text
                       ┌────────────────────────────────────┐
                       │    React 19 + Vite Frontend        │
                       │    (Bearer JWT + HttpOnly Cookie)  │
                       └─────────────────┬──────────────────┘
                                         │ HTTPS / REST JSON (:9095)
                       ┌─────────────────▼──────────────────┐
                       │      Spring Security Filter        │
                       │   OAuth2 Resource Server (JWT)     │
                       │   Public: /api/auth/*, /api/public │
                       └─────────────────┬──────────────────┘
                                         │
        ┌──────────────┬─────────────────┼─────────────────┬──────────────────┐
        ▼              ▼                 ▼                 ▼                  ▼
 ┌────────────┐ ┌─────────────┐ ┌────────────────┐ ┌───────────────┐ ┌────────────────┐
 │    auth    │ │  documents  │ │   marketing    │ │   tracking    │ │   ai / serp    │
 │ JWT, Auth, │ │ Tika Intake │ │ Lists, Assets, │ │ Open Pixel,   │ │ Groq LLM JSON  │
 │  Tenants   │ │ SHA-256 Ded │ │ Proposals, 360 │ │ Click, IMAP   │ │ SerpAPI Ranks  │
 └─────┬──────┘ └──────┬──────┘ └───────┬────────┘ └───────┬───────┘ └────────┬───────┘
       │               │                │                  │                  │
       └───────────────┴────────────────┴────────┬─────────┴──────────────────┘
                                                 │ Spring Data JPA / Flyway
                                       ┌─────────▼─────────┐
                                       │   MySQL 8.0+      │
                                       │  (InnoDB, UTF8MB4)│
                                       └───────────────────┘
```

### Package Layout

```text
src/main/java/com/example/agentic_ai_platform/
├── AgenticAiPlatformApplication.java
├── auth/                  # Tenant management, registration, login, token rotation & logout
├── common/                # Global exception handling (ApiExceptionHandler)
├── documents/             # Document intake, Apache Tika parsing, SHA-256 dedup & binary storage
├── marketing/             # Campaigns, contacts, AI lists, assets, templates, proposals, Customer 360, SEO & IMAP sync
└── security/              # Spring Security filter chain, JWT issuer/verifier & HttpOnly cookie helpers
```

---

## Core Domain Modules

| Module | Capabilities | Key Components |
| :--- | :--- | :--- |
| **Identity & Access (`auth`, `security`)** | Multi-tenant user registration, BCrypt authentication, HMAC-JWT access tokens (15m), rotating refresh sessions (30d), HttpOnly cookie + Bearer header support | `AuthController`, `AuthService`, `SecurityConfig`, `JwtService`, `JwtCookieService` |
| **Document Intake (`documents`)** | Multi-format file upload (`100MB` max), Apache Tika text extraction, SHA-256 duplicate detection, confidence scoring, binary content streaming & permanent deletion | `DocumentIntakeController`, `DocumentIntakeServiceImpl`, `Document`, `DocumentContent` |
| **Campaigns & Content Studio (`marketing`)** | AI outreach drafting grounded in stored marketing brochures (`GroqContentGenerator`), rate-limited bulk SMTP dispatch (`send-bulk`), live dispatch status & cancellation, reusable templates, asset library | `MarketingCampaignController`, `MarketingContentController`, `MarketingAssetController`, `MarketingTemplateController` |
| **Contacts & AI Segmentation (`marketing`)** | UTF-8 CSV import (`Commons CSV`, case-insensitive headers, per-tenant deduplication), natural-language AI audience selection without leaking PII emails/names (`GroqContactSelector`) | `MarketingContactController`, `MarketingCustomerListController`, `MarketingCustomerListServiceImpl` |
| **Proposals & Tender Intake (`marketing`)** | AI proposal drafting, PDF/DOCX tender extraction via Tika + Groq (`extract-document`), manual `Platform` tagging, full proposal edit (`PUT /{id}`), attached document storage & email dispatch (`/{id}/send`), pipeline analytics | `MarketingProposalController`, `MarketingProposal` |
| **Email Tracking & IMAP Inbox (`marketing`)** | Zero-cost `1x1` open tracking pixel, `302` click tracking redirect, per-tenant locked IMAP SSL inbox synchronization (`EmailReplySyncService`) filtering out delivery bounces, read-state tracking | `EmailTrackingController`, `EmailReplySyncService` |
| **Customer 360 & SEO (`marketing`)** | Account health/ARR/tier profiles, telemetry signals, AI next-best-offers, live Google SERP rank lookups (`GoogleSerpRankService`), batch sweeps & Groq SEO optimization | `Customer360Controller`, `SeoKeywordController` |

---

## Technology Stack

| Layer | Technology | Version |
| :--- | :--- | :--- |
| **Language** | Java LTS | `21` |
| **Framework** | Spring Boot (WebMVC, Security, Data JPA, Validation, Mail, OAuth2 Resource Server) | `4.1.1` |
| **Database** | MySQL (InnoDB, `utf8mb4`) | `8.0+` |
| **Migrations** | Flyway (`flyway-core`, `flyway-mysql`) | Managed by Spring Boot `4.1.1` |
| **Document Parsing** | Apache Tika (`tika-core`, `tika-parsers-standard-package`) | `3.2.2` |
| **CSV Processing** | Apache Commons CSV | `1.14.1` |
| **Build Tool** | Maven Wrapper (`./mvnw` / `.\mvnw.cmd`) | Included |

---

## Database Schema & Migrations

Schema lifecycle is strictly managed by **Flyway** (`src/main/resources/db/migration/`). Manual DDL changes are discouraged; add new versioned migrations (`V12__...sql`) instead.

| Version | Migration File | Purpose |
| :--- | :--- | :--- |
| `V1` | `V1__create_identity_schema.sql` | Tenants, users, and refresh session tables |
| `V2` | `V2__create_document_intake.sql` | Document metadata and extraction fields |
| `V3` | `V3__seed_local_development_tenant.sql` | Default local development tenant seed |
| `V4` | `V4__store_original_document_content.sql` | Binary document payload storage (`dms_document_content`) |
| `V5` | `V5__create_marketing_customer_lists.sql` | Segmented customer lists (`mkt_customer_lists`) |
| `V6` | `V6__create_marketing_contacts.sql` | Imported contacts & list membership (`mkt_contacts`) |
| `V7` | `V7__create_marketing_proposals.sql` | Enterprise proposals & pipeline tracking (`mkt_proposals`) |
| `V8` | `V8__create_customer_360.sql` | Customer 360 accounts, signals & offers |
| `V9` | `V9__create_seo_keywords.sql` | Tracked SEO keywords & optimization history |
| `V10` | `V10__add_extended_contact_fields.sql` | Extended contact metadata attributes |
| `V11` | `V11__create_email_tracking_and_replies.sql` | Email open/click events & IMAP reply inbox (`mkt_campaign_replies`) |

---

## Prerequisites

- **Java JDK 21+** (`java -version`)
- **MySQL 8.0+** (`mysql --version`)
- **Git** (Maven is bundled via `./mvnw` / `.\mvnw.cmd`)

---

## Local Development Setup

### 1. Create the MySQL Database

```powershell
Get-Content .\scripts\create-local-database.sql | mysql -u root -p
```

### 2. Configure `.env`

Copy `.env.example` to `.env` on initial setup and populate your local MySQL password, Base64 JWT secret (`openssl rand -base64 32`), and optional API/SMTP credentials:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

### 3. Run the Service

`spring.config.import=optional:file:.env[.properties]` loads `.env` automatically when running from the `agentic-ai-platform` directory:

```powershell
.\mvnw.cmd spring-boot:run
```

- Flyway runs pending migrations automatically on startup and seeds the development tenant.
- API & embedded static dashboard listen on `http://localhost:9095/`.
- A Postman collection is available at `postman/agentic-ai-platform.postman_collection.json`.

---

## Configuration Reference

All properties in `src/main/resources/application.properties` bind to environment variables (loaded from `.env` or systemd/container env):

| Variable | Description | Default |
| :--- | :--- | :--- |
| `DATABASE_URL` | MySQL JDBC connection string | `jdbc:mysql://localhost:3306/agentic_ai_platform` |
| `DATABASE_USERNAME` | MySQL user | `root` |
| `DATABASE_PASSWORD` | MySQL password | Required |
| `JWT_SECRET_BASE64` | Base64 HMAC-SHA256 key (`>= 32` decoded bytes) | Required |
| `AUTH_REGISTRATION_ENABLED` | Allow `POST /api/auth/register` | `false` |
| `AUTH_COOKIE_SECURE` | Mark auth cookies `Secure` (set `false` on local HTTP) | `true` |
| `SERVER_PORT` | HTTP server port | `9095` |
| `DOCUMENTS_MAX_FILE_SIZE` | Max multipart file upload size | `100MB` |
| `DOCUMENTS_MAX_REQUEST_SIZE` | Max multipart HTTP request size | `105MB` |
| `GROQ_API_KEY` | Groq Cloud API key for LLM workflows | Optional |
| `GROQ_MODEL` | Groq chat completions model | `openai/gpt-oss-120b` |
| `GROQ_BASE_URL` | Groq API base URL | `https://api.groq.com/openai/v1` |
| `SMTP_HOST` / `SMTP_PORT` | Outbound SMTP host and port | `587` |
| `SMTP_USERNAME` / `SMTP_PASSWORD` | SMTP credentials | Optional |
| `SMTP_AUTH` / `SMTP_STARTTLS` / `SMTP_SSL` | SMTP TLS/auth toggles | `true` / `true` / `false` |
| `SMTP_FROM` / `SMTP_ALLOWED_FROM` | Default and allowed sender addresses | `verified-sender@example.com` |
| `SMTP_BATCH_SIZE` / `SMTP_PAUSE_SECONDS` | Campaign dispatch throttling | `25` / `60` |
| `IMAP_HOST` / `IMAP_PORT` | Inbound IMAP SSL host/port for reply sync | `${SMTP_HOST}` / `993` |
| `IMAP_USERNAME` / `IMAP_PASSWORD` | Inbound IMAP credentials | `${SMTP_USERNAME}` / `${SMTP_PASSWORD}` |
| `TRACKING_BASE_URL` | Public base URL embedded in open pixels & click links | `http://localhost:9095` |
| `SERPAPI_API_KEY` | SerpAPI key for Google rank lookups | Optional |
| `SERPAPI_ENGINE` / `SERPAPI_GL` / `SERPAPI_HL` | Search engine, country, and language | `google` / `us` / `en` |
| `MARKETING_CSV_MAX_FILE_BYTES` | Max contact CSV upload size | `5242880` (`5 MiB`) |
| `MARKETING_CSV_MAX_ROWS` | Max non-blank rows per CSV import | `2000` |
| `MARKETING_CSV_MAX_TOTAL_CONTACTS` | Max contacts stored per tenant | `2000` |

---

## API Reference

All `/api/documents/**` and `/api/marketing/**` endpoints require a valid `Authorization: Bearer <accessToken>` header. Requests are strictly scoped to the `tenant_id` JWT claim.

### Authentication (`/api/auth`)

- `POST /api/auth/register` — Register a user within an existing tenant (`409 Conflict` if duplicate email)
- `POST /api/auth/login` — Authenticate and issue access + refresh tokens (`HttpOnly` cookies + JSON)
- `POST /api/auth/refresh` — Rotate refresh token session
- `POST /api/auth/logout` — Revoke active refresh session

### Document Intake (`/api/documents`)

- `POST /api/documents/intake` — Upload & parse document via Apache Tika with SHA-256 deduplication
- `GET /api/documents` — List tenant documents
- `GET /api/documents/{id}` — Retrieve extracted document metadata
- `GET /api/documents/{id}/content` — Stream/download original stored binary file
- `DELETE /api/documents/{id}` — Permanently delete document metadata and stored binary (`204 No Content`)

### Marketing, Proposals & Revenue Intelligence (`/api/marketing`)

- **Customer Lists & Contacts:**
  - `GET|POST /api/marketing/customer-lists`, `GET|PUT|DELETE /api/marketing/customer-lists/{id}`, `GET /api/marketing/customer-lists/{id}/contacts`
  - `POST /api/marketing/customer-lists/ai-generate` — AI contact selection from tenant CSV records
  - `GET /api/marketing/contacts`, `POST /api/marketing/contacts/import` — UTF-8 CSV contact import (`email` required; optional `firstName`, `lastName`, `company`, `title`, `industry`, `country`, `annualRevenue`, `customerStatus`, `churnProbability`)
- **Campaigns, Content, Assets & Templates:**
  - `POST /api/marketing/content/generate` — Groq LLM outreach drafting grounded in tenant assets
  - `GET /api/marketing/campaigns`, `GET /api/marketing/campaigns/sender-config`, `POST /api/marketing/campaigns/send-bulk`, `GET /api/marketing/campaigns/{id}/status`, `POST /api/marketing/campaigns/{id}/cancel`
  - `GET|POST /api/marketing/assets`, `POST /api/marketing/assets/bulk`, `GET|PUT|DELETE /api/marketing/assets/{id}`, `GET /api/marketing/assets/{id}/content`, `GET /api/marketing/assets/folders`
  - `GET|POST /api/marketing/templates`, `DELETE /api/marketing/templates/{id}`
- **Proposals (`/api/marketing/proposals`):**
  - `GET|POST /api/marketing/proposals`, `GET|PUT|DELETE /api/marketing/proposals/{id}` (supports `platform`, `tenderId`, dates, budget, status, and editable metadata)
  - `POST /api/marketing/proposals/generate` — AI proposal drafting
  - `POST /api/marketing/proposals/extract-document` — Tika + Groq AI tender/RFP extraction
  - `POST /api/marketing/proposals/upload`, `GET /api/marketing/proposals/{id}/document`, `POST /api/marketing/proposals/{id}/send`, `GET /api/marketing/proposals/pipeline`
- **Customer 360 & SEO:**
  - `GET|POST /api/marketing/customer-360`, `GET|PUT /api/marketing/customer-360/{id}`, `GET|POST /api/marketing/customer-360/{id}/signals`, `GET|POST /api/marketing/customer-360/{id}/offers`
  - `GET /api/marketing/seo/config`, `GET|POST /api/marketing/seo/keywords`, `DELETE /api/marketing/seo/keywords/{id}`, `POST /api/marketing/seo/keywords/{id}/optimize`, `POST /api/marketing/seo/keywords/{id}/check-rank`, `POST /api/marketing/seo/sweep`
- **Email Tracking & Replies:**
  - Public tracking: `GET /api/public/track/open/{campaignId}/{encodedEmail}.png`, `GET /api/public/track/click`
  - Authenticated inbox: `GET /api/marketing/replies`, `POST /api/marketing/replies/sync`, `PATCH /api/marketing/replies/{id}/read`, `GET /api/marketing/tracking/summary`, `GET /api/marketing/tracking/events`

---

## Build, Test & Production Deployment

### Run Tests & Package Executable JAR

```powershell
# Run automated test suite
.\mvnw.cmd test

# Build production fat JAR (target/agentic-ai-platform-0.1.0-SNAPSHOT.jar)
.\mvnw.cmd clean package -DskipTests
```

### Run Packaged JAR on Linux / VPS

```bash
java -Xms512m -Xmx1536m -jar /opt/Ai-Agentic/backend/app.jar
```

When running behind `systemd` + Nginx reverse proxy:
- Store secrets in `/opt/Ai-Agentic/backend/.env` with `chmod 600` (owned by the service user) and reference it via `EnvironmentFile=` in the unit file.
- Set `AUTH_COOKIE_SECURE=true` and `TRACKING_BASE_URL=https://<your-domain>` in production.

---

## Security & Data Privacy Model

- **Tenant Isolation:** Every authenticated endpoint extracts `tenant_id` from the verified JWT claim and scopes all repository queries (`findAllByTenantId...`, `findByIdAndTenantId`) to that tenant.
- **PII Protection in AI Prompts:** `GroqContactSelector` transmits only internal surrogate UUIDs and business attributes (`company`, `title`, `industry`, `country`, `annualRevenue`, `customerStatus`, `churnProbability`)—never contact names or email addresses.
- **No CSRF Token Endpoint Needed:** Browser SPA uses stateless Bearer tokens + `HttpOnly` SameSite cookies; `/api/auth/csrf` is intentionally absent.
- **Secret Hygiene:** Never commit `.env`, database passwords, JWT keys, SMTP/IMAP credentials, or API keys to version control.
