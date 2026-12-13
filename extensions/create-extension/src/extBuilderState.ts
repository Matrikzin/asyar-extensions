import type { IExtBuilderService, IExtensionManager } from 'asyar-sdk/contracts';

let extBuilderService: IExtBuilderService | null = null;
let extensionManager: IExtensionManager | null = null;

export function setExtBuilderServices(
  builder: IExtBuilderService,
  extensions: IExtensionManager,
): void {
  extBuilderService = builder;
  extensionManager = extensions;
}

export function getExtBuilderService(): IExtBuilderService {
  if (!extBuilderService) {
    throw new Error('ExtBuilderService not initialized');
  }
  return extBuilderService;
}

export function getExtensionManager(): IExtensionManager {
  if (!extensionManager) {
    throw new Error('ExtensionManager not initialized');
  }
  return extensionManager;
}
