import { defineConfig } from 'vite';

export default defineConfig({
    build: {
        target: 'es2024',
        minify: false,
        lib: {
            entry: {
                'pageProps/hooks/index': 'src/pageProps/hooks/index.ts',
                'pageProps/loadTauProps': 'src/pageProps/loadTauProps.ts',
                'routing/rootRoute': 'src/routing/rootRoute.tsx',
                'server/serverEntry': 'src/server/serverEntry.ts',
                'vite/tauStart': 'src/vite/tauStart.ts',
            },
            formats: ['es'],
        },
        rolldownOptions: {
            external: [/^node:/, /^@tanstack\//, /^react(?:\/|$)/, '@vitejs/plugin-react', 'vite'],
            plugins: [{
                name: 'tau:preserve-vite-env',
                options: {
                    order: 'post',
                    handler({ transform }) {
                        const defines = transform?.define;

                        if (defines) {
                            for (const key of Object.keys(defines)) {
                                if (key === 'import.meta.env' || key.startsWith('import.meta.env.')) {
                                    delete defines[key];
                                }
                            }
                        }
                    },
                },
            }],
        },
    },
});
