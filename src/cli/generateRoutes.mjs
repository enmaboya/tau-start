#!/usr/bin/env node

import { resolveConfig } from 'vite';

await resolveConfig({}, 'build', 'production', 'production');
