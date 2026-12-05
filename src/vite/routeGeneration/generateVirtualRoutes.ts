import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { relative, resolve, sep } from 'node:path';
import { index, rootRoute, route } from '@tanstack/virtual-file-routes';
import { generatePageRouteFile, pageRouteFileHeader } from './generatePageRouteFile';
import { generateRootFile } from './generateRootFile';
import { generateRouterFile } from './generateRouterFile';
import { generateServerFile } from './generateServerFile';

export type AppPaths = {
    appRoot: string;
    srcDirectory: string;
    pagesDirectory: string;
    rootRoute?: string;
};

export type TauRoute = {
    uri: string;
    component: string;
};

function routePath(uri: string): string {
    return uri.split('/').map((segment) => {
        const parameter = /^\{([A-Za-z_]\w*)\}$/.exec(segment);

        if (parameter) {
            return `$${parameter[1]}`;
        }

        if (segment !== '' && !/^[\w-]+$/.test(segment)) {
            throw new Error(`Unsupported Tau route path: ${uri}`);
        }

        return segment;
    }).join('/');
}

function hasEntry(directory: string, name: string): boolean {
    return ['.ts', '.js', '.mts', '.mjs', '.tsx', '.jsx']
        .some((extension) => existsSync(resolve(directory, name + extension)));
}

function routeFileBaseName(component: string): string {
    const name = component.split(/[^A-Za-z0-9]+/)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join('');

    return /^[A-Z]/.test(name)
        ? `route${name}`
        : `routePage${name}`;
}

export function generateVirtualRoutes({
    appRoot, srcDirectory,
    pagesDirectory, rootRoute: rootRoutePath,
}: AppPaths, routes: readonly TauRoute[]) {
    const source = resolve(appRoot, srcDirectory);
    const generated = resolve(appRoot, '.tau');
    const generatedFromSource = relative(source, generated).split(sep).join('/');
    const files = new Map<string, string>();
    const paths = new Set<string>();
    const routeNames = new Set<string>();

    const configuredRootFile = rootRoutePath === undefined
        ? undefined
        : resolve(appRoot, rootRoutePath);

    if (configuredRootFile && !statSync(configuredRootFile, { throwIfNoEntry: false })?.isFile()) {
        throw new Error(`Tau rootRoute must point to an existing file: ${configuredRootFile}`);
    }

    const appRootFile = configuredRootFile ?? [resolve(source, 'routes/root.tsx'), resolve(source, 'root.tsx')]
        .find((file) => existsSync(file));
    const rootFile = appRootFile
        ? relative(generated, appRootFile).split(sep).join('/')
        : 'root.tsx';

    if (!appRootFile) {
        files.set('root.tsx', generateRootFile());
    }

    let routerEntry: string | undefined;

    if (!hasEntry(source, 'router')) {
        routerEntry = `${generatedFromSource}/router.ts`;
        files.set('router.ts', generateRouterFile());
    }

    let serverEntry: string | undefined;

    if (!hasEntry(source, 'server')) {
        serverEntry = `${generatedFromSource}/server.ts`;
        files.set('server.ts', generateServerFile());
    }

    const children = routes.map(({ uri, component }) => {
        const path = routePath(uri);
        const shape = path.replace(/\$\w+/g, '$').toLowerCase();

        if (paths.has(shape)) {
            throw new Error(`Conflicting Tau route: ${uri}`);
        }

        paths.add(shape);

        if (!/^[\w-]+(?:\/[\w-]+)*$/.test(component)) {
            throw new Error(`Invalid Tau component name: ${component}`);
        }

        const page = resolve(appRoot, pagesDirectory, component);

        if (!existsSync(`${page}.tsx`)) {
            throw new Error(`Tau page for ${uri} is missing: ${page}.tsx`);
        }

        const baseName = routeFileBaseName(component);
        let name = `${baseName}.tsx`;
        let suffix = 2;

        while (routeNames.has(name.toLowerCase())) {
            name = `${baseName}${suffix}.tsx`;
            suffix += 1;
        }

        routeNames.add(name.toLowerCase());

        const module = relative(generated, page).split(sep).join('/');
        const pageImport = module.startsWith('.')
            ? module
            : `./${module}`;

        files.set(name, generatePageRouteFile(path, pageImport));

        return path === '/'
            ? index(name)
            : route(path, name);
    });

    mkdirSync(generated, { recursive: true });

    for (const entry of readdirSync(generated, { withFileTypes: true })) {
        const { name } = entry;

        if (!entry.isFile() || files.has(name)) {
            continue;
        }

        const file = resolve(generated, name);
        const isGeneratedEntry = /^(?:root\.tsx|router\.ts|server\.ts)$/.test(name);
        const isNamedRoute = /^route[A-Z][A-Za-z0-9]*\.tsx$/.test(name)
            && readFileSync(file, 'utf8').startsWith(pageRouteFileHeader);

        if (isGeneratedEntry || isNamedRoute) {
            unlinkSync(file);
        }
    }

    for (const [name, content] of files) {
        const file = resolve(generated, name);

        if (!existsSync(file) || readFileSync(file, 'utf8') !== content) {
            writeFileSync(file, content);
        }
    }

    return { routesDirectory: generated, virtualRouteConfig: rootRoute(rootFile, children), routerEntry, serverEntry };
}
