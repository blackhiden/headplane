# Database and Configuration Schema

This document defines the persistent data schemas used by Headplane: the SQLite database tables managed by Drizzle ORM and the configuration schema defined in `config.yaml`.

## SQLite Database Schema (`app/server/db/schema.ts`)

Headplane stores persistent application data in SQLite (`hp_persist.db` in `server.data_path`).

### 1. `auth_sessions` Table

Stores active authentication sessions across authentication methods (OIDC, API key, and local username/password).

| Column            | Type      | Nullable | Description                                          |
| ----------------- | --------- | -------- | ---------------------------------------------------- |
| `id`              | `TEXT`    | No       | Primary key, unique session identifier (`sid`)       |
| `kind`            | `TEXT`    | No       | Session type: `'oidc'`, `'api_key'`, or `'password'` |
| `user_id`         | `TEXT`    | Yes      | Foreign key reference to `users.id` (OIDC sessions)  |
| `api_key_hash`    | `TEXT`    | Yes      | SHA-256 hash of API key for verification             |
| `api_key_display` | `TEXT`    | Yes      | Masked display string for the API key                |
| `oidc_id_token`   | `TEXT`    | Yes      | Cached OIDC ID token                                 |
| `expires_at`      | `INTEGER` | No       | Expiration timestamp in milliseconds                 |
| `created_at`      | `INTEGER` | Yes      | Creation timestamp in milliseconds                   |

**Notes on password authentication:**

- When a local admin signs in with username/password, a session with `kind = 'password'` is recorded.
- Password sessions are invalidated en masse by `invalidatePasswordSessions()` whenever the username or password hash is updated.

---

### 2. `users` Table

Stores user accounts provisioned through OIDC or administrative mapping.

| Column              | Type      | Nullable | Description                                                          |
| ------------------- | --------- | -------- | -------------------------------------------------------------------- |
| `id`                | `TEXT`    | No       | Primary key, unique user identifier                                  |
| `sub`               | `TEXT`    | No       | Unique OIDC subject identifier                                       |
| `name`              | `TEXT`    | Yes      | User display name                                                    |
| `email`             | `TEXT`    | Yes      | User email address                                                   |
| `picture`           | `TEXT`    | Yes      | User profile picture URL                                             |
| `role`              | `TEXT`    | No       | Role assignment (`'admin'`, `'member'`, etc., default: `'member'`)   |
| `headscale_user_id` | `TEXT`    | Yes      | Corresponding Headscale user mapping                                 |
| `created_at`        | `INTEGER` | Yes      | Creation timestamp                                                   |
| `updated_at`        | `INTEGER` | Yes      | Last update timestamp                                                |
| `last_login_at`     | `INTEGER` | Yes      | Timestamp of most recent login                                       |
| `caps`              | `INTEGER` | No       | Deprecated capability bitmask (kept for 1.0 migration compatibility) |

---

### 3. `audit_log` Table

Stores audit trail events for administrative and security actions.

| Column          | Type          | Nullable | Description                                                     |
| --------------- | ------------- | -------- | --------------------------------------------------------------- |
| `id`            | `TEXT`        | No       | Primary key (ULID or UUID)                                      |
| `actor_id`      | `TEXT`        | Yes      | ID of the actor initiating the action (`null` for password/CLI) |
| `actor_name`    | `TEXT`        | No       | Name or username of the actor (e.g., local admin username)      |
| `action`        | `TEXT`        | No       | Action performed (e.g., `user.login`, `config.update`)          |
| `resource_type` | `TEXT`        | No       | Type of resource affected (e.g., `node`, `config`, `session`)   |
| `resource_id`   | `TEXT`        | Yes      | Identifier of the affected resource                             |
| `details`       | `TEXT` (JSON) | Yes      | Structured metadata payload describing the event                |
| `created_at`    | `INTEGER`     | No       | Event timestamp                                                 |

---

### 4. `host_info` Table

Stores cached host metadata gathered by the Headplane Agent.

| Column       | Type          | Nullable | Description                                                  |
| ------------ | ------------- | -------- | ------------------------------------------------------------ |
| `host_id`    | `TEXT`        | No       | Primary key, node/host identifier                            |
| `payload`    | `TEXT` (JSON) | Yes      | JSON representation of `HostInfo` (versions, OS, interfaces) |
| `updated_at` | `INTEGER`     | Yes      | Last sync timestamp                                          |

---

### 5. `instances` Table

Stores multi-instance configuration for multi-headscale setups.

| Column                         | Type             | Nullable | Description                          |
| ------------------------------ | ---------------- | -------- | ------------------------------------ |
| `id`                           | `TEXT`           | No       | Primary key                          |
| `name`                         | `TEXT`           | No       | Human-readable instance name         |
| `api_url`                      | `TEXT`           | No       | Headscale API URL                    |
| `api_key_encrypted`            | `TEXT`           | Yes      | Encrypted Headscale API key          |
| `oidc_client_id`               | `TEXT`           | Yes      | OIDC client identifier               |
| `oidc_client_secret_encrypted` | `TEXT`           | Yes      | Encrypted OIDC client secret         |
| `is_default`                   | `INTEGER` (bool) | No       | Whether this is the default instance |
| `created_at`                   | `INTEGER`        | No       | Creation timestamp                   |
| `updated_at`                   | `INTEGER`        | No       | Last update timestamp                |

---

### 6. `resource_annotations` Table

Stores Headplane-only custom groups, notes, and user profile overrides for machines and Headscale users. Rows live independently of Headscale and are removed when the machine or user is deleted through Headplane.

| Column          | Type          | Nullable | Description                                                 |
| --------------- | ------------- | -------- | ----------------------------------------------------------- |
| `resource_type` | `TEXT`        | No       | Resource kind: `'machine'` or `'headscale_user'`            |
| `resource_id`   | `TEXT`        | No       | Headscale node ID or Headscale user ID                      |
| `groups`        | `TEXT` (JSON) | No       | JSON array of custom group names                            |
| `note`          | `TEXT`        | Yes      | Free-form note, or `NULL` when empty                        |
| `display_name`  | `TEXT`        | Yes      | Headplane-local display name override for a user, or `NULL` |
| `email`         | `TEXT`        | Yes      | Headplane-local email override for a user, or `NULL`        |
| `created_at`    | `INTEGER`     | No       | Creation timestamp                                          |
| `updated_at`    | `INTEGER`     | No       | Last update timestamp                                       |

The primary key is the pair (`resource_type`, `resource_id`). The table has no foreign keys because its subjects live in Headscale; deleting a machine or user through Headplane also deletes its annotation.

---

### 7. `rejected_routes` Table

Stores route advertisements an administrator rejected from the pending-route popup, so the same route is not offered again. Approving the route removes its row.

| Column       | Type      | Nullable | Description                             |
| ------------ | --------- | -------- | --------------------------------------- |
| `node_id`    | `TEXT`    | No       | Headscale node ID advertising the route |
| `route`      | `TEXT`    | No       | CIDR prefix or exit route (`0.0.0.0/0`) |
| `created_at` | `INTEGER` | No       | When the route was rejected             |

The primary key is the pair (`node_id`, `route`).

---

### 8. `headplane_settings` Table

Stores the single local administrator's profile settings edited from the Profile Settings page. Values saved here take precedence over `config.yaml`; a value that has never been saved falls back to the config file.

| Column     | Type      | Nullable | Description                                     |
| ---------- | --------- | -------- | ----------------------------------------------- |
| `id`       | `INTEGER` | No       | Primary key, always `1` (single-row constraint) |
| `username` | `TEXT`    | Yes      | Administrator username, or `NULL` to use config |
| `name`     | `TEXT`    | Yes      | Display name, or `NULL` to use config           |
| `avatar`   | `TEXT`    | Yes      | Avatar URL, or `NULL` to use config             |
| `theme`    | `TEXT`    | No       | Theme preference (`'light'` or `'dark'`)        |

---

### 9. `policy_history` Table

Stores every ACL policy version saved from Headplane so it can be compared and
restored. The newest 200 entries are kept.

| Column       | Type      | Nullable | Description                         |
| ------------ | --------- | -------- | ----------------------------------- |
| `id`         | `TEXT`    | No       | Primary key (ULID)                  |
| `policy`     | `TEXT`    | No       | The saved HuJSON policy text        |
| `note`       | `TEXT`    | Yes      | Optional note, or `NULL` when empty |
| `created_at` | `INTEGER` | No       | When the version was saved          |

---

### 10. `notification_state` Table

Tracks pending items and node reminder states that have already been sent, so
notifications are not repeated after a restart.

| Column        | Type      | Nullable | Description                                           |
| ------------- | --------- | -------- | ----------------------------------------------------- |
| `key`         | `TEXT`    | No       | Primary key; hashed pending ID or node reminder state |
| `notified_at` | `INTEGER` | No       | When the notification was sent                        |

---

## Configuration Schema (`app/server/config/config-schema.ts`)

Headplane configuration is defined in YAML (`config.yaml`) and validated using ArkType.

### Core Sections

- **`server`**: HTTP listener configuration, port, host, base path, data path (`hp_persist.db`), cookie secrets, security flags.
- **`headscale`**: Headscale API connection settings, URL, API key (`headscale.api_key` or `headscale.api_key_path`), config path, TLS certificate path.
- **`user`**: Optional local single-administrator profile (username/password authentication).
  - `username` (`string`): Administrator username.
  - `password` (`string`): Bcrypt cost-12 password verification hash (or `password_path` for secret files).
  - `name` (`string?`): Optional display name.
  - `avatar` (`string?`): Optional HTTPS URL or local path for avatar image.
- **`oidc`**: OpenID Connect single sign-on settings (disabled when `user` is configured).
- **`integration`**: Optional third-party integrations (e.g., Proxmox, Kubernetes).
- **`notifications`**: Optional outbound notifications.
  - `enabled` (`boolean`, default `false`): Send notifications.
  - `provider` (`'generic' | 'ntfy' | 'discord'`, default `'generic'`): Payload format.
  - `url` (`string?`): Webhook or ntfy topic URL. Required for notifications to send.
  - `events` (`string[]?`): Subset of `pending_registration`, `pending_route`, `expiring_node`, `outdated_node`; all when omitted.
  - `reminders` (`boolean`, default `false`): Run the scheduled expiry/update check.
  - `expiry_days` (`integer`, default `7`): Days before expiry to remind.
  - `reminder_interval_hours` (`integer`, default `6`): Reminder check interval.
- **`status_page`**: Optional read-only public status page.
  - `enabled` (`boolean`, default `false`): Serve `/status/<token>`.
  - `token` (`string?`): Unlisted path token; a missing or wrong token returns 404.
