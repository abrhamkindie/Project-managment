'use client';

import { useCallback, useState } from 'react';

/** Selection state for bulk actions on a project board or list. */
export function useTaskSelection() {
    const [selectMode, setSelectMode] = useState(false);
    const [selection, setSelection] = useState<Set<string>>(() => new Set());

    const toggleSelect = useCallback((id: string) => {
        setSelection((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    }, []);

    const toggleMany = useCallback((ids: string[], selected: boolean) => {
        setSelection((prev) => {
            const next = new Set(prev);
            for (const id of ids) {
                if (selected) next.add(id);
                else next.delete(id);
            }
            return next;
        });
    }, []);

    const clearSelection = useCallback(() => {
        setSelection(new Set());
        setSelectMode(false);
    }, []);

    return {
        selectMode,
        setSelectMode,
        selection,
        setSelection,
        toggleSelect,
        toggleMany,
        clearSelection,
    };
}
