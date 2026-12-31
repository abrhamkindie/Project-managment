'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Building2, Plus } from 'lucide-react';
import { useCreateOrganization } from '~/lib/hooks';
import { workspacePath } from '~/lib/paths';
import { Button, ErrorNote, Field, Input } from './ui';

/** Turn a workspace name into the slug the URL will use, so the user can see it before creating. */
function slugify(value: string): string {
    const slug = value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 48);
    return slug || 'workspace';
}

/**
 * Create-workspace form, shared by onboarding and the switcher menu: a name is all the API
 * needs, and the response is the new workspace, so the caller only decides whether to navigate.
 */
export function CreateWorkspaceForm({ label = 'Create workspace', onDone }: { label?: string; onDone?: (slug: string) => void }) {
    const router = useRouter();
    const [name, setName] = useState('');
    const create = useCreateOrganization();
    const trimmed = name.trim();
    const slug = slugify(trimmed);

    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (trimmed.length < 2) return;
        create.mutate(trimmed, {
            onSuccess: (organization) => {
                if (onDone) onDone(organization.slug);
                else router.replace(workspacePath(organization.slug, 'projects'));
            },
        });
    };

    return (
        <form onSubmit={submit} className="space-y-4">
            <div className="flex items-start gap-3 rounded-lg border border-line bg-canvas/60 p-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                    <Building2 className="h-5 w-5" aria-hidden />
                </span>
                <p className="text-sm text-ink-muted">
                    A workspace holds your projects and your teammates. You become its admin and can invite others after creation.
                </p>
            </div>

            <Field label="Workspace name" required hint="Two characters or more. You can rename it later.">
                <div className="relative">
                    <Building2 className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" aria-hidden />
                    <Input
                        className="pl-8"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        placeholder="Acme Inc."
                        maxLength={80}
                        autoFocus
                        aria-label="Workspace name"
                    />
                </div>
            </Field>

            {trimmed.length >= 2 ? (
                <div className="flex items-center justify-between rounded-lg border border-dashed border-line bg-surface px-3 py-2 text-xs">
                    <span className="text-ink-faint">Workspace URL</span>
                    <span className="font-mono text-ink">/w/{slug}</span>
                </div>
            ) : null}

            <ErrorNote error={create.error} />

            <div className="flex justify-end gap-2 pt-1">
                <Button type="submit" variant="primary" icon={<Plus className="h-4 w-4" />} loading={create.isPending} disabled={trimmed.length < 2}>
                    {label}
                </Button>
            </div>
        </form>
    );
}
