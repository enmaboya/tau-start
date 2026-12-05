import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import ts from 'typescript';

for (const directory of process.argv.slice(2)) {
    for (const file of ts.sys.readDirectory(directory, ['.d.ts'])) {
        const original = readFileSync(file, 'utf8');
        const { importedFiles } = ts.preProcessFile(original, true, true);
        let content = original;

        for (const { fileName, pos, end } of importedFiles.reverse()) {
            if (!fileName.startsWith('./') && !fileName.startsWith('../')) {
                continue;
            }

            const candidates = [`${fileName}.js`, `${fileName}/index.js`];
            const resolvedImport = candidates.find((candidate) =>
                existsSync(resolve(dirname(file), candidate.replace(/\.js$/, '.d.ts'))),
            );

            if (resolvedImport) {
                content = `${content.slice(0, pos + 1)}${resolvedImport}${content.slice(end + 1)}`;
            }
        }

        if (content !== original) {
            writeFileSync(file, content);
        }
    }
}
