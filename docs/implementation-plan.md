# FlowDesk Implementation Plan

## Architecture decisions

- Backend: Laravel REST routes/controllers/policies using Eloquent and MySQL migrations.
- Frontend: React SPA in `resources/js/`, served through the existing Laravel view and Vite setup.
- Authentication: Laravel session authentication first; add role checks in policies and route middleware.
- Roles: store a `role` (`admin`, `employee`) and `active` flag on `users`.
- Task review: keep work progress and review state separate:
    - work status: `Not Started`, `In Progress`, `Completed`;
    - review status: `Draft`/`Pending Review`, `Approved`, `Changes Required`.
- Avoid a many-to-many task-assignee model unless requirements require multiple assignees: one task has one assigned employee.
- Notifications: use Laravel database notifications for in-app delivery.

## Initial entities and relationships

- `users`: account profile, password, role, active state, timestamps.
- `clients`: required name, optional email and phone, and an archive timestamp. The project count will be calculated from the project relationship when the projects module is implemented.
- `projects`: unique generated code, client, optional manager, creator, name, optional description, start/deadline dates, status, priority, timestamps, and soft deletion. Archiving a client or deactivating a manager retains the project and its associations.
- `project_user`: project belongs to many users; employee participates in authorized projects.
- `tasks`: project belongs-to, assigned employee belongs-to, title/description, priority, deadline, work status, review status, timestamps.
- `notifications`: Laravel database-notification table.
- Optional future-only junction data should not be added unless a milestone requires it.

## Authorization boundaries

- Admin: full CRUD and assignment for clients/projects/tasks, account management, approval/reopen actions, and reports.
- Employee: list/show only projects containing their assignment and tasks assigned to them.
- Employee cannot manage clients, project membership, other employees' tasks, or approval state.
- All inactive users are denied authentication/application access.
- Admin action and data ownership must be enforced in policies, not only hidden in the React UI.

## Ordered implementation milestones

1. **Foundation and account access**: add role/active fields, seed an initial admin securely, add login/logout and inactive-account checks, and test role middleware.
2. **Employee administration**: deliver the admin list, employee profiles, department selection and creation, invitation-based onboarding, profile editing, archiving, and private photos. Other account status management is a separate follow-up.
3. **Client management**: add client schema, CRUD/search/filter, authorization, and related-project listing.
   - The client API supports archiving. The English LTR admin client list, create, edit, and details pages use the existing dashboard and Sanctum session. The client list supports search by name, email, or phone and filtering by whether at least one contact field is present.
4. **Project management**: add project schema and CRUD/status UI, link clients, manage employee assignments, and test access boundaries.
   - Phase 1 adds the project schema, enums, model relationships, factory, and code counter. Phase 2 adds the active-admin project API with CRUD, soft deletion, search, filters, sorting, pagination, statistics, options, and CSV export. Active, non-archived employees are eligible managers and non-archived clients are available for assignment. Phase 3 adds the admin projects list at `/projects`, including real statistics, filters, grid and table views, pagination, and CSV export. Phase 4 adds the create/edit drawer, status changes, and archive confirmation. Phase 5 adds the project details page with an overview tab, project actions, and navigation that preserves the project list filters and pagination. Project members follow separately.
5. **Task base workflow**: add project-task schema, priorities/deadlines/statuses, assignees, task search/filter, and assigned-task-only employee access.
6. **Review workflow**: add pending/approved/changes-required review state and admin submit/reopen/approve actions with feature tests.
7. **Dashboards**: add role-specific summaries, task/project counts, overdue indicators, and progress calculations.
8. **Notifications**: database notifications for assignment, submission, deadline, approval, and changes-required events.
9. **Reports and search**: project progress, employee task completion, cross-module search/filter, and overdue reporting.
10. **RTL UI and delivery**: complete Arabic/RTL responsive polish, brand assets if supplied, guide, tests, deployment checklist, and credential handover.

## Smallest first implementation milestone

**Completed:** milestone 1 now includes role/active fields, Sanctum SPA session login/logout/current-user endpoints, an interactive `flowdesk:create-admin` command, role/active middleware, and focused feature tests.

**Implemented in milestone 2:** the admin-only employee list, creation, detail and edit flows use the existing session-authenticated API and English LTR dashboard. Accounts and profiles are stored separately. Existing accounts remain usable, and admins can complete their profiles from Employee Details. Employees can set their own initial password through a single-use invitation. Admins can archive employees from the list. Archiving retains the account, profile, and photo, hides the employee from the list, revokes invitations, and prevents sign-in.

- Apply the new migration with `php artisan migrate` in the configured environment. Create departments from the employee form before choosing them. Admins can also list and add departments from Department Management. Department renaming and deletion remain open decisions.
- Employee codes are based on database-assigned user IDs, so the sequence can have gaps. Newly invited accounts are inactive until their password is set.
- Invitation links use the configured application URL. Laravel Mail sends synchronously after account creation commits. Sail routes invitation emails to Mailpit at `mailpit:1025`; other environments use their configured delivery mailer. Delivery failures leave the account and profile saved. An invitation without a confirmed outcome is shown separately from a known failure. Admins can resend from Employee Details. The Sail PHP worker needs write access to `storage/framework/views` to compile the invitation Blade template. On shared-group bind mounts, grant group write access to that directory.
- Employee photos use private local storage. The Sail PHP worker needs write access to `storage/app/private`. On bind mounts where the worker shares the directory group, grant that group write access to this directory. Profile detail and photo routes require an active admin. The employee list shows the photo or an initial, phone, job title, department, and invitation status alongside account summary fields.
- The shared English LTR sidebar links to implemented routes and shows role-appropriate placeholders.

## Unclear decisions requiring approval

- Whether clients with existing projects can be archived once project management is implemented.
- Email verification requirements for existing accounts and future email changes after onboarding. Invitation completion verifies the invited address.
- Employee account activation and deactivation rules after onboarding, and department rename or deletion rules.
- Whether task deletion is physical or archived and whether completed projects or tasks are immutable.
- Exact work-status transition rules and whether employees may set a task directly to `Completed` or must submit for review.
- Whether one employee or multiple employees may be assigned to a task.
- Priority values and project/task status labels beyond the contracted names.
- Notification timing and deadline reminder thresholds.
- Report/date ranges and chart libraries or visual format.
- Final Arabic copy, brand asset files, and admin/employee route layouts.
- Initial admin handover: resolved by the interactive `flowdesk:create-admin` command; credentials are not stored in source.

Do not implement any item in the unclear-decisions section until its owner/requirement is approved.
