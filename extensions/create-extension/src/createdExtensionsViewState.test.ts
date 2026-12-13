import { describe, it, expect, vi } from 'vitest';
import { CreatedExtensionsViewState } from './createdExtensionsViewState.svelte';
import type { IExtBuilderService } from 'asyar-sdk/contracts';

function makeService(overrides: Partial<IExtBuilderService> = {}): IExtBuilderService {
  return {
    listCreatedExtensions: vi.fn().mockResolvedValue([
      {
        id: 'com.example.one',
        name: 'One',
        version: '1.0.0',
        description: 'First',
        path: '/tmp/one',
      },
      {
        id: 'com.example.two',
        name: 'Two',
        version: '1.0.0',
        description: 'Second',
        path: '/tmp/two',
      },
    ]),
    searchCreatedExtensions: vi.fn().mockResolvedValue([
      {
        id: 'com.example.two',
        name: 'Two',
        version: '1.0.0',
        description: 'Second',
        path: '/tmp/two',
      },
    ]),
    ...overrides,
  } as unknown as IExtBuilderService;
}

describe('CreatedExtensionsViewState', () => {
  it('loads items and selects the first by default', async () => {
    const svc = makeService();
    const state = new CreatedExtensionsViewState(() => svc);
    await state.load();
    expect(state.items).toHaveLength(2);
    expect(state.selectedItem?.id).toBe('com.example.one');
  });

  it('wraps selection on moveSelection up and down', async () => {
    const svc = makeService();
    const state = new CreatedExtensionsViewState(() => svc);
    await state.load();

    state.moveSelection('down');
    expect(state.selectedIndex).toBe(1);
    expect(state.selectedItem?.id).toBe('com.example.two');

    state.moveSelection('down');
    expect(state.selectedIndex).toBe(0);

    state.moveSelection('up');
    expect(state.selectedIndex).toBe(1);
  });

  it('delegates search to searchCreatedExtensions and resets selection', async () => {
    const svc = makeService();
    const state = new CreatedExtensionsViewState(() => svc);
    await state.load();
    state.moveSelection('down');

    await state.setSearch('two');
    expect(svc.searchCreatedExtensions).toHaveBeenCalledWith('two');
    expect(state.items).toHaveLength(1);
    expect(state.selectedIndex).toBe(0);
  });
});
