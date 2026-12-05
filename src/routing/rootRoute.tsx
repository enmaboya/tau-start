import { createRootRoute } from '@tanstack/react-router';
import { RootDocument } from './RootDocument';

export const Route = createRootRoute({
    head: () => ({
        meta: [
            { charSet: 'utf-8' },
            { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        ],
    }),
    component: RootDocument,
});
