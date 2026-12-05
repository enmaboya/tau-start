import type { RegisteredRouter, RouteById, RouteIds } from '@tanstack/react-router';
import { createContext, useContext } from 'react';

export type TauPropStatus = 'loading' | 'fetching' | 'ready' | 'error';

type RouteTree = RegisteredRouter['routeTree'];

type PropStatusOptions<From extends RouteIds<RouteTree>> = {
    from: From;
    name: Extract<keyof RouteById<RouteTree, NoInfer<From>>['types']['loaderData'], string>;
};

type PropStatuses = {
    routeId: string;
    statuses: ReadonlyMap<string, TauPropStatus>;
};

export const TauPropStatusContext = createContext<PropStatuses | null>(null);

export function useTauPropStatus<const From extends RouteIds<RouteTree>>({ from, name }: PropStatusOptions<From>): TauPropStatus | undefined {
    const page = useContext(TauPropStatusContext);

    if (page?.routeId !== from) {
        throw new Error(`useTauPropStatus must be used within the Tau page for ${from}`);
    }

    return page.statuses.get(name);
}
