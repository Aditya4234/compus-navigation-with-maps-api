# Database Migrations — CampusNav AI

> How to manage database schema changes with Alembic.

---

## Overview

CampusNav uses **Alembic** for database schema migrations. The migration system is the single source of truth for the database schema.

**Key principle**: Never modify the database schema manually. Always create a migration.

---

## Quick Reference

```bash
# From the backend/ directory:
cd backend

# Check current migration state
alembic current

# View migration history
alembic history

# Apply all pending migrations
alembic upgrade head

# Rollback one migration
alembic downgrade -1

# Rollback to a specific version
alembic downgrade <revision_id>

# Generate a new migration (auto-detect changes)
alembic revision --autogenerate -m "description of changes"

# Generate an empty migration (manual)
alembic revision -m "description of changes"

# View the SQL that would be generated (offline mode)
alembic upgrade head --sql
```

---

## How to Create a Migration

### Automatic (Recommended for most changes)

1. Make changes to SQLAlchemy models in `app/models/`
2. Run autogenerate:
   ```bash
   alembic revision --autogenerate -m "add new column to locations"
   ```
3. **Review the generated file** in `alembic/versions/`
4. Verify tables, columns, indexes, and constraints are correct
5. Apply:
   ```bash
   alembic upgrade head
   ```

### Manual (For data migrations or complex changes)

1. Generate an empty migration:
   ```bash
   alembic revision -m "migrate existing data"
   ```
2. Edit the generated file in `alembic/versions/`
3. Write both `upgrade()` and `downgrade()` functions
4. Apply:
   ```bash
   alembic upgrade head
   ```

---

## How to Review a Migration

**Always review generated migrations before applying.** Check for:

1. **Tables**: All expected tables are created/dropped
2. **Columns**: All columns have correct types, nullability, defaults
3. **Primary keys**: Every table has a primary key
4. **Foreign keys**: Relationships are correct
5. **Indexes**: Required indexes exist (especially for search/filter columns)
6. **Unique constraints**: Code/email/slug uniqueness is enforced
7. **Enum types**: Database enum types match Python enum values
8. **Downgrade**: The `downgrade()` function correctly reverses `upgrade()`

---

## How to Apply Migrations

```bash
# Apply all pending migrations to reach the latest
alembic upgrade head

# Apply one migration at a time
alembic upgrade +1

# Apply to a specific version
alembic upgrade <revision_id>
```

---

## How to Rollback

```bash
# Rollback one migration
alembic downgrade -1

# Rollback to a specific version
alembic downgrade <revision_id>

# Rollback everything (DANGEROUS)
alembic downgrade base
```

**Never rollback in production without understanding the data loss implications.**

---

## Fresh Test Database

The test infrastructure creates a fresh SQLite database for each test session:

1. `tests/conftest.py` creates a temporary SQLite database
2. `Base.metadata.create_all()` creates all tables from the model definitions
3. The schema includes all current columns (including `marker_color`)
4. Each test gets a clean session

To manually create a fresh test database:

```bash
# Remove old test database
rm -f backend/test.db

# Run tests (creates fresh database automatically)
cd backend && python3 -m pytest tests/ -v
```

---

## Migration Workflow for Developers

### Making Schema Changes

1. **Modify models** in `app/models/`
2. **Run autogenerate**:
   ```bash
   alembic revision --autogenerate -m "description"
   ```
3. **Review** the generated migration in `alembic/versions/`
4. **Test** against a fresh database:
   ```bash
   rm -f campusnav.db
   alembic upgrade head
   python3 -m app.db.seed
   ```
5. **Run tests** to verify nothing broke:
   ```bash
   python3 -m pytest tests/ -v
   ```
6. **Commit** both the model changes and the migration file

### What Must NEVER Be Committed

- `.env` files containing real credentials
- Database files (`*.db`, `*.sqlite`)
- `alembic.ini` with hardcoded production URLs
- Migration files that haven't been reviewed

---

## SQLite vs PostgreSQL Considerations

| Feature | SQLite | PostgreSQL |
|---|---|---|
| Enum types | Stored as VARCHAR | Native ENUM type |
| JSON | Supported | Supported |
| DateTime with timezone | Stored as string | Native TIMESTAMPTZ |
| Boolean | 0/1 integer | Native BOOLEAN |
| SERIAL | INTEGER PRIMARY KEY AUTOINCREMENT | SERIAL type |
| Foreign keys | Enforced via PRAGMA | Enforced natively |
| Schema changes | ALTER TABLE limited | Full ALTER TABLE support |

**Development**: SQLite (file: `campusnav.db`)
**Docker/Production**: PostgreSQL (via `docker-compose.yml`)

The migration system works with both. The `env.py` file reads `DATABASE_URL` from the environment and handles driver differences automatically.

---

## Current Migration State

```bash
# Check current state
alembic current
# Output: 59fe7d2fdb5d (head)

# View history
alembic history
# Output: base -> 59fe7d2fdb5d (head), initial schema - all tables
```

---

## Troubleshooting

### "Target database is not up to date"

The database has no `alembic_version` table. Stamp it:

```bash
alembic stamp head
```

### "Can't locate revision identified by '<revision_id>'"

A migration file was deleted or the history was rewritten. Check `alembic/versions/` for the missing file.

### "Table already exists"

The database was created manually (e.g., `create_all()`) without Alembic. Stamp it:

```bash
alembic stamp head
```

### Migration fails on SQLite

SQLite has limited ALTER TABLE support. Alembic handles most cases, but complex migrations may need workarounds. Check the Alembic documentation for SQLite-specific guidance.
