import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('preinstalled Snap manifest', () => {
  it('embeds the exact built bundle and a standards-complete Snap manifest', async () => {
    const preinstalled = JSON.parse(
      await readFile(resolve('dist/preinstalled-snap.json'), 'utf8'),
    ) as {
      snapId: string;
      manifest: { manifestVersion: string; source: { shasum: string; location: { npm: { registry: string } } } };
      files: Array<{ path: string; value: string }>;
      removable: boolean;
      hideSnapBranding: boolean;
    };
    const bundle = await readFile(resolve('dist/bundle.cjs'), 'utf8');

    expect(preinstalled.snapId).toBe('npm:@bearnetwork/bnes-pqc-snap');
    expect(preinstalled.manifest.manifestVersion).toBe('0.1');
    expect(preinstalled.manifest.source.location.npm.registry).toBe('https://registry.npmjs.org/');
    expect(preinstalled.manifest.source.shasum).toBe(
      createHash('sha256').update(bundle).digest('base64'),
    );
    expect(preinstalled.files).toEqual([{ path: 'dist/bundle.cjs', value: bundle }]);
    expect(preinstalled.removable).toBe(false);
    expect(preinstalled.hideSnapBranding).toBe(true);
  });
});
