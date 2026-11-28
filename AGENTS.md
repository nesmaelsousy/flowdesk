# FlowDesk Agent Instructions

## Scope

- Laravel 13 REST backend, React 19/Vite frontend, Tailwind CSS, MySQL, and Laravel Sail.
- Use Laravel conventions and the existing `app/`, `routes/`, `database/`, `resources/js/`, and `resources/css/` structure.
- Implement agreed modules only; do not add optional integrations or new business rules.
- Never read or modify `.env`, credentials, or secrets. Reuse the existing environment and dependencies.

## Planning and implementation

- Work in small, testable milestones; update `docs/implementation-plan.md` as scope changes.
- Put unresolved product decisions in the plan's unclear-decisions section, not in assumptions or code.
- Use migrations and factories/seeders for schema and test data.
- Protect mutations and reads with server-side authentication and role/ownership authorization.
- Keep API responses, validation, and error handling consistent and REST-style.

## Roles and data boundaries

- `admin`: manage users, clients, projects, tasks, assignments, approvals, and reporting.
- `employee`: access only assigned tasks and authorized project information; may update work and submit for review.
- Admin is the only role that creates/manages employee accounts and approves or reopens tasks unless requirements explicitly change.

## UI

- Build the RTL Arabic interface in React using Tailwind CSS.
- Reuse one responsive layout/component style across admin and employee experiences.
- Use FlowDesk navy/purple branding when approved assets exist; no logo assets were found in the inspected workspace.

## Quality

- Add focused PHPUnit feature/unit tests for authorization and module behavior.
- Run relevant tests and `php artisan test`; lint or format changed PHP/JS where project tooling supports it.
- Do not commit or report secrets. Report migrations and commands needed for setup rather than inventing credentials.
