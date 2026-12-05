import { resolve } from 'node:path';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import react from '@vitejs/plugin-react';
import type { PluginOption } from 'vite';
import { SERVER_FUNCTIONS_PATH } from '../shared/protocol';
import { generateVirtualRoutes, type AppPaths, type TauRoute } from './routeGeneration';

export type TauStartOptions = Partial<AppPaths> & { routes: readonly TauRoute[] };

export function tauStart({
    appRoot = process.cwd(),
    srcDirectory = 'src',
    pagesDirectory = `${srcDirectory}/pages`,
    rootRoute,
    routes,
}: TauStartOptions): PluginOption {
    const generated = generateVirtualRoutes({ appRoot, srcDirectory, pagesDirectory, rootRoute }, routes);

    return [
        {
            name: 'tau:start',
            config: () => ({ ssr: { noExternal: ['@enmaboya/tau-start'] } }),
        },
        tanstackStart({
            srcDirectory,
            router: {
                basepath: '/',
                entry: generated.routerEntry,
                routesDirectory: generated.routesDirectory,
                generatedRouteTree: resolve(generated.routesDirectory, 'routeTree.gen.ts'),
                virtualRouteConfig: generated.virtualRouteConfig,
            },
            server: { entry: generated.serverEntry },
            serverFns: { base: SERVER_FUNCTIONS_PATH },
        }),
        react(),
    ];
}
