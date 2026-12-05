export const TAU_URL_HEADER = 'x-tau-url';
export const TAU_ASSETS_HEADER = 'x-tau-assets';
export const TAU_PAGE_HEADER = 'x-tau-page';
export const TAU_PAGE_HEADER_VALUE = '1';

export const TAU_RENDER_PATH = '/_tau/render';
export const SERVER_FUNCTIONS_PATH = '/_serverFn';

export const NDJSON_MEDIA_TYPE = 'application/x-ndjson';
export const STREAM_PROTOCOL_VERSION = 1;

export const streamMessageTypeSchema = {
    INIT: 'init',
    RESOLVE: 'resolve',
    REJECT: 'reject',
    END: 'end',
} as const;
