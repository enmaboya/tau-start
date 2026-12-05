export const pageRouteFileHeader = '// Generated from Tau routes. Do not edit.';

export function generatePageRouteFile(path: string, pageImport: string): string {
    return `${pageRouteFileHeader}
import { createFileRoute } from '@tanstack/react-router';
import { TauPropStatusContext, useTauPagePropsState } from '@enmaboya/tau-start/hooks';
import { loadTauProps } from '@enmaboya/tau-start/loader';
import type { ComponentProps } from 'react';
import Page from ${JSON.stringify(pageImport)};

type PageFunction = Extract<typeof Page, (...args: never[]) => unknown>;
type Props = PageFunction extends never
    ? ComponentProps<typeof Page>
    : [...Parameters<PageFunction>, object][0];

const TauPage = () => {
    const matchId = Route.useMatch({ select: ({ id }) => id });
    const { props, statuses } = useTauPagePropsState(matchId, Route.useLoaderData());

    return (
        <TauPropStatusContext value={{ routeId: Route.id, statuses }}>
            <Page {...props} />
        </TauPropStatusContext>
    );
};

export const Route = createFileRoute(${JSON.stringify(path)})({
    loader: loadTauProps<Props>,
    component: TauPage,
});
`;
}
