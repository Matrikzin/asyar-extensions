import { ExtensionContext as WorkerExtensionContext, extensionBridge } from 'asyar-sdk/worker';
import type {
  CommandExecuteArgs,
  Extension,
  ExtensionContext,
  ExtensionResult,
  ILogService,
} from 'asyar-sdk/contracts';
import manifest from '../manifest.json';

const extensionId = manifest.id;

const workerContext = new WorkerExtensionContext();
workerContext.setExtensionId(extensionId);

const log = workerContext.getService<ILogService>('log');

const VIEW_FOR_COMMAND: Record<string, string> = {
  open: 'DefaultView',
  'build-with-ai': 'BuildProgressView',
  'my-extensions': 'CreatedExtensionsView',
};

export class CreateExtensionWorker implements Extension {
  onUnload = (): void => {};

  async initialize(_ctx: ExtensionContext): Promise<void> {}

  async activate(): Promise<void> {
    log.info('Developer Tools Tier 2 worker activated');
  }

  async deactivate(): Promise<void> {
    log.info('Developer Tools Tier 2 worker deactivated');
  }

  async search(_query: string): Promise<ExtensionResult[]> {
    return [];
  }

  async executeCommand(commandId: string, _args?: CommandExecuteArgs): Promise<unknown> {
    const component = VIEW_FOR_COMMAND[commandId];
    if (!component) {
      throw new Error(`Unknown command: ${commandId}`);
    }
    return { type: 'view', viewPath: `${extensionId}/${component}` };
  }
}

const createExtensionWorker = new CreateExtensionWorker();

extensionBridge.registerManifest(
  manifest as Parameters<typeof extensionBridge.registerManifest>[0],
);
extensionBridge.registerExtensionImplementation(extensionId, createExtensionWorker);

void createExtensionWorker.activate();
