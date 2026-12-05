import { startTransition, useEffect, useMemo, useState } from 'react';
import type { TauPropStatus } from './useTauPropStatus';

type SettledProp = {
    promise: Promise<unknown>;
    status: 'ready' | 'error';
};

type SettledProps = {
    matchId: string;
    values: ReadonlyMap<string, SettledProp>;
};

const settledPromiseStatuses = new WeakMap<Promise<unknown>, SettledProp['status']>();

export function useTauPageProps<Props extends object>(matchId: string, props: Props): Props {
    return useTauPagePropsState(matchId, props).props;
}

export function useTauPagePropsState<Props extends object>(matchId: string, props: Props) {
    const [settled, setSettled] = useState<SettledProps>(() => ({ matchId, values: new Map() }));
    const entries = useMemo(() => new Map<string, unknown>(Object.entries(props)), [props]);

    useEffect(() => {
        let active = true;
        const deferred = [...entries].filter((entry): entry is [string, Promise<unknown>] => entry[1] instanceof Promise);

        setSettled((state) => {
            if (state.matchId !== matchId) {
                return { matchId, values: new Map() };
            }

            const values = new Map([...state.values].filter(([key]) => entries.get(key) instanceof Promise));

            return values.size === state.values.size
                ? state
                : { matchId, values };
        });

        const updateSettledProp = (key: string, promise: Promise<unknown>, status: SettledProp['status']) => {
            settledPromiseStatuses.set(promise, status);

            if (!active) {
                return;
            }

            startTransition(() => {
                setSettled((state) => {
                    if (!active || state.matchId !== matchId || state.values.get(key)?.promise === promise) {
                        return state;
                    }

                    const values = new Map(state.values);
                    values.set(key, { promise, status });

                    return { matchId, values };
                });
            });
        };

        for (const [key, promise] of deferred) {
            promise.then(
                () => updateSettledProp(key, promise, 'ready'),
                () => updateSettledProp(key, promise, 'error'),
            );
        }

        return () => {
            active = false;
        };
    }, [entries, matchId]);

    const previous = settled.matchId === matchId
        ? settled.values
        : undefined;
    const retained = new Map<string, Promise<unknown>>();
    const statuses = new Map<string, TauPropStatus>();

    for (const [key, value] of entries) {
        if (!(value instanceof Promise)) {
            statuses.set(key, 'ready');

            continue;
        }

        const last = previous?.get(key);

        if (last?.promise === value) {
            statuses.set(key, last.status);

            continue;
        }

        if (last?.status === 'ready') {
            retained.set(key, last.promise);
            statuses.set(key, 'fetching');

            continue;
        }

        statuses.set(key, settledPromiseStatuses.get(value) ?? 'loading');
    }

    return {
        props: retained.size > 0
            ? { ...props, ...Object.fromEntries(retained) }
            : props,
        statuses,
    };
}
