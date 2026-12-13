import { describe, it, expect, vi } from 'vitest';

vi.mock('asyar-sdk/worker', () => {
  const noop = () => {};
  return {
    ExtensionContext: class {
      setExtensionId = noop;
      getService = () => ({ info: noop, warn: noop, error: noop, debug: noop });
    },
    extensionBridge: {
      registerManifest: noop,
      registerExtensionImplementation: noop,
    },
  };
});

import { CreateExtensionWorker } from './worker';
import manifest from '../manifest.json';

describe('CreateExtensionWorker', () => {
  it('routes all 3 commands to their respective view components', async () => {
    const worker = new CreateExtensionWorker();

    expect(await worker.executeCommand('open')).toEqual({
      type: 'view',
      viewPath: `${manifest.id}/DefaultView`,
    });
    expect(await worker.executeCommand('build-with-ai')).toEqual({
      type: 'view',
      viewPath: `${manifest.id}/BuildProgressView`,
    });
    expect(await worker.executeCommand('my-extensions')).toEqual({
      type: 'view',
      viewPath: `${manifest.id}/CreatedExtensionsView`,
    });
  });

  it('throws on unknown command', async () => {
    const worker = new CreateExtensionWorker();
    await expect(worker.executeCommand('nope')).rejects.toThrow('Unknown command: nope');
  });

  it('returns empty root search results while keeping searchable enabled', async () => {
    const worker = new CreateExtensionWorker();
    expect(await worker.search('anything')).toEqual([]);
  });
});
