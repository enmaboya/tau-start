import { NDJSON_MEDIA_TYPE, TAU_PAGE_HEADER, TAU_PAGE_HEADER_VALUE } from './constants';

export function isTauPage(response: Response): boolean {
    return response.headers.get(TAU_PAGE_HEADER) === TAU_PAGE_HEADER_VALUE &&
        response.headers.get('content-type')?.split(';')[0] === NDJSON_MEDIA_TYPE;
}
