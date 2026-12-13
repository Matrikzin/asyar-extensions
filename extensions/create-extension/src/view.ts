import 'asyar-sdk/tokens.css';
import { mount } from 'svelte';
import { ExtensionContext, registerIconElement } from 'asyar-sdk/view';
import type { IExtBuilderService, IExtensionManager } from 'asyar-sdk/contracts';
import manifest from '../manifest.json';
import { setExtBuilderServices } from './extBuilderState';
import DefaultView from './views/DefaultView.svelte';
import BuildProgressView from './views/BuildProgressView.svelte';
import CreatedExtensionsView from './views/CreatedExtensionsView.svelte';

const context = new ExtensionContext();
context.setExtensionId(manifest.id);
registerIconElement();

setExtBuilderServices(
  context.getService<IExtBuilderService>('extBuilder'),
  context.getService<IExtensionManager>('extensions'),
);

const viewName = new URLSearchParams(window.location.search).get('view') || 'DefaultView';

window.parent.postMessage(
  { type: 'asyar:extension:loaded', extensionId: manifest.id, role: 'view' },
  '*',
);

const target = document.getElementById('app')!;

if (viewName === 'BuildProgressView') {
  mount(BuildProgressView, {
    target,
    props: { context, extensionId: manifest.id },
  });
} else if (viewName === 'CreatedExtensionsView') {
  mount(CreatedExtensionsView, {
    target,
    props: { context, extensionId: manifest.id },
  });
} else {
  mount(DefaultView, {
    target,
    props: { context, extensionId: manifest.id },
  });
}
