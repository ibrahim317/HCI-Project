import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { stringify } from 'yaml';
import { buildCollectionSpec, buildMasterSpec, COLLECTION_NAMES } from './collections';

export function generateOpenApiFiles(outDir = resolve('openapi')): string[] {
  const collectionsDir = resolve(outDir, 'collections');
  mkdirSync(collectionsDir, { recursive: true });

  const written: string[] = [];

  const masterPath = resolve(outDir, 'openapi.yaml');
  writeFileSync(masterPath, stringify(buildMasterSpec(), { lineWidth: 120 }), 'utf8');
  written.push(masterPath);

  for (const name of COLLECTION_NAMES) {
    const filePath = resolve(collectionsDir, `${name}.openapi.yaml`);
    writeFileSync(filePath, stringify(buildCollectionSpec(name), { lineWidth: 120 }), 'utf8');
    written.push(filePath);
  }

  return written;
}

const isCli = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isCli) {
  const files = generateOpenApiFiles();
  for (const f of files) {
    console.log(`Generated ${f}`);
  }
}
