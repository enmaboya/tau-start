import { createStartHandler, defaultStreamHandler } from '@tanstack/react-start/server';
import { createServerEntry } from '@tanstack/react-start/server-entry';
import type { TauRequestContext } from '../pageProps/loadTauProps';
import {
    NDJSON_MEDIA_TYPE, SERVER_FUNCTIONS_PATH, TAU_ASSETS_HEADER,
    TAU_PAGE_HEADER, TAU_PAGE_HEADER_VALUE, TAU_RENDER_PATH, TAU_URL_HEADER,
} from '../shared/protocol';

const start = createServerEntry({
    fetch: createStartHandler({
        handler: defaultStreamHandler,
        ...(import.meta.env.DEV && {
            transformAssets: {
                cache: false,
                createTransform(context) {
                    const origin = context.warmup
                        ? null
                        : context.request.headers.get(TAU_ASSETS_HEADER);

                    return ({ url }) =>
                        origin && url.startsWith('/') && !url.startsWith('//')
                        ? new URL(url, origin).href
                        : url;
                },
            },
        }),
    }),
});

export default createServerEntry({
    fetch(request, options) {
        const path = new URL(request.url).pathname;
        const forwardedUrl = request.headers.get(TAU_URL_HEADER);

        if (!forwardedUrl || (path !== TAU_RENDER_PATH && !path.startsWith(`${SERVER_FUNCTIONS_PATH}/`))) {
            return new Response('Not Found', { status: 404 });
        }

        const url = URL.parse(forwardedUrl);

        if (!url || !['http:', 'https:'].includes(url.protocol)) {
            return new Response('Invalid Tau URL', { status: 400 });
        }

        if (path.startsWith(`${SERVER_FUNCTIONS_PATH}/`) && url.pathname === path) {
            const rpc = new Request(url, request);

            rpc.headers.delete(TAU_URL_HEADER);
            rpc.headers.set('host', url.host);

            return start.fetch(rpc, options);
        }

        const isRenderRequest =
            path === TAU_RENDER_PATH &&
            request.method === 'POST' &&
            request.body !== null &&
            request.headers.get('content-type')?.split(';')[0] === NDJSON_MEDIA_TYPE &&
            !url.pathname.startsWith(`${SERVER_FUNCTIONS_PATH}/`);

        if (!isRenderRequest) {
            return new Response('Invalid Tau render request', { status: 400 });
        }

        const headers = new Headers({
            accept: 'text/html',
            host: url.host,
            'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/142.0.0.0 Safari/537.36',
        });

        const assets = request.headers.get(TAU_ASSETS_HEADER);

        if (assets) {
            headers.set(TAU_ASSETS_HEADER, assets);
        }

        const body = request.body.pipeThrough(new TransformStream(), { preventCancel: true });
        const tauResponse = new Response(body, {
            headers: { 'content-type': NDJSON_MEDIA_TYPE, [TAU_PAGE_HEADER]: TAU_PAGE_HEADER_VALUE },
        });
        const context = { ...options?.context, tauResponse } satisfies TauRequestContext;

        return start.fetch(new Request(url, { headers, signal: request.signal }), { ...options, context });
    },
});
