#!/usr/bin/env node
/**
 * Migration configuration — the owner of the nested `databases.migrations` shape.
 *
 * `databases` is a freeform section in `project-config-schema.cjs`, so this module owns the
 * migration sub-shape rather than the top-level schema. Semantics:
 *   - ABSENT `databases.migrations` disables migration discovery: nothing is proposed and no error
 *     is raised (a non-database project pays nothing).
 *   - PRESENT but malformed fails closed: the offending field is named, the value is never echoed
 *     (a command or baseline path can carry a credential) and callers must not use the declaration.
 *   - `enabled: false` is an explicit maintainer switch: detection proposes no migration class even
 *     when migration directories or database dependencies exist.
 *
 * Shape (all fields optional except as noted):
 *   databases.migrations = {
 *     enabled?: boolean,
 *     engine?: string,                     // free-form, engine-neutral (postgres, mysql, sqlserver, …)
 *     paths?: string[],                    // project-relative migration directories
 *     baseline?: { path: string, format?: "json" },   // brownfield frozen-baseline record
 *     commands?: { <name>: string | string[] },       // apply/status/rollback/verify commands
 *     envelope?: { <clock>: positive number }         // deploy wait, statement, start and lock clocks
 *   }
 *
 * The four envelope clocks are `deployWaitSeconds`, `statementTimeoutMs`, `startLimit` and
 * `lockTimeoutMs`; any additional numeric key is accepted as an engine-specific clock (a warning
 * names the canonical four). A missing clock is a warning, not an error: `db-migrate init` fills
 * the envelope before the first migration, and a partial declaration must not block setup.
 *
 * Dependency-free by design (the config validator family) and safe to require from a hook, a
 * scanner or a skill.
 */
'use strict';

const KEY = 'databases.migrations';
const BASELINE_FORMATS = Object.freeze(['json']);
const ENVELOPE_CLOCKS = Object.freeze(['deployWaitSeconds', 'statementTimeoutMs', 'startLimit', 'lockTimeoutMs']);
const KNOWN_FIELDS = Object.freeze(['enabled', 'engine', 'paths', 'baseline', 'commands', 'envelope']);

/**
 * Migration-directory suffixes (project-relative, forward slashes). Detection matches a directory
 * whose relative path equals a suffix or ends with `/<suffix>`; the `migration-gate` class in
 * `file-conventions.cjs` matches the same names, and a test keeps the two lists in step.
 */
const MIGRATION_DIRECTORIES = Object.freeze(['migrations', 'migration', 'db/migrate', 'alembic/versions', 'drizzle', 'flyway', 'liquibase']);

/**
 * Database/ORM/migration packages, one owner for setup detection. `js` is matched against
 * package.json dependency keys; `python`, `other` and `manifestOnly` (plus their prefixes) against
 * package tokens in requirements/pyproject/go.mod/pom.xml/build.gradle/*.csproj manifests
 * (separator-folded). Deliberately narrow: a name that also reads as an ordinary word (motor,
 * databases, postgresql) is left out, because a false positive proposes a migration class in a
 * project with no database.
 */
const DB_PACKAGES = Object.freeze({
    js: Object.freeze([
        'pg',
        'pg-promise',
        'postgres',
        'mysql2',
        'mysql',
        'sqlite3',
        'better-sqlite3',
        'mssql',
        'tedious',
        'prisma',
        '@prisma/client',
        'drizzle-orm',
        'drizzle-kit',
        'sequelize',
        'sequelize-cli',
        'typeorm',
        'knex',
        'kysely',
        '@mikro-orm/core',
        '@mikro-orm/migrations',
        '@mikro-orm/cli',
        'mongoose',
        'mongodb'
    ]),
    jsScopes: Object.freeze(['@prisma/', '@neondatabase/', '@planetscale/', '@supabase/']),
    python: Object.freeze([
        'sqlalchemy',
        'alembic',
        'psycopg2',
        'psycopg2-binary',
        'psycopg',
        'asyncpg',
        'pymysql',
        'mysqlclient',
        'mariadb',
        'pymongo',
        'peewee',
        'tortoise-orm',
        'django',
        'flask-sqlalchemy',
        'sqlmodel',
        'yoyo-migrations'
    ]),
    pythonPrefixes: Object.freeze(['sqlalchemy-', 'flask-sqlalchemy']),
    // Go module paths carry a major-version suffix (`/v5`), so the module root is a prefix.
    otherPrefixes: Object.freeze([
        'github.com/jackc/pgx/',
        'github.com/golang-migrate/',
        'gorm.io/',
        'entgo.io/',
        'github.com/pressly/goose',
        'github.com/uptrace/bun',
        'github.com/jmoiron/sqlx'
    ]),
    other: Object.freeze([
        'org.flywaydb',
        'org.liquibase',
        'liquibase-core',
        'flyway-core',
        'hibernate-core',
        'spring-boot-starter-data-jpa',
        'org.postgresql',
        'mysql-connector-java',
        'mysql-connector-j',
        'mssql-jdbc',
        'org.mariadb.jdbc',
        'microsoft.entityframeworkcore',
        'microsoft.entityframeworkcore.sqlserver',
        'microsoft.entityframeworkcore.sqlite',
        'npgsql.entityframeworkcore.postgresql',
        'pomelo.entityframeworkcore.mysql',
        'microsoft.data.sqlclient',
        'system.data.sqlclient',
        'github.com/jackc/pgx',
        'github.com/lib/pq',
        'gorm.io/gorm',
        'entgo.io/ent',
        'github.com/pressly/goose',
        'github.com/golang-migrate/migrate',
        'github.com/uptrace/bun',
        'github.com/jmoiron/sqlx'
    ]),
    manifestOnly: Object.freeze([])
});

function isPlainObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function nonBlankString(value) {
    return typeof value === 'string' && value.trim().length > 0;
}

function typeLabel(value) {
    if (value === null) return 'null';
    return Array.isArray(value) ? 'array' : typeof value;
}

/**
 * A project-relative path: no absolute spelling (POSIX, Windows drive, UNC), no `..` segment and no
 * glob metacharacter (`*`, `?`). Rejecting a glob keeps a declared path a path: the scanner widens the
 * built-in class with `<path>/**`, so `**` or `db/*` would otherwise match everything.
 */
function isProjectRelative(value) {
    if (!nonBlankString(value)) return false;
    const normalized = value.replace(/\\/g, '/').trim();
    if (/^[A-Za-z]:/.test(normalized) || normalized.startsWith('/') || normalized.startsWith('//') || normalized.startsWith('~')) return false;
    if (normalized === '.' || /[*?]/.test(normalized)) return false;
    return !normalized.split('/').includes('..');
}

/** `databases.migrations` as declared, or undefined when the key is absent (or `databases` is not an object). */
function migrationsValue(config) {
    if (!isPlainObject(config) || !isPlainObject(config.databases)) return undefined;
    return Object.prototype.hasOwnProperty.call(config.databases, 'migrations') ? config.databases.migrations : undefined;
}

/**
 * Validate a `databases.migrations` declaration. Never echoes a declared value: `commands` and a
 * baseline path can carry a credential, so errors name the field and the expected type only.
 * @returns {{ errors: string[], warnings: string[] }}
 */
function validateMigrationsConfig(config) {
    const errors = [];
    const warnings = [];
    const value = migrationsValue(config);
    if (value === undefined) return { errors, warnings };
    if (!isPlainObject(value)) {
        errors.push(`${KEY}: expected object, got ${typeLabel(value)}`);
        return { errors, warnings };
    }
    const field = name => `${KEY}.${name}`;
    for (const name of Object.keys(value)) {
        if (!KNOWN_FIELDS.includes(name)) warnings.push(`${field(name)}: unknown property (not in the migration shape)`);
    }
    if (value.enabled !== undefined && typeof value.enabled !== 'boolean') {
        errors.push(`${field('enabled')}: expected boolean, got ${typeLabel(value.enabled)}`);
    }
    const disabled = value.enabled === false;
    if (value.engine !== undefined && !nonBlankString(value.engine)) {
        errors.push(`${field('engine')}: expected a non-empty string`);
    }
    if (value.paths !== undefined) {
        if (!Array.isArray(value.paths)) {
            errors.push(`${field('paths')}: expected array, got ${typeLabel(value.paths)}`);
        } else {
            if (value.paths.length === 0) warnings.push(`${field('paths')}: no paths declared; migration-directory detection applies`);
            value.paths.forEach((entry, index) => {
                if (!isProjectRelative(entry)) errors.push(`${field(`paths[${index}]`)}: expected a project-relative path (no absolute path, ".." or glob)`);
            });
        }
    }
    if (value.baseline !== undefined) {
        if (!isPlainObject(value.baseline)) {
            errors.push(`${field('baseline')}: expected object, got ${typeLabel(value.baseline)}`);
        } else {
            const baseline = value.baseline;
            if (!isProjectRelative(baseline.path)) errors.push(`${field('baseline.path')}: expected a project-relative path (no absolute path, ".." or glob)`);
            if (baseline.format !== undefined && !BASELINE_FORMATS.includes(baseline.format)) {
                errors.push(`${field('baseline.format')}: only "json" is supported`);
            }
            for (const name of Object.keys(baseline)) {
                if (!['path', 'format'].includes(name)) warnings.push(`${field(`baseline.${name}`)}: unknown property (not in the baseline shape)`);
            }
        }
    }
    if (value.commands !== undefined) {
        if (!isPlainObject(value.commands)) {
            errors.push(`${field('commands')}: expected object, got ${typeLabel(value.commands)}`);
        } else {
            const names = Object.keys(value.commands);
            if (names.length === 0) warnings.push(`${field('commands')}: no commands declared`);
            for (const name of names) {
                const command = value.commands[name];
                const valid = nonBlankString(command) || (Array.isArray(command) && command.length > 0 && command.every(nonBlankString));
                if (!valid) errors.push(`${field(`commands.${name}`)}: expected a non-empty string or an array of non-empty strings`);
            }
        }
    }
    if (value.envelope !== undefined) {
        if (!isPlainObject(value.envelope)) {
            errors.push(`${field('envelope')}: expected object, got ${typeLabel(value.envelope)}`);
        } else {
            const clocks = Object.keys(value.envelope);
            if (clocks.length === 0) warnings.push(`${field('envelope')}: no clocks declared; the deploy budget is unknown`);
            for (const clock of clocks) {
                const amount = value.envelope[clock];
                if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
                    errors.push(`${field(`envelope.${clock}`)}: expected a positive number`);
                } else if (!ENVELOPE_CLOCKS.includes(clock)) {
                    warnings.push(`${field(`envelope.${clock}`)}: unknown clock (accepted as a number; canonical clocks are ${ENVELOPE_CLOCKS.join(', ')})`);
                }
            }
            const missing = ENVELOPE_CLOCKS.filter(clock => !Object.prototype.hasOwnProperty.call(value.envelope, clock));
            if (clocks.length > 0 && missing.length > 0) {
                warnings.push(`${field('envelope')}: missing clock(s) ${missing.join(', ')}; the effective budget stays unknown until recorded`);
            }
        }
    }
    if (!disabled && errors.length === 0) {
        if (value.engine === undefined) warnings.push(`${field('engine')}: not declared; db-migrate init records the engine`);
        if (value.paths === undefined) warnings.push(`${field('paths')}: not declared; migration-directory detection applies`);
        if (value.envelope === undefined) warnings.push(`${field('envelope')}: not declared; db-migrate init records the deploy budget`);
    }
    return { errors, warnings };
}

/**
 * Read and validate the declaration in one call. `value` is the raw declaration only when it is
 * usable (present, an object and error-free); `enabled` is false when absent, malformed, switched
 * off with `enabled: false`, or an empty object that declares nothing.
 * @returns {{ key: string, present: boolean, enabled: boolean, value: object|null, errors: string[], warnings: string[] }}
 */
function readMigrationsConfig(config) {
    const raw = migrationsValue(config);
    const present = raw !== undefined;
    const { errors, warnings } = validateMigrationsConfig(config);
    const switchedOff = present && isPlainObject(raw) && raw.enabled === false;
    const value = present && isPlainObject(raw) && errors.length === 0 ? raw : null;
    const declared = value !== null && Object.keys(value).length > 0;
    return { key: KEY, present, switchedOff, enabled: declared && !switchedOff, value, errors, warnings };
}

/** Whether setup detection may use the declaration as evidence (present, valid and not switched off). */
function migrationConfigEligible(config) {
    return readMigrationsConfig(config).enabled;
}

module.exports = {
    KEY,
    BASELINE_FORMATS,
    ENVELOPE_CLOCKS,
    KNOWN_FIELDS,
    MIGRATION_DIRECTORIES,
    DB_PACKAGES,
    isProjectRelative,
    validateMigrationsConfig,
    readMigrationsConfig,
    migrationConfigEligible
};
