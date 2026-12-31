'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
    Archive,
    ArchiveRestore,
    ArrowRight,
    CalendarClock,
    CheckCircle2,
    FolderOpen,
    LayoutGrid,
    List as ListIcon,
    MoreHorizontal,
    Plus,
    Search,
    Trash2,
} from 'lucide-react';
import clsx from 'clsx';
import { daysFromToday, formatDate } from '~/lib/format';
import { useDebounced, useDeleteProject, useProjects, useSetProjectStatus } from '~/lib/hooks';
import { projectPath } from '~/lib/paths';
import { canCreateProject } from '~/lib/roles';
import type { OrgRole, ProjectListQuery, ProjectStatus, ProjectSummary } from '~/lib/types';
import { CreateProjectModal } from './create-project-modal';
import { Page, PageHeader } from './page-shell';
import { AvatarStack, Badge, Button, EmptyState, ErrorNote, Input, Menu, MenuItem, Modal, ProgressBar, Select, Skeleton, Tabs } from './ui';

type SortKey = 'recent' | 'name' | 'due' | 'progress';
type ViewMode = 'grid' | 'list';

/**
 * The project list.
 *
 * Filters live in the query rather than in a store: `status` and `search` become part of the
 * React Query key, so switching tabs restores instantly on return and the URL stays shareable.
 *
 * Each card also carries a ⋯ menu (Archive / Restore / Delete). The API ships `canEdit` /
 * `canDelete` with every row, so the menu only offers actions this viewer is actually allowed to
 * take — no 403-on-click.
 */
export function ProjectsView({ orgId, slug, role }: { orgId: string; slug: string; role?: OrgRole }) {
    const [status, setStatus] = useState<ProjectStatus>('active');
    const [term, setTerm] = useState('');
    const [page, setPage] = useState(1);
    const [creating, setCreating] = useState(false);
    const [confirming, setConfirming] = useState<ProjectSummary | null>(null);
    const [sort, setSort] = useState<SortKey>('recent');
    const [view, setView] = useState<ViewMode>('grid');

    const search = useDebounced(term.trim() || undefined);
    const query: ProjectListQuery = { status, search, page, pageSize: 24 };
    const projects = useProjects(orgId, query);

    // Lightweight count queries so the tabs and overview cards can show totals for both statuses
    // without fetching every row.
    const activeCountQuery = useProjects(orgId, { status: 'active', page: 1, pageSize: 1 });
    const archivedCountQuery = useProjects(orgId, { status: 'archived', page: 1, pageSize: 1 });

    const items = useMemo(() => {
        const rows = [...(projects.data?.items ?? [])];
        switch (sort) {
            case 'name':
                return rows.sort((a, b) => a.name.localeCompare(b.name));
            case 'due':
                return rows.sort((a, b) => {
                    const aKey = a.dueDate ? Date.parse(a.dueDate) : Number.POSITIVE_INFINITY;
                    const bKey = b.dueDate ? Date.parse(b.dueDate) : Number.POSITIVE_INFINITY;
                    return aKey - bKey;
                });
            case 'progress':
                return rows.sort((a, b) => (b.progress ?? 0) - (a.progress ?? 0));
            default:
                return rows.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
        }
    }, [projects.data, sort]);

    const pages = projects.data?.pages ?? 1;

    const activeTotal = activeCountQuery.data?.total ?? 0;
    const archivedTotal = archivedCountQuery.data?.total ?? 0;

    const visibleTasks = items.reduce((sum, project) => sum + (project.taskCount ?? 0), 0);
    const completedTasks = items.reduce((sum, project) => sum + (project.completedTasks ?? 0), 0);
    const overdueCount = items.filter((project) => {
        if (project.status !== 'active' || !project.dueDate) return false;
        const days = daysFromToday(project.dueDate);
        return days !== null && days < 0;
    }).length;

    return (
        <Page>
            <section className="mb-6 overflow-hidden rounded-2xl border border-brand-100 bg-brand-50/40 p-6 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                        <h1 className="text-2xl font-bold tracking-tight text-ink">Projects</h1>
                        <p className="mt-1 text-sm text-ink-muted">Every project you can see in this workspace.</p>
                    </div>
                    {canCreateProject(role) ? (
                        <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setCreating(true)}>
                            New project
                        </Button>
                    ) : null}
                </div>
            </section>

            {/* Overview cards */}
            <section aria-label="Project overview" className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <OverviewCard
                    label="Active projects"
                    value={activeTotal}
                    hint={`${visibleTasks} tasks in view`}
                    icon={FolderOpen}
                    tone="brand"
                />
                <OverviewCard
                    label="Archived projects"
                    value={archivedTotal}
                    hint="Kept for history"
                    icon={Archive}
                    tone="neutral"
                />
                <OverviewCard
                    label="Tasks completed"
                    value={completedTasks}
                    hint={`of ${visibleTasks} in view`}
                    icon={CheckCircle2}
                    tone="success"
                    progress={visibleTasks > 0 ? Math.round((completedTasks / visibleTasks) * 100) : 0}
                />
                <OverviewCard
                    label="Overdue projects"
                    value={overdueCount}
                    hint="Past their due date"
                    icon={CalendarClock}
                    tone={overdueCount > 0 ? 'danger' : 'neutral'}
                    progress={activeTotal > 0 ? Math.round(((activeTotal - overdueCount) / activeTotal) * 100) : 0}
                />
            </section>

            <div className="mb-5 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface p-3 shadow-sm">
                <Tabs
                    value={status}
                    onChange={(next) => {
                        setStatus(next);
                        setPage(1);
                    }}
                    options={[
                        { value: 'active', label: 'Active', count: activeTotal },
                        { value: 'archived', label: 'Archived', count: archivedTotal },
                    ]}
                />
                <div className="relative w-full max-w-xs sm:w-auto">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
                    <Input
                        className="pl-8"
                        placeholder="Search projects"
                        value={term}
                        onChange={(event) => {
                            setTerm(event.target.value);
                            setPage(1);
                        }}
                        aria-label="Search projects"
                    />
                </div>
                <Select
                    value={sort}
                    onChange={(event) => setSort(event.target.value as SortKey)}
                    aria-label="Sort projects"
                    className="w-auto min-w-[9rem]"
                >
                    <option value="recent">Recently updated</option>
                    <option value="name">Name (A–Z)</option>
                    <option value="due">Due date</option>
                    <option value="progress">Progress</option>
                </Select>
                <div className="ml-auto inline-flex items-center gap-1 rounded-lg border border-line bg-surface p-1 shadow-sm">
                    <button
                        type="button"
                        aria-label="Grid view"
                        aria-pressed={view === 'grid'}
                        onClick={() => setView('grid')}
                        className={clsx('rounded-md p-1.5 transition', view === 'grid' ? 'bg-active text-brand-700' : 'text-ink-muted hover:bg-hover hover:text-ink')}
                    >
                        <LayoutGrid className="h-4 w-4" />
                    </button>
                    <button
                        type="button"
                        aria-label="List view"
                        aria-pressed={view === 'list'}
                        onClick={() => setView('list')}
                        className={clsx('rounded-md p-1.5 transition', view === 'list' ? 'bg-active text-brand-700' : 'text-ink-muted hover:bg-hover hover:text-ink')}
                    >
                        <ListIcon className="h-4 w-4" />
                    </button>
                </div>
            </div>

            {projects.isError ? <ErrorNote error={projects.error} /> : null}

            {projects.isPending ? (
                view === 'grid' ? (
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                        {[0, 1, 2, 3, 4, 5].map((key) => (
                            <Skeleton key={key} className="h-40" />
                        ))}
                    </div>
                ) : (
                    <div className="card divide-y divide-line">
                        {[0, 1, 2, 3, 4].map((key) => (
                            <Skeleton key={key} className="m-3 h-12" />
                        ))}
                    </div>
                )
            ) : items.length === 0 ? (
                <EmptyState
                    icon={<FolderOpen className="h-7 w-7" />}
                    title={term ? `No projects match “${term}”` : status === 'active' ? 'No active projects' : 'Nothing archived'}
                    description={
                        term
                            ? 'Try a different word, or clear the search.'
                            : status === 'active'
                                ? canCreateProject(role)
                                    ? 'Create the first one and invite your team to it.'
                                    : 'A workspace manager has not created a project yet.'
                                : 'Archived projects keep their history and can be restored.'
                    }
                    action={
                        term ? (
                            <Button
                                onClick={() => {
                                    setTerm('');
                                }}
                            >
                                Clear search
                            </Button>
                        ) : null
                    }
                />
            ) : view === 'grid' ? (
                <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {items.map((project) => (
                        <li key={project.id} className="relative">
                            <ProjectCard project={project} slug={slug} onDeleteRequest={() => setConfirming(project)} />
                        </li>
                    ))}
                </ul>
            ) : (
                <ul className="card divide-y divide-line overflow-hidden">
                    {items.map((project) => (
                        <ProjectRow project={project} slug={slug} onDeleteRequest={() => setConfirming(project)} key={project.id} />
                    ))}
                </ul>
            )}

            {pages > 1 ? (
                <div className="mt-5 flex items-center justify-center gap-3 text-sm text-ink-muted">
                    <Button size="sm" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
                        Previous
                    </Button>
                    <span>
                        Page {page} of {pages}
                    </span>
                    <Button size="sm" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>
                        Next
                    </Button>
                </div>
            ) : null}

            {creating ? <CreateProjectModal orgId={orgId} slug={slug} onClose={() => setCreating(false)} /> : null}

            {confirming ? (
                <DeleteProjectConfirm project={confirming} orgId={orgId} onClose={() => setConfirming(null)} />
            ) : null}
        </Page>
    );
}

function OverviewCard({
    label,
    value,
    hint,
    icon: Icon,
    tone = 'neutral',
    progress,
}: {
    label: string;
    value: number;
    hint?: string;
    icon: React.ComponentType<{ className?: string }>;
    tone?: 'neutral' | 'success' | 'danger' | 'brand' | 'warning';
    progress?: number;
}) {
    const valueTone = tone === 'danger' && value > 0 ? 'text-danger' : 'text-ink';
    const isDanger = tone === 'danger' && value > 0;
    const badgeValue = progress !== undefined ? (isDanger ? 100 - progress : progress) : null;

    return (
        <div className="rounded-xl border border-line bg-surface p-3 shadow-sm transition hover:shadow-md">
            <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-500">
                    <Icon className="h-4 w-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-ink-muted">{label}</p>
                    <p className={clsx('mt-0.5 text-xl font-bold leading-none tracking-tight tabular-nums', valueTone)}>{value}</p>
                </div>
                {badgeValue !== null ? (
                    <span
                        className={clsx(
                            'inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-medium',
                            isDanger ? 'bg-red-50 text-danger' : 'bg-green-50 text-green-700',
                        )}
                    >
                        {isDanger ? '↓' : '↑'} {badgeValue}%
                    </span>
                ) : null}
            </div>
            {hint ? (
                <p className="mt-2 truncate text-[11px] text-ink-faint">{hint}</p>
            ) : null}
        </div>
    );
}

function ProjectCard({ project, slug, onDeleteRequest }: { project: ProjectSummary; slug: string; onDeleteRequest: () => void }) {
    const progress = project.progress ?? 0;
    const completed = project.completedTasks ?? 0;
    const total = project.taskCount ?? 0;
    const dueDays = daysFromToday(project.dueDate);
    const overdue = project.status === 'active' && dueDays !== null && dueDays < 0;

    return (
        <div className="card group relative flex h-full flex-col overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md">
            <span className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: project.color }} aria-hidden />
            <div className="flex flex-1 flex-col gap-2.5 p-4 pl-5">
                <div className="flex items-start gap-2">
                    <Link href={projectPath(slug, project.id)} className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: project.color }} aria-hidden />
                            <span className="truncate text-sm font-semibold text-ink group-hover:text-brand-700">{project.name}</span>
                        </span>
                    </Link>
                    <div className="flex shrink-0 items-center gap-1.5">
                        {project.visibility === 'private' ? <Badge tone="brand">Private</Badge> : null}
                        {project.status === 'archived' ? <Badge tone="warning">Archived</Badge> : null}
                    </div>
                </div>

                {project.description ? (
                    <p className="line-clamp-2 text-xs text-ink-muted">{project.description}</p>
                ) : (
                    <p className="text-xs italic text-ink-faint">No description</p>
                )}

                <div className="mt-auto space-y-2">
                    <div className="flex items-center gap-2">
                        <ProgressBar value={progress} tone={overdue ? 'warning' : 'brand'} className="flex-1" />
                        <span className="shrink-0 text-xs tabular-nums text-ink-muted">
                            <span className="font-medium text-ink">{completed}</span>/{total}
                            {total > 0 ? <span className="ml-1 text-ink-faint">({progress}%)</span> : null}
                        </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-faint">
                        <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                            {total} {total === 1 ? 'task' : 'tasks'}
                        </span>
                        {project.dueDate ? (
                            <span className={clsx('inline-flex items-center gap-1', overdue ? 'text-danger' : 'text-ink-muted')}>
                                <CalendarClock className="h-3.5 w-3.5" aria-hidden />
                                {overdue ? 'Overdue · ' : ''}{formatDate(project.dueDate)}
                            </span>
                        ) : null}
                        <span className="ml-auto">
                            <AvatarStack users={project.members} max={4} />
                        </span>
                    </div>
                </div>
            </div>

            <ProjectCardMenu project={project} onDeleteRequest={onDeleteRequest} />
        </div>
    );
}

function ProjectRow({ project, slug, onDeleteRequest }: { project: ProjectSummary; slug: string; onDeleteRequest: () => void }) {
    const progress = project.progress ?? 0;
    const completed = project.completedTasks ?? 0;
    const total = project.taskCount ?? 0;
    const dueDays = daysFromToday(project.dueDate);
    const overdue = project.status === 'active' && dueDays !== null && dueDays < 0;

    return (
        <li className="flex items-center gap-3 px-4 py-3 transition hover:bg-hover">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: project.color }} aria-hidden />
            <Link href={projectPath(slug, project.id)} className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-ink hover:text-brand-700">{project.name}</span>
                    {project.visibility === 'private' ? <Badge tone="brand">Private</Badge> : null}
                    {project.status === 'archived' ? <Badge tone="warning">Archived</Badge> : null}
                </span>
                {project.description ? <span className="mt-0.5 block truncate text-xs text-ink-muted">{project.description}</span> : null}
            </Link>
            <div className="hidden w-40 shrink-0 sm:block">
                <ProgressBar value={progress} tone={overdue ? 'warning' : 'brand'} />
                <span className="mt-0.5 block text-[11px] tabular-nums text-ink-faint">
                    {completed}/{total} · {progress}%
                </span>
            </div>
            <span className="hidden shrink-0 text-xs text-ink-muted md:block w-24">
                {project.dueDate ? (
                    <span className={clsx('inline-flex items-center gap-1', overdue ? 'text-danger' : 'text-ink-muted')}>
                        <CalendarClock className="h-3.5 w-3.5" aria-hidden />
                        {formatDate(project.dueDate)}
                    </span>
                ) : (
                    <span className="text-ink-faint">No due date</span>
                )}
            </span>
            <span className="hidden shrink-0 lg:block">
                <AvatarStack users={project.members} max={3} />
            </span>
            <ProjectRowActions project={project} onDeleteRequest={onDeleteRequest} />
        </li>
    );
}

function ProjectRowActions({ project, onDeleteRequest }: { project: ProjectSummary; onDeleteRequest: () => void }) {
    const setStatus = useSetProjectStatus(project.orgId);
    const canEdit = project.canEdit ?? false;
    const canDelete = project.canDelete ?? false;
    if (!canEdit && !canDelete) return null;
    const isArchived = project.status === 'archived';
    return (
        <div className="shrink-0">
            <Menu
                align="right"
                trigger={(open) => (
                    <button
                        type="button"
                        aria-label={`Actions for ${project.name}`}
                        className={
                            'btn btn-ghost btn-icon h-7 w-7 border border-transparent hover:border-line hover:bg-surface ' +
                            (open ? 'border-line bg-surface text-ink' : 'text-ink-faint hover:text-ink')
                        }
                    >
                        <MoreHorizontal className="h-4 w-4" />
                    </button>
                )}
            >
                {canEdit ? (
                    <MenuItem
                        icon={isArchived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
                        disabled={setStatus.isPending}
                        onSelect={() => setStatus.mutate({ projectId: project.id, status: isArchived ? 'active' : 'archived' })}
                    >
                        {isArchived ? 'Restore project' : 'Archive project'}
                    </MenuItem>
                ) : null}
                {canDelete ? (
                    <MenuItem icon={<Trash2 className="h-4 w-4" />} tone="danger" onSelect={onDeleteRequest}>
                        Delete project…
                    </MenuItem>
                ) : null}
            </Menu>
        </div>
    );
}

/**
 * The ⋯ affordance on each card. Rendered as a sibling of the `<Link>` (not inside it) and
 * absolutely positioned on top, so opening this menu never navigates.
 */
function ProjectCardMenu({ project, onDeleteRequest }: { project: ProjectSummary; onDeleteRequest: () => void }) {
    const setStatus = useSetProjectStatus(project.orgId);
    const canEdit = project.canEdit ?? false;
    const canDelete = project.canDelete ?? false;
    if (!canEdit && !canDelete) return null;

    const isArchived = project.status === 'archived';

    return (
        <div className="absolute right-2 top-2 z-10">
            <Menu
                align="right"
                trigger={(open) => (
                    <button
                        type="button"
                        aria-label={`Actions for ${project.name}`}
                        className={
                            'btn btn-ghost btn-icon h-7 w-7 border border-transparent hover:border-line hover:bg-surface ' +
                            (open ? 'border-line bg-surface text-ink' : 'text-ink-faint hover:text-ink')
                        }
                    >
                        <MoreHorizontal className="h-4 w-4" />
                    </button>
                )}
            >
                {canEdit ? (
                    <MenuItem
                        icon={isArchived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
                        disabled={setStatus.isPending}
                        onSelect={() => setStatus.mutate({ projectId: project.id, status: isArchived ? 'active' : 'archived' })}
                    >
                        {isArchived ? 'Restore project' : 'Archive project'}
                    </MenuItem>
                ) : null}
                {canDelete ? (
                    <MenuItem icon={<Trash2 className="h-4 w-4" />} tone="danger" onSelect={onDeleteRequest}>
                        Delete project…
                    </MenuItem>
                ) : null}
            </Menu>
        </div>
    );
}

/**
 * Small modal that gates the destructive action behind an explicit name retype — the same
 * safety the settings drawer uses, but reachable from the list without opening the project first.
 */
function DeleteProjectConfirm({ project, orgId, onClose }: { project: ProjectSummary; orgId: string; onClose: () => void }) {
    const remove = useDeleteProject(orgId);
    const [typed, setTyped] = useState('');
    const ready = typed.trim() === project.name;

    return (
        <Modal title="Delete project" description={project.name} onClose={onClose}>
            <div className="space-y-4">
                <p className="text-sm text-ink-muted">
                    This removes <span className="font-medium text-ink">{project.name}</span> along with every task, comment and
                    attachment inside it. It cannot be undone. If you only want to get it out of the way, archive it instead.
                </p>
                <label className="block text-sm">
                    <span className="mb-1 block text-ink-soft">Type the project name to confirm</span>
                    <Input
                        autoFocus
                        value={typed}
                        onChange={(event) => setTyped(event.target.value)}
                        placeholder={project.name}
                        aria-label="Confirm project name"
                    />
                </label>
                <div className="flex justify-end gap-2 pt-1">
                    <Button variant="ghost" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button
                        variant="danger"
                        disabled={!ready}
                        loading={remove.isPending}
                        onClick={() => remove.mutate(project.id, { onSuccess: onClose })}
                    >
                        Delete forever
                    </Button>
                </div>
            </div>
        </Modal>
    );
}
