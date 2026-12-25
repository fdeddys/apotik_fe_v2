'use strict';

const fs = require('fs');
const path = require('path');

const rawEndpoint = (process.env.API_ENDPOINT || '').trim();
if (!rawEndpoint) {
  console.log('[set-cloud-env] API_ENDPOINT tidak diset, menggunakan nilai default di environment.cloud.ts');
  process.exit(0);
}

const normalizedEndpoint = rawEndpoint.endsWith('/') ? rawEndpoint : `${rawEndpoint}/`;
const targetPath = path.join(__dirname, '..', 'src', 'environments', 'environment.cloud.ts');

const content = `import { AppEnvironment } from './environment.model';

export const environment: AppEnvironment = {
  production: true,
  environmentName: 'cloud',
  apiEndpoint: '${normalizedEndpoint.replace(/'/g, "\\'")}',
};
`;

fs.writeFileSync(targetPath, content, 'utf8');
console.log(`[set-cloud-env] environment.cloud.ts diupdate -> ${normalizedEndpoint}`);
