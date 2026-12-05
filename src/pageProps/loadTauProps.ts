import { NDJSON_MEDIA_TYPE, readTauProps } from '../shared/protocol';

export type TauRequestContext = { tauResponse?: Response };

type LoaderContext = {
    location: { href: string };
    abortController: AbortController;
    serverContext?: unknown;
};

export function loadTauProps<Props extends object = Record<string, unknown>>(context: LoaderContext): Promise<Props>;

export async function loadTauProps({ location, abortController, serverContext }: LoaderContext): Promise<Record<string, unknown>> {
    const hasTauContext = typeof serverContext === 'object'
        && serverContext !== null
        && 'tauResponse' in serverContext;
    const tauResponse = hasTauContext
        ? serverContext.tauResponse
        : undefined;

    if (tauResponse instanceof Response) {
        return readTauProps(tauResponse);
    }

    if (import.meta.env.SSR) {
        throw new Error('Missing backend response for Tau SSR');
    }

    const navigationSignal = abortController.signal;

    navigationSignal.throwIfAborted();

    const requestController = new AbortController();
    const abortRequest = () => requestController.abort(navigationSignal.reason);

    navigationSignal.addEventListener('abort', abortRequest, { once: true });

    try {
        const response = await fetch(location.href, {
            headers: { Accept: NDJSON_MEDIA_TYPE },
            signal: requestController.signal,
        });

        const props = await readTauProps(response);

        navigationSignal.throwIfAborted();

        return props;
    } finally {
        // Deferred props can still be rendered after the router cancels this loader.
        navigationSignal.removeEventListener('abort', abortRequest);
    }
}
