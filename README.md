*This project has been created as part of the 42 curriculum by abenkaro, mhoussas, hfalati, zel-yama.*

# Ring Zero

## Description

**Ring Zero** is a self-hosted social networking and collaboration platform built for Capture the Flag (CTF) players and cybersecurity enthusiasts. Its goal is to bring together competition discovery, technical writeups, team recruitment, community discussions, and real-time player communication inside a single secure web application.

Rather than scattering team coordination, event tracking, and knowledge sharing across separate tools, Ring Zero provides a unified workspace where players can build their cybersecurity profiles, form CTF squads, share writeups and resources, follow upcoming competitions, and collaborate in real time.

### Key Features

- **Community Feed & Technical Writeups**: Publish, edit, and organize posts across dedicated categories (`CTF`, `News`, `Learning`, `General`, and `Team`), attach images, react with likes, and engage in post discussions.
- **CTF Teams (Organizations)**: Create and manage CTF teams with public profiles, avatars, member roles (`Owner`, `Admin`, `Member`), direct invitations, join request workflows, ownership transfers, and team-scoped publications.
- **Real-Time Direct Messaging & Social Graph**: Connect with other players through friend requests, live online presence indicators, user blocking, and persistent one-on-one WebSocket chat with unread counters.
- **Account Security & Authentication**: Register with email verification and password recovery, sign in via GitHub OAuth 2.0, manage sessions through secure `httpOnly` cookie rotation, and protect accounts with TOTP-based Two-Factor Authentication (2FA) and single-use recovery codes.
- **Advanced Search & Moderation**: Filter, sort, and paginate across posts, users, and teams; manage accounts and moderate community content through role-based staff views (`Admin` and `Moderator`).
- **CTF Competition Hub & Compliance**: Browse upcoming and ongoing CTF competitions fetched from CTFtime with server-side caching, alongside dedicated Privacy Policy and Terms of Service pages served over HTTPS.

---

## Instructions

### Prerequisites

- **For containerized deployment (recommended)**:
  - **Docker Engine** (`>= 24.0`) and **Docker Compose** (`v2`)
  - A Unix-like shell with `openssl` and `sed` (for generating local secrets)
  - **Google Chrome** (latest stable, mandatory); **Microsoft Edge** and **Mozilla Firefox** are also supported for the additional-browsers module
  - Available local ports: `8443` (HTTPS reverse proxy), `5432` (PostgreSQL on loopback), `8025` (Mailpit web inbox), and `1025` (Mailpit SMTP)
- **For local development and running tests (optional)**:
  - **Node.js** (`>= 24.9`, required for the Jest ESM test runner)
  - **pnpm** (`12.15.0`)
  - **GNU Make** and a running **PostgreSQL 17** instance (if running outside Docker)

### 1. Environment Configuration

From the repository root, create a local `.env` file from `.env.example` and populate the required secrets and credentials. You can either edit `.env` manually or generate strong random defaults with the snippet below:

```bash
(umask 077 && cp .env.example .env)
sed -i \
  -e "s/^POSTGRES_PASSWORD=$/POSTGRES_PASSWORD=$(openssl rand -hex 16)/" \
  -e "s/^JWT_ACCESS_SECRET=$/JWT_ACCESS_SECRET=$(openssl rand -hex 32)/" \
  -e "s/^JWT_REFRESH_SECRET=$/JWT_REFRESH_SECRET=$(openssl rand -hex 32)/" \
  -e "s/^TWO_FACTOR_ENCRYPTION_KEY=$/TWO_FACTOR_ENCRYPTION_KEY=$(openssl rand -hex 32)/" \
  -e 's/^ADMIN_EMAIL=$/ADMIN_EMAIL=admin@example.test/' \
  -e "s/^ADMIN_PASSWORD=$/ADMIN_PASSWORD=$(openssl rand -hex 16)/" \
  -e 's/^GITHUB_CLIENT_ID=$/GITHUB_CLIENT_ID=placeholder/' \
  -e 's/^GITHUB_CLIENT_SECRET=$/GITHUB_CLIENT_SECRET=placeholder/' .env
```

Key environment variable groups defined in [`.env.example`](.env.example):

| Group | Variables | Purpose |
|---|---|---|
| **Database** | `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_PORT` | PostgreSQL database credentials and local port binding |
| **Public Origin & TLS** | `PUBLIC_URL`, `SERVER_NAME`, `HTTPS_PORT` | Public HTTPS URL and NGINX server settings (defaults to `https://localhost:8443`) |
| **Auth & Security** | `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `TWO_FACTOR_ENCRYPTION_KEY` | Token signing secrets and encryption key for stored 2FA secrets |
| **OAuth 2.0** | `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Credentials for a GitHub OAuth App (homepage `https://localhost:8443`, callback `https://localhost:8443/api/auth/github/callback`) |
| **Admin Seed** | `ADMIN_EMAIL`, `ADMIN_USERNAME`, `ADMIN_PASSWORD` | Initial administrator account seeded automatically on startup |
| **Mail / SMTP** | `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`, `SMTP_USER`, `SMTP_PASSWORD` | Outbound email configuration (defaults to the bundled Mailpit container for local testing) |
| **External Data** | `CTFTIME_CACHE_TTL_SECONDS` | Cache duration for CTFtime competition listings |

> **Note on GitHub OAuth**: Placeholder values allow full email/password testing. To enable GitHub sign-in, replace `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` with credentials from a GitHub OAuth App.

### 2. Running with Docker Compose (Recommended)

Build and start the full stack in detached mode:

```bash
docker compose up --build -d
```

Alternatively, run `make up` to build and start in the foreground.

Docker Compose starts PostgreSQL and Mailpit, runs Prisma database migrations, seeds default post categories and the configured administrator account, and brings up the NestJS API, Next.js web application, and NGINX HTTPS reverse proxy.

Check container health and logs if needed:

```bash
docker compose ps
docker compose logs -f postgres api web proxy mailpit
```

### 3. Accessing and Using the Application

1. **Open the application**: Navigate to `https://localhost:8443` and accept the locally generated self-signed TLS certificate in your browser.
2. **Register and verify an account**: Sign up with an email and password, then open the local Mailpit inbox at `http://localhost:8025` to click the verification link.
3. **Test social & real-time features**: Sign in with a second account in another browser profile or window to try friend requests, live presence updates, direct chat, and team invitations.
4. **Access administration tools**: Sign in using `ADMIN_EMAIL` and `ADMIN_PASSWORD` from your `.env` file and open `/dashboard/admin/users` to manage users and assign `ADMIN` or `MODERATOR` roles. The startup seed reapplies these admin values on restart, so keep them stable in `.env`.
5. **Legal pages**: The Privacy Policy (`/privacy`) and Terms of Service (`/terms`) are accessible from the landing page, authentication screens, and navigation.
6. **Stop or reset the stack**:
   - Stop containers while keeping database records, uploads, and certificates: `docker compose down`
   - Stop containers and wipe all persisted volumes: `docker compose down -v`

### 4. Local Development, Build, and Tests (Optional)

Run the following commands from the repository root:

```bash
# Install workspace dependencies
pnpm install --frozen-lockfile

# Run the full automated test suite (infrastructure, API, SQL migrations, and web tests)
pnpm test

# Build both the backend and frontend packages
pnpm build
```

---

## Team Information

| Login | Assigned Role(s) | Responsibilities |
|---|---|---|
| `abenkaro` | Technical Lead / Architect & Developer | Defined the monorepo architecture, technology stack, deployment pipeline, and security model; reviewed critical changes and implemented authentication, OAuth 2.0, 2FA, real-time notifications, CTFtime integration, HTTPS reverse-proxy deployment, and CI workflows. |
| `mhoussas` | Project Manager (PM) & Developer | Coordinated team planning, milestone tracking, meeting syncs, and blocker resolution; designed and built the real-time WebSocket chat system, live online presence tracking, and the friendships and user-blocking lifecycle. |
| `hfalati` | Product Owner (PO) & Developer | Owned product vision, feature prioritization, backlog definition, and feature validation; implemented the community feed, post/like/comment system, post media uploads, advanced search, and role-based administration and moderation tools. |
| `zel-yama` | Developer | Built user profiles, account settings, avatar upload pipelines, and the CTF team/organization system including team discovery, invitations, join requests, member role management, ownership transfer, and team posts. |

---

## Project Management

### Work Organization & Task Distribution

- **Feature-Vertical Ownership**: To minimize merge conflicts and encourage full-stack understanding, the project was split into clear functional domains (Authentication & Infrastructure, Real-Time Messaging & Social Graph, Content Feed & Moderation, Profiles & Organizations). Each developer owned their features end-to-end across the database schema, backend API, and frontend UI.
- **Iterative Milestones**: Work was broken down into manageable milestones — starting from core infrastructure and authentication, moving through profiles, social features, teams, and feed interactions, and concluding with advanced search, real-time notifications, cross-browser verification, and hardening.
- **Code Quality & Peer Review**: Feature development took place on dedicated branches merged into `main` through peer-reviewed pull requests. Every PR went through automated CI checks (linting, builds, and tests) and followed Conventional Commits enforced locally via Git hooks.

### Tools & Communication

- **Issue Tracking & Source Control**: **GitHub Issues** and **GitHub Pull Requests** were used to plan features, assign ownership, track bugs, and review code changes.
- **Automation & Standards**: **GitHub Actions** handled continuous integration, while **Husky** and **Commitlint** standardized commit history across the team.
- **Team Communication**: A dedicated **Discord** server supported daily asynchronous updates, quick troubleshooting, and voice calls, complemented by regular **in-person campus meetings** to align on API contracts, schema changes, UI consistency, and integration milestones.

---

## Technical Stack

### System Architecture

```mermaid
flowchart LR
    Browser["Web Browser (Chrome / Edge / Firefox)"] -->|HTTPS & WSS :8443| Proxy["NGINX Reverse Proxy (TLS 1.2/1.3)"]
    Proxy -->|"/"| Web["Next.js Web App (:3000)"]
    Proxy -->|"/api/* & /socket.io/*"| API["NestJS API & Socket.IO (:3001)"]
    Web -->|Internal SSR Requests| API
    API -->|Prisma ORM| DB[("PostgreSQL 17")]
    API -->|SMTP| Mail["Mailpit / SMTP Server"]
    API -->|Cached HTTPS Fetch| CTFtime["CTFtime Public API"]
```

### Frontend (`apps/web`)

- **Next.js (App Router) & React**: Provides file-based routing, server and client component separation, and server-side session checks for protected routes.
- **TypeScript**: Ensures type safety across page props, API responses, and shared UI state.
- **Tailwind CSS & shadcn/ui**: Utility-first styling paired with accessible, customizable UI primitives (`shadcn/ui`, Base UI, Lucide icons) for a consistent, responsive design across desktop and mobile viewports.
- **React Hook Form & Zod**: Declarative form handling with schema-based client-side validation.
- **Socket.IO Client & Sonner**: Real-time WebSocket connectivity for chat, presence, and notifications, alongside toast notifications for immediate action feedback.

### Backend (`apps/api`)

- **NestJS (Express) & TypeScript**: Modular dependency-injected architecture with cleanly separated feature modules, route guards, pipes, and DTO validation (`class-validator` and `class-transformer`).
- **Socket.IO (`@nestjs/websockets`)**: Authenticated real-time gateways managing multi-session connections, direct messaging, live online status, and notification delivery.
- **Security & Auth Libraries**: `Passport.js` (JWT & GitHub OAuth 2.0 strategies), `bcrypt` for password hashing, `otplib` and `qrcode` for TOTP 2FA, `Helmet` for HTTP security headers, and `@nestjs/throttler` for rate limiting.
- **Media & Email**: `Multer` for handling validated avatar and post image uploads, and `Nodemailer` for account verification and password recovery emails.

### Database & ORM (`PostgreSQL 17` + `Prisma ORM`)

- **Why PostgreSQL**: Ring Zero revolves around strongly relational data — user accounts, OAuth links, bidirectional friendships, user blocks, multi-role teams, invitations, categorized posts, comments, likes, direct conversations, and notifications. A relational database guarantees referential integrity, cascading deletes, composite uniqueness constraints, and ACID transactions for security-critical operations (such as single-use 2FA verification and deduplicated conversation creation).
- **Why Prisma ORM**: Provides a declarative multi-file schema, versioned SQL migrations, parameterized queries that mitigate SQL injection, and generated TypeScript types that keep the API layer synchronized with the database structure.

### Infrastructure & Developer Tooling

- **Docker & Docker Compose**: Packages the entire application (proxy, web, API, database, and mail server) into reproducible containers with health checks and persistent named volumes.
- **NGINX Reverse Proxy**: Terminates TLS 1.2/1.3 and routes web traffic, REST API calls, and WebSocket upgrades under a single HTTPS origin, allowing secure `httpOnly` cookies and WSS connections without cross-origin credential friction.
- **Mailpit**: Local SMTP server and web inbox bundled in Compose for testing email verification and password reset flows without external mail dependencies.
- **Testing & Monorepo Management**: Managed as a `pnpm` workspace with automated unit, integration, infrastructure, and embedded PostgreSQL (`PGlite`) migration tests.

---

## Database Schema

The database is modeled in PostgreSQL using Prisma across six domain schema files in [`apps/api/prisma/schema`](apps/api/prisma/schema), comprising **19 tables** and **9 enums**. Primary keys and foreign keys use string CUIDs (`String @id @default(cuid())`).

### Entity-Relationship Diagram

```mermaid
erDiagram
    User {
        string id PK
        string email UK
        string username UK
        enum role "GlobalRole"
        string passwordHash
        boolean twoFactorEnabled
        string twoFactorSecret
        string_array twoFactorRecoveryCodeHashes
        int twoFactorLastUsedStep
        boolean emailVerified
        datetime createdAt
        datetime updatedAt
    }

    userProfile {
        string id PK
        string id_user FK,UK
        string name
        string lastName
        string headline
        string bio
        string imageUrl
        string country
        string_array skills
        string_array interests
        string_array tools
        enum level "HackerLevel"
        string github
        string ctftime
        datetime created
        datetime updated
    }

    OAuthAccount {
        string id PK
        string userId FK
        enum provider "OAuthProvider"
        string providerAccountId
        datetime createdAt
    }

    RefreshToken {
        string id PK
        string userId FK
        string tokenHash UK
        datetime expiresAt
        datetime revokedAt
        datetime createdAt
    }

    Friendship {
        string id PK
        string requesterId FK
        string addresseeId FK
        enum status "FriendshipStatus"
        datetime createdAt
        datetime updatedAt
    }

    Block {
        string id PK
        string blockerId FK
        string blockedId FK
        datetime createdAt
    }

    Teams {
        string id PK
        string Owner_id FK
        string name
        string slug UK
        string bio
        string tagline
        string_array category
        boolean status
        string imageUrl
        string country
        string ranking
        datetime created
        datetime updated
    }

    TeamMember {
        string id PK
        string User_id FK
        string team_id FK
        enum role "Role"
    }

    TeamInvitation {
        string id PK
        string teamId FK
        string inviterId FK
        string inviteeId FK
        enum status "RequestType"
        datetime expireDate
        datetime createdAt
        datetime updatedAt
    }

    TeamJoin {
        string id PK
        string teamId FK
        string senderId FK
        enum status "RequestType"
        datetime expireDate
        datetime createdAt
    }

    Category {
        string id PK
        string name
        string slug UK
        string description
        datetime createdAt
        datetime updatedAt
    }

    Post {
        string id PK
        string authorId FK
        string categoryId FK
        string teamId FK
        string content
        string imageUrl
        datetime createdAt
        datetime updatedAt
    }

    Like {
        string id PK
        string userId FK
        string postId FK
        datetime createdAt
    }

    Comment {
        string id PK
        string authorId FK
        string postId FK
        string content
        datetime createdAt
        datetime updatedAt
    }

    Conversation {
        string id PK
        string createdById FK
        string directUserLowId FK
        string directUserHighId FK
        enum type "ConversationType"
        string title
        datetime lastMessageAt
        datetime createdAt
        datetime updatedAt
    }

    ConversationParticipant {
        string id PK
        string conversationId FK
        string userId FK
        string lastReadMessageId FK
        enum role "ConversationParticipantRole"
        boolean isMuted
        datetime joinedAt
        datetime lastSeenAt
    }

    Message {
        string id PK
        string conversationId FK
        string senderId FK
        string replyToMessageId FK
        string content
        enum type "MessageType"
        string clientMessageId
        json metadata
        datetime createdAt
        datetime updatedAt
        datetime deletedAt
    }

    MessageReadState {
        string id PK
        string messageId FK
        string userId FK
        datetime readAt
    }

    Notification {
        string id PK
        string recipientId FK
        string actorId FK
        string likedPostId
        string text
        string href
        boolean read
        datetime createdAt
    }

    User ||--o| userProfile : "has profile"
    User ||--o{ OAuthAccount : "links"
    User ||--o{ RefreshToken : "holds"
    User ||--o{ Friendship : "requests / receives"
    User ||--o{ Block : "blocks / blocked by"
    User ||--o{ Teams : "owns"
    User ||--o{ TeamMember : "member of"
    Teams ||--o{ TeamMember : "contains"
    Teams ||--o{ TeamInvitation : "issues"
    User ||--o{ TeamInvitation : "sends / receives"
    Teams ||--o{ TeamJoin : "receives"
    User ||--o{ TeamJoin : "requests to join"
    Category ||--o{ Post : "categorizes"
    User ||--o{ Post : "authors"
    Teams |o--o{ Post : "publishes"
    User ||--o{ Like : "likes"
    Post ||--o{ Like : "liked by"
    User ||--o{ Comment : "writes"
    Post ||--o{ Comment : "has"
    User ||--o{ Conversation : "creates / participates"
    Conversation ||--o{ ConversationParticipant : "has"
    User ||--o{ ConversationParticipant : "joins"
    Conversation ||--o{ Message : "contains"
    User ||--o{ Message : "sends"
    Message |o--o{ Message : "replies to"
    Message |o--o{ ConversationParticipant : "last read"
    Message ||--o{ MessageReadState : "tracked by"
    User ||--o{ MessageReadState : "reads"
    User ||--o{ Notification : "receives / triggers"
```

### Tables, Key Fields, and Relationships

#### 1. Accounts & Authentication (`user.prisma`)

| Table | Key Fields & Data Types | Constraints & Relationships |
|---|---|---|
| **`User`** | `id` (`String` PK), `email` (`String?` unique), `username` (`String` unique), `role` (`GlobalRole`), `passwordHash` (`String?`), `emailVerified` (`Boolean`), `emailVerificationTokenHash` / `passwordResetTokenHash` (`String?` unique), `twoFactorEnabled` (`Boolean`), `twoFactorSecret` (`String?`), `twoFactorRecoveryCodeHashes` (`String[]`), `twoFactorLastUsedStep` (`Int?`), `createdAt`/`updatedAt` (`DateTime`) | Central account entity. 1:1 with `userProfile`; 1:N with `OAuthAccount`, `RefreshToken`, `Post`, `Comment`, `Like`, `Notification`, social records, teams, and chat entities. |
| **`userProfile`** | `id` (`String` PK), `id_user` (`String` FK, unique), `name`/`lastName`/`headline`/`bio`/`country` (`String?`), `imageUrl` (`String?`), `skills`/`interests`/`tools` (`String[]`), social links (`github`, `twitter`, `linkedin`, `website`, `blog`, `discord`, `hackthebox`, `tryhackme`, `ctftime` — `String?`), `level` (`HackerLevel?`), `created`/`updated` (`DateTime`) | 1:1 with `User` (`onDelete: Cascade`). Stores customizable public profile data and CTF metadata. |
| **`OAuthAccount`** | `id` (`String` PK), `userId` (`String` FK), `provider` (`OAuthProvider`), `providerAccountId` (`String`), `createdAt` (`DateTime`) | N:1 with `User` (`onDelete: Cascade`). Composite unique `[provider, providerAccountId]`. |
| **`RefreshToken`** | `id` (`String` PK), `userId` (`String` FK), `tokenHash` (`String` unique), `expiresAt` (`DateTime`), `revokedAt` (`DateTime?`), `createdAt` (`DateTime`) | N:1 with `User` (`onDelete: Cascade`). Supports rotating refresh sessions and revocation. |

#### 2. Social Graph (`social.prisma`)

| Table | Key Fields & Data Types | Constraints & Relationships |
|---|---|---|
| **`Friendship`** | `id` (`String` PK), `requesterId` (`String` FK), `addresseeId` (`String` FK), `status` (`FriendshipStatus`), `createdAt`/`updatedAt` (`DateTime`) | Links two `User` records (`onDelete: Cascade`). Unique `[requesterId, addresseeId]`. |
| **`Block`** | `id` (`String` PK), `blockerId` (`String` FK), `blockedId` (`String` FK), `createdAt` (`DateTime`) | Links two `User` records (`onDelete: Cascade`). Unique `[blockerId, blockedId]`. |

#### 3. Teams & Organizations (`team.prisma`)

| Table | Key Fields & Data Types | Constraints & Relationships |
|---|---|---|
| **`Teams`** | `id` (`String` PK), `Owner_id` (`String` FK), `name` (`String`), `slug` (`String` unique), `bio` (`String`), `tagline` (`String?`, max 160 chars), `category` (`String[]`), `requirement`/`ranking`/`country`/`website`/`github`/`discord`/`ctftimeUrl`/`imageUrl` (`String?`), `status` (`Boolean`), `created`/`updated` (`DateTime`) | Owned by a `User`. 1:N with `TeamMember`, `TeamInvitation`, `TeamJoin`, and team-scoped `Post`. Unique `[category, name]`. |
| **`TeamMember`** | `id` (`String` PK), `User_id` (`String` FK), `team_id` (`String` FK), `role` (`Role`) | Join table between `User` and `Teams` (`onDelete: Cascade`). Unique `[User_id, team_id]`. |
| **`TeamInvitation`** | `id` (`String` PK), `teamId` (`String` FK), `inviterId` (`String` FK), `inviteeId` (`String` FK), `status` (`RequestType`), `expireDate` (`DateTime`), `createdAt`/`updatedAt` (`DateTime`) | Links `Teams` and `User` (`onDelete: Cascade`). Unique `[teamId, inviteeId]`. |
| **`TeamJoin`** | `id` (`String` PK), `teamId` (`String` FK), `senderId` (`String` FK), `status` (`RequestType`), `expireDate` (`DateTime`), `createdAt` (`DateTime`) | Links `Teams` and `User` (`onDelete: Cascade`). Unique `[teamId, senderId]`. |

#### 4. Community Content (`post.prisma`)

| Table | Key Fields & Data Types | Constraints & Relationships |
|---|---|---|
| **`Category`** | `id` (`String` PK), `name` (`String`), `slug` (`String` unique), `description` (`String?`), `createdAt`/`updatedAt` (`DateTime`) | 1:N with `Post`. Seeded with default community categories. |
| **`Post`** | `id` (`String` PK), `authorId` (`String` FK), `categoryId` (`String` FK), `teamId` (`String?` FK), `content` (`String`), `imageUrl` (`String?`), `createdAt`/`updatedAt` (`DateTime`) | N:1 with `User`, `Category`, and optionally `Teams` (`onDelete: Cascade`). 1:N with `Like` and `Comment`. |
| **`Like`** | `id` (`String` PK), `userId` (`String` FK), `postId` (`String` FK), `createdAt` (`DateTime`) | Join table between `User` and `Post` (`onDelete: Cascade`). Unique `[userId, postId]`. |
| **`Comment`** | `id` (`String` PK), `authorId` (`String` FK), `postId` (`String` FK), `content` (`String`), `createdAt`/`updatedAt` (`DateTime`) | N:1 with `User` and `Post` (`onDelete: Cascade`). |

#### 5. Real-Time Chat (`chat.prisma`)

| Table | Key Fields & Data Types | Constraints & Relationships |
|---|---|---|
| **`Conversation`** | `id` (`String` PK), `createdById` (`String` FK), `directUserLowId`/`directUserHighId` (`String?` FK), `type` (`ConversationType`), `title` (`String?`), `lastMessageAt` (`DateTime?`), `createdAt`/`updatedAt` (`DateTime`) | 1:N with `ConversationParticipant` and `Message`. Unique `[directUserLowId, directUserHighId]` guarantees a single canonical conversation per user pair. |
| **`ConversationParticipant`** | `id` (`String` PK), `conversationId` (`String` FK), `userId` (`String` FK), `role` (`ConversationParticipantRole`), `lastReadMessageId` (`String?` FK), `isMuted` (`Boolean`), `joinedAt` (`DateTime`), `leftAt`/`lastSeenAt` (`DateTime?`) | Join table between `Conversation` and `User` (`onDelete: Cascade`). Unique `[conversationId, userId]`. |
| **`Message`** | `id` (`String` PK), `conversationId` (`String` FK), `senderId` (`String` FK), `replyToMessageId` (`String?` FK), `content` (`String?`), `type` (`MessageType`), `clientMessageId` (`String?`), `metadata` (`Json?`), `createdAt`/`updatedAt` (`DateTime`), `deletedAt` (`DateTime?`) | N:1 with `Conversation` and `User` (`onDelete: Cascade`), optional self-relation for replies. Unique `[conversationId, senderId, clientMessageId]` supports idempotent delivery. |
| **`MessageReadState`** | `id` (`String` PK), `messageId` (`String` FK), `userId` (`String` FK), `readAt` (`DateTime`) | Per-message read tracking between `Message` and `User` (`onDelete: Cascade`). Unique `[messageId, userId]`. |

#### 6. Notifications (`notification.prisma`)

| Table | Key Fields & Data Types | Constraints & Relationships |
|---|---|---|
| **`Notification`** | `id` (`String` PK), `recipientId` (`String` FK), `actorId` (`String` FK), `likedPostId` (`String?`), `text` (`String`), `href` (`String`), `read` (`Boolean`), `createdAt` (`DateTime`) | Links recipient and actor `User` records (`onDelete: Cascade`). Unique `[recipientId, actorId, likedPostId]` prevents duplicate notifications on repeated likes. |

#### Enumerations

- `GlobalRole`: `USER`, `MODERATOR`, `ADMIN`
- `OAuthProvider`: `GITHUB`
- `HackerLevel`: `BEGINNER`, `INTERMEDIATE`, `ADVANCED`, `EXPERT`
- `FriendshipStatus`: `PENDING`, `ACCEPTED`
- `Role` (team membership): `USER`, `ADMIN`, `OWNER`
- `RequestType`: `PENDING`, `ACCEPTED`, `REJECTED`, `CANCELED`
- `ConversationType`: `DIRECT`
- `ConversationParticipantRole`: `MEMBER`, `ADMIN`, `OWNER`
- `MessageType`: `TEXT`

---

## Features List

| Feature | Description | Team Member(s) |
|---|---|---|
| **Email & Password Authentication** | Complete account lifecycle with registration, salted password hashing, email verification, password reset flows, and rotating `httpOnly` JWT/refresh sessions. | `abenkaro` |
| **GitHub OAuth 2.0 Sign-In** | One-click remote authentication via GitHub with state validation, external account linking, automatic profile initialization, and compatibility with 2FA challenges. | `abenkaro` |
| **Two-Factor Authentication (2FA)** | TOTP-based 2FA enrollment via QR code or manual key, encrypted secret storage, single-use hashed recovery codes, and replay-protected login verification. | `abenkaro` |
| **User Profiles & Avatar Management** | Public and personal profile views showcasing bio, skill/interest/tool tags, skill level, and external CTF/social links, plus validated avatar uploads with default initials fallback and account deletion. | `zel-yama` |
| **Friends & User Blocking** | Send, accept, cancel, and decline friend requests, manage existing friendships, monitor live online/offline status, and block or unblock users across social and chat flows. | `mhoussas`, `zel-yama` |
| **Real-Time Direct Messaging** | Persistent one-on-one WebSocket chat with deduplicated conversations, real-time message delivery, unread message counters, read state tracking, and live participant presence. | `mhoussas` |
| **Community Feed, Likes & Comments** | Categorized community feed with pagination, creating/editing/deleting posts, validated image attachments, post likes, automatic URL linkification, and post comments. | `hfalati` |
| **CTF Teams (Organizations)** | Team directory, team creation and settings management, team avatars, member invitations, join request review, hierarchical team roles (`Owner`, `Admin`, `Member`), ownership transfer, and team posts. | `zel-yama`, `hfalati` |
| **Advanced Search** | Dedicated multi-entity search across posts, users, and teams with category, post source, and media filters, multiple sort orders, and paginated results. | `hfalati`, `zel-yama` |
| **Role-Based Admin & Moderation** | Role-protected staff dashboard enabling administrators to create, update, delete, and assign roles to users, while allowing moderators to inspect accounts and moderate community posts, comments, and teams. | `hfalati`, `abenkaro` |
| **Real-Time Notification System** | Persistent in-app notifications pushed instantly over WebSockets for relevant social, team, and content events, complemented by UI toast feedback for user actions. | `abenkaro`, `zel-yama` |
| **CTF Competition Hub & Legal Pages** | Competition calendar powered by the CTFtime API with filtering and server-side caching, along with accessible Privacy Policy and Terms of Service pages served over HTTPS. | `abenkaro` |

### Mandatory Requirements Checklist

| Requirement | Evidence |
|---|---|
| Web application with frontend, backend, and database | Next.js web app, NestJS API, PostgreSQL 17 |
| Git with meaningful commits from all members | Conventional Commits, four contributors, PR-based workflow |
| Containerized single-command deployment | `docker compose up --build -d` |
| Compatible with latest stable Google Chrome | Chrome functional run with a clean JavaScript console |
| No JavaScript console errors | Chrome run clean; documented Firefox warnings do not affect functionality |
| Accessible Privacy Policy and Terms of Service | `/privacy`, `/terms`, linked from the landing page, auth screens, and navigation |
| Multi-user support and concurrent actions | Persistent sessions, transactions, row locks, advisory locks, Socket.IO fan-out |
| Clear, responsive, accessible frontend | Tailwind v4, responsive layouts, skip link, semantic landmarks, ARIA labels |
| CSS framework or styling solution | Tailwind CSS v4 + shadcn/ui |
| Credentials in a git-ignored `.env` and an `.env.example` | `.env` ignored; `.env.example` documents every required variable |
| Clear database schema and relations | 19 Prisma models, migrations, foreign keys, unique constraints |
| Basic user management and secure sign-up/login | Email/password with `bcrypt`, email verification, password recovery, cookie sessions |
| Frontend and backend input validation | Zod schemas + global NestJS `ValidationPipe` |
| HTTPS for browser-to-backend connections | TLS 1.2/1.3 via NGINX, WSS for Socket.IO, `Secure` cookies in production |

---

## Modules

### Point Calculation

- **Major Modules**: 6 × 2 points = **12 points**
- **Minor Modules**: 6 × 1 point = **6 points**
- **Total Claimed**: **18 points** (minimum required: **14 points**; validating all modules yields **+4 bonus points** within the +5 bonus cap)

### Module Overview

| Category | Module | Level | Pts | Justification | Implementation Overview | Team Member(s) |
|---|---|---|---:|---|---|---|
| **Web** | Use a framework for both the frontend and backend | Major | 2 | Separating a modern React-based frontend from a structured backend API improves maintainability, type safety, and clear separation of concerns. | Built with **Next.js (App Router)** on the frontend and **NestJS** on the backend, communicating via REST APIs and WebSockets behind a unified NGINX reverse proxy. | All four |
| **Web** | Implement real-time features using WebSockets | Major | 2 | Instant messaging, live user presence, and real-time notifications require low-latency bidirectional updates rather than HTTP polling. | Authenticated **Socket.IO** gateways track active user connections across multiple tabs/sessions, gracefully handle disconnects/reconnects, and broadcast messages, presence changes, and alerts in real time. | `mhoussas`, `abenkaro`, `zel-yama` |
| **Web** | Allow users to interact with other users | Major | 2 | Social interaction is central to connecting CTF players, building networks, and coordinating around challenges. | Integrates public user profiles, a complete friends workflow (send, accept, decline, remove, block), and direct user-to-user messaging. | `mhoussas`, `zel-yama` |
| **User Management** | Standard user management and authentication | Major | 2 | Every platform member needs a secure, verified account with customizable identity, profile presence, and social connections. | Full authentication pipeline (sign-up, email verification, sign-in, password reset, session rotation), editable profiles, validated avatar uploads with default fallback, and a live friends list. | `abenkaro`, `zel-yama`, `mhoussas` |
| **User Management** | Advanced permissions system | Major | 2 | Community platforms require clear privilege boundaries for user administration and content moderation. | Implements global roles (`ADMIN`, `MODERATOR`, `USER`) enforced on both backend routes and frontend views: admins perform full user CRUD and role assignment, while moderators inspect accounts and moderate posts, comments, and teams. | `hfalati`, `abenkaro` |
| **User Management** | An organization system | Major | 2 | CTF competitions are team-based, so players need dedicated organizations to recruit members, manage roles, and publish collaboratively. | Complete CTF team management supporting creation, editing, deletion, member invitations, join requests, role management (`OWNER`, `ADMIN`, `USER`), ownership transfer, and team-scoped posts. | `zel-yama`, `hfalati` |
| **Web** | Use an ORM for the database | Minor | 1 | An ORM provides strong type safety, consistent relational modeling, and reproducible schema evolution across the team. | Powered by **Prisma ORM** over PostgreSQL with modular schema files, versioned SQL migrations, transactional queries, database seeding, and automated migration tests. | All four |
| **Web** | Complete notification system for creation, update, and deletion actions | Minor | 1 | Users need immediate visibility into both their own actions and relevant changes made by teammates or peers. | Combines transactional persistent notifications delivered live over WebSockets with immediate toast notifications across create, update, and delete actions — covering likes, comments, team posts, moderated post/comment updates and deletions, friend requests/acceptance, team invitation and join-request lifecycle events (including cancellations), team departures/edits/deletions, and admin account/role updates. | `abenkaro`, `zel-yama` |
| **Web** | Advanced search functionality with filters, sorting, and pagination | Minor | 1 | As community writeups, players, and recruiting teams grow, structured discovery becomes essential. | Dedicated search endpoints and UI supporting queries across posts, users, and teams with category, source, and image filters, multiple sort orders, and paginated navigation. | `hfalati`, `zel-yama` |
| **User Management** | Remote authentication with OAuth 2.0 | Minor | 1 | Most developers and CTF players already use GitHub, making federated sign-in faster and more convenient. | Implemented via **GitHub OAuth 2.0** with CSRF state protection, linking external accounts to internal user records while preserving standard session security and 2FA enforcement. | `abenkaro` |
| **User Management** | Complete 2FA (Two-Factor Authentication) system | Minor | 1 | Adds strong defense-in-depth against compromised passwords with safe account recovery. | TOTP authenticator setup via QR code or secret key, encrypted secret storage, single-use hashed recovery codes, replay prevention, and a dedicated login challenge flow. | `abenkaro` |
| **Accessibility & Internationalization** | Support for additional browsers | Minor | 1 | Ensures a consistent experience for players across Chromium-based and Gecko-based browsers on desktop and mobile layouts. | Tested and verified end-to-end across **Microsoft Edge** and **Mozilla Firefox** in addition to mandatory **Google Chrome**, covering auth, chat, social features, teams, search, moderation, and 2FA. | All four |

No custom "Modules of choice" are claimed; every module maps directly to the subject list.

### Browser Compatibility & Known Limitations

- **Supported Browsers**: Verified across **Google Chrome** (mandatory baseline), **Microsoft Edge**, and **Mozilla Firefox**, covering core flows including account registration/verification, 2FA, real-time messaging, friendships, profiles, teams, moderation, search, and responsive mobile navigation.
- **Self-Signed Local Certificate**: Local Docker deployments generate a self-signed TLS certificate for `https://localhost:8443`, which requires accepting a browser security warning on first visit.
- **Rate Limiting on Auth Routes**: Authentication endpoints apply rate limiting to prevent abuse; rapid consecutive login attempts from the same client may temporarily trigger a cooldown response.
- **Reserved Team Slugs**: Certain short team slugs that overlap with application sub-routes (such as `create` or `all`) should be avoided when naming teams.
- **Browser-Specific Minor Notes**: Firefox logged a scroll-position warning during team creation and a script-loading warning during mobile search navigation; both flows completed normally and UI/UX remained consistent.

---

## Individual Contributions

### `abenkaro` — Technical Lead / Architect & Developer

- **Features & Modules**: Monorepo architecture, Docker Compose & NGINX HTTPS deployment, CI pipelines, email/password authentication, email verification & password recovery, GitHub OAuth 2.0, TOTP 2FA system, real-time notification infrastructure, CTFtime events hub, and legal pages.
- **Challenges & Solutions**:
  - *Session & Cookie Consistency Behind a Reverse Proxy*: Coordinating `httpOnly` access/refresh cookies and WebSocket upgrades across Next.js and NestJS initially caused path and origin mismatches; routing all public traffic through a single NGINX HTTPS origin with properly scoped cookie paths resolved cross-origin friction.
  - *Security & Concurrency in Auth Flows*: Preventing replay or concurrent reuse of single-use TOTP and recovery codes required transactional locking in PostgreSQL, and hashing long JWT refresh tokens required switching to a non-truncating cryptographic hash instead of a password-length-limited hash.

### `mhoussas` — Project Manager (PM) & Developer

- **Features & Modules**: Project planning and team coordination, real-time WebSocket chat architecture, persistent conversation history, unread message counters and read tracking, live online presence system, and friendships & user-blocking workflows.
- **Challenges & Solutions**:
  - *Preventing Duplicate Direct Conversations*: Concurrent message initiation between two users could risk creating duplicate 1-on-1 rooms; enforcing canonical user-pair ordering with database uniqueness constraints and transactional locks guaranteed a single thread per pair.
  - *Accurate Multi-Tab Online Presence*: Users connecting or refreshing across multiple browser tabs caused race conditions in online/offline status transitions; tracking active socket counts per user and re-validating connection state before emitting status updates stabilized presence reporting.

### `hfalati` — Product Owner (PO) & Developer

- **Features & Modules**: Product backlog and feature validation, categorized community feed, post creation/editing/deletion, post image upload handling, likes and comments, advanced multi-entity search (filtering, sorting, pagination), and the role-based admin and moderation console.
- **Challenges & Solutions**:
  - *Safe Media Uploads & Cleanup*: Accepting user-uploaded post images required validating file signatures server-side rather than trusting extensions alone, scoping storage cleanly per user, and ensuring old or orphaned media files are removed when posts are updated or deleted.
  - *Consistent Role-Based Authorization*: Ensuring admin and moderator privileges remain accurate even if a user's role changes mid-session required verifying current roles directly against the database on protected administrative operations.

### `zel-yama` — Developer

- **Features & Modules**: User profiles (personal, public, and settings views), user and team avatar upload pipelines, CTF team directory, team creation and settings, member invitations, join request workflows, team role assignment, ownership transfer, and team posts UI.
- **Challenges & Solutions**:
  - *Managing Complex Team Workflows & Permissions*: Coordinating overlapping states between team roles (`Owner`, `Admin`, `Member`), invitations, join requests, and ownership transfers risked inconsistent UI controls; centralizing role resolution in `getTeamRole()` and consolidating create/edit flows into a shared Zod-validated `<TeamForm>` kept team management predictable and maintainable.

---

## Testing & CI

The repository includes infrastructure, API unit, database migration, and web unit tests. Run the full suite with:

```bash
pnpm install --frozen-lockfile
pnpm test
```

| Suite | Command | Coverage |
|---|---|---|
| Infrastructure | `node --test tests/infra.test.mjs` | Compose services and healthchecks, loopback-only PostgreSQL, HTTPS-only proxy routing, `.env.example`/`.gitignore`, Dockerfiles |
| API unit tests | `pnpm --filter api test` | Auth controller/service, JWT strategy, 2FA, mail fallback, notifications, WebSocket gateway, team invitations, seed options |
| Database migrations | `pnpm --filter api run test:db` | PGlite execution of migration history: like-notification deduplication, 2FA columns, role preservation |
| Web unit tests | `pnpm --filter web test` | Admin user form schema, mutation notifications, post/comment schemas, search filters, 2FA code formats |

Local verification: **67 tests pass** (4 infrastructure, 39 API, 3 migration, 21 web) on Node.js 24.22.3; API/web type-checks pass; web lint reports **0 errors** (warnings only); `pnpm build` succeeds. Node.js **24.9+** is required because the API Jest suites load ESM NestJS packages.

CI (`.github/workflows/ci.yml`) runs on pull requests and pushes to `main`/`dev`: web lint, API/web type-checking, the full test suite, the production build, and Docker Compose/NGINX validation. Husky and Commitlint enforce commit message conventions locally.

---

## Resources

### Official Documentation

- **Frontend & UI**:
  - [Next.js Documentation (App Router)](https://nextjs.org/docs)
  - [React Documentation](https://react.dev/)
  - [TypeScript Handbook](https://www.typescriptlang.org/docs/)
  - [Tailwind CSS Documentation](https://tailwindcss.com/docs)
  - [shadcn/ui Documentation](https://ui.shadcn.com/docs)
  - [React Hook Form Documentation](https://react-hook-form.com/)
  - [Zod Documentation](https://zod.dev/)
- **Backend, Real-Time & Database**:
  - [NestJS Documentation](https://docs.nestjs.com/)
  - [Prisma ORM Documentation](https://www.prisma.io/docs)
  - [PostgreSQL Documentation](https://www.postgresql.org/docs/)
  - [Socket.IO Documentation](https://socket.io/docs/v4/)
  - [Passport.js Documentation](https://www.passportjs.org/docs/)
- **Infrastructure & Tools**:
  - [Docker Compose Documentation](https://docs.docker.com/compose/)
  - [NGINX Reverse Proxy & WebSocket Proxying](https://nginx.org/en/docs/http/websocket.html)
  - [Mailpit Documentation](https://mailpit.axllent.org/docs/)
  - [MDN Web Docs](https://developer.mozilla.org/)

### Security Standards & External APIs

- [OWASP Cheat Sheet Series](https://cheatsheetseries.owasp.org/) (Authentication, Session Management, and File Upload security)
- [RFC 6238 — TOTP: Time-Based One-Time Password Algorithm](https://datatracker.ietf.org/doc/html/rfc6238)
- [RFC 6749 — The OAuth 2.0 Authorization Framework](https://datatracker.ietf.org/doc/html/rfc6749)
- [GitHub OAuth Apps Documentation](https://docs.github.com/en/apps/oauth-apps)
- [CTFtime API Documentation](https://ctftime.org/api/)

### Tutorials & Video Resources (YouTube)

- [Traversy Media (YouTube)](https://www.youtube.com/@TraversyMedia) — Full-stack web architecture, Next.js, and Docker guides
- [Web Dev Simplified (YouTube)](https://www.youtube.com/@WebDevSimplified) — Authentication patterns, JWT sessions, React hooks, and Tailwind CSS concepts
- [ByteGrad (YouTube)](https://www.youtube.com/@ByteGrad) — Next.js App Router, shadcn/ui, Zod validation, and TypeScript best practices
- [Dave Gray (YouTube)](https://www.youtube.com/@DaveGrayTeachesCode) — NestJS, Next.js, and full-stack TypeScript tutorials
- [Net Ninja (YouTube)](https://www.youtube.com/@NetNinja) — Prisma ORM, React, and modern web development series

### AI Usage

AI coding assistants were used throughout the project as supportive productivity and learning tools alongside official documentation and peer reviews:

- **Architecture & Technical Research**: Exploring design trade-offs and configuration details across Next.js App Router, NestJS modules/guards, Prisma schema design, Socket.IO gateways, Docker Compose, and the NGINX reverse proxy.
- **Development & UI Scaffolding**: Assisting with auth and admin forms, the shared team form, Zod validation schemas, reusable shadcn/ui and Base UI components, and refactoring across frontend and backend modules.
- **Debugging & Security Review**: Diagnosing NGINX refresh-cookie path scoping (`proxy_cookie_path /auth /api/auth`), 2FA transaction locking and replay prevention, refresh-token hashing, file-upload magic-byte validation, WebSocket presence races, and Jest/TypeScript ESM configuration.
- **Testing & Documentation**: Drafting unit, database migration, and infrastructure tests, plus reviewing README structure, module justifications, and documentation wording.
All AI-assisted suggestions and generated code were critically reviewed, adapted to fit the codebase, and manually verified by team members before being integrated.
