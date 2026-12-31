'use client';

import { useCallback, useState } from 'react';

/** Filter state for a project view. */
export function useProjectFilters() {
    const [term, setTerm] = useState('');
    const [mineOnly, setMineOnly] = useState(false);
    const [labelId, setLabelId] = useState('');
    const [cycleId, setCycleId] = useState('');
    const [fieldId, setFieldId] = useState('');
    const [fieldValue, setFieldValue] = useState('');
    const [columnIds, setColumnIds] = useState<string[]>([]);
    const [showFilters, setShowFilters] = useState(false);

    const resetFilters = useCallback(() => {
        setTerm('');
        setMineOnly(false);
        setLabelId('');
        setCycleId('');
        setFieldId('');
        setFieldValue('');
    }, []);

    return {
        term,
        setTerm,
        mineOnly,
        setMineOnly,
        labelId,
        setLabelId,
        cycleId,
        setCycleId,
        fieldId,
        setFieldId,
        fieldValue,
        setFieldValue,
        columnIds,
        setColumnIds,
        showFilters,
        setShowFilters,
        resetFilters,
    };
}
