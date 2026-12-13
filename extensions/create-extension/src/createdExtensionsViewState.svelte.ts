import type { CreatedExtensionInfo, IExtBuilderService } from 'asyar-sdk/contracts';
import { getExtBuilderService } from './extBuilderState';

export class CreatedExtensionsViewState {
  items = $state<CreatedExtensionInfo[]>([]);
  searchQuery = $state('');
  selectedIndex = $state(0);
  loadError = $state<string | null>(null);

  constructor(private readonly serviceResolver: () => IExtBuilderService = getExtBuilderService) {}

  get selectedItem(): CreatedExtensionInfo | null {
    return this.items[this.selectedIndex] ?? null;
  }

  async load(): Promise<void> {
    this.loadError = null;
    try {
      this.items = await this.serviceResolver().listCreatedExtensions();
      if (this.selectedIndex >= this.items.length) {
        this.selectedIndex = 0;
      }
    } catch (err) {
      this.items = [];
      this.selectedIndex = 0;
      this.loadError = `Failed to list extensions: ${String(err)}`;
    }
  }

  filtered(): CreatedExtensionInfo[] {
    return this.items;
  }

  async setSearch(q: string): Promise<void> {
    this.searchQuery = q;
    this.loadError = null;
    try {
      this.items = await this.serviceResolver().searchCreatedExtensions(q);
    } catch (err) {
      this.items = [];
      this.loadError = `Search failed: ${String(err)}`;
    }
    this.selectedIndex = 0;
  }

  moveSelection(dir: 'up' | 'down'): void {
    if (this.items.length === 0) {
      this.selectedIndex = 0;
      return;
    }
    if (dir === 'up') {
      this.selectedIndex = this.selectedIndex <= 0 ? this.items.length - 1 : this.selectedIndex - 1;
    } else {
      this.selectedIndex = this.selectedIndex >= this.items.length - 1 ? 0 : this.selectedIndex + 1;
    }
  }

  reset(): void {
    this.items = [];
    this.searchQuery = '';
    this.selectedIndex = 0;
    this.loadError = null;
  }
}

export const createdExtensionsViewState = new CreatedExtensionsViewState();
