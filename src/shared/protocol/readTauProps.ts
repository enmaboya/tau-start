import { STREAM_PROTOCOL_VERSION, streamMessageTypeSchema } from './constants';
import { isTauPage } from './isTauPage';

const MAX_LINE_LENGTH = 1024 * 1024;

type Message = Record<string, unknown>;

function isRecord(value: unknown): value is Message {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringList(value: unknown): value is string[] {
    return Array.isArray(value) && value.every((item: unknown) => typeof item === 'string');
}

async function* readNdjson(body: ReadableStream<Uint8Array<ArrayBuffer>>): AsyncGenerator<Message, void> {
    const reader = body.pipeThrough(new TextDecoderStream('utf-8', { fatal: true })).getReader();
    let remaining = '';

    try {
        while (true) {
            const { done, value } = await reader.read();

            if (done) {
                if (remaining.length) {
                    throw new Error('Incomplete Tau message');
                }

                return;
            }

            remaining += value;

            let newLineIndex = remaining.indexOf('\n');

            while (newLineIndex !== -1) {
                if (newLineIndex > MAX_LINE_LENGTH) {
                    throw new Error('Tau message is too large');
                }

                const message: unknown = JSON.parse(remaining.slice(0, newLineIndex));

                if (!isRecord(message)) {
                    throw new Error('Invalid Tau message');
                }

                remaining = remaining.slice(newLineIndex + 1);

                yield message;

                newLineIndex = remaining.indexOf('\n');
            }

            if (remaining.length > MAX_LINE_LENGTH) {
                throw new Error('Tau message is too large');
            }
        }
    } finally {
        await reader.cancel().catch(() => undefined);
        reader.releaseLock();
    }
}

export async function readTauProps(response: Response): Promise<Message> {
    const { body } = response;
    const isTauStream = response.ok && body !== null && isTauPage(response);

    if (!isTauStream) {
        await body?.cancel();

        throw new Error(`The backend did not return a Tau stream (HTTP ${response.status})`);
    }

    const messages = readNdjson(body);
    const first = await messages.next();
    const init = first.value;

    const { props: initialProps, pending: pendingKeys } = init ?? {};
    const isValidStreamHeader = init?.type === streamMessageTypeSchema.INIT
        && init.version === STREAM_PROTOCOL_VERSION
        && isRecord(initialProps)
        && isStringList(pendingKeys)
        && new Set(pendingKeys).size === pendingKeys.length;

    if (!isValidStreamHeader) {
        await messages.return(undefined);

        throw new Error('Invalid Tau stream header');
    }

    if (pendingKeys.some((key) => Object.hasOwn(initialProps, key))) {
        await messages.return(undefined);

        throw new Error('Tau stream contains a duplicate property');
    }

    const pending = new Map<string, PromiseWithResolvers<unknown>>();

    for (const key of pendingKeys) {
        const task = Promise.withResolvers<unknown>();
        task.promise.catch(() => undefined);

        pending.set(key, task);
    }

    const props = {
        ...initialProps,
        ...Object.fromEntries(Array.from(pending, ([key, task]) => [key, task.promise])),
    };

    (async () => {
        try {
            for await (const message of messages) {
                if (message.type === streamMessageTypeSchema.END && pending.size === 0) {
                    return;
                }

                const { key } = message;

                if (typeof key !== 'string') {
                    throw new Error('Invalid Tau property key');
                }

                const task = pending.get(key);
                const isExpectedMessage = task !== undefined && (
                    message.type === streamMessageTypeSchema.REJECT
                    || (message.type === streamMessageTypeSchema.RESOLVE && 'value' in message)
                );

                if (!isExpectedMessage) {
                    throw new Error('Unexpected Tau stream message');
                }

                pending.delete(key);

                if (message.type === streamMessageTypeSchema.RESOLVE) {
                    task.resolve(message.value);
                } else {
                    task.reject(new Error('The backend could not load a deferred value'));
                }
            }

            throw new Error('Tau stream ended before the end message');
        } catch (error) {
            for (const task of pending.values()) {
                task.reject(error);
            }
        }
    })();

    return props;
}
