export function generateRouterFile(): string {
    return `import { createRouter } from '@tanstack/react-router';
import type { TauRequestContext } from '@enmaboya/tau-start/loader';
import { routeTree } from './routeTree.gen';

export function getRouter() {
    return createRouter({ routeTree, defaultStaleTime: 30_000 });
}

declare module '@tanstack/react-router' {
    interface Register {
        router: ReturnType<typeof getRouter>;
        server: { requestContext: TauRequestContext };
    }
}
`;
}
