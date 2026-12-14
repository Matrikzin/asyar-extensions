<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import {
    ActionContext,
    environment,
    type IActionService,
    type IFeedbackService,
  } from 'asyar-sdk/contracts';
  import { onKey, onSearch, type ExtensionContext } from 'asyar-sdk/view';
  import { t } from '../i18n';
  import { createdExtensionsViewState } from '../createdExtensionsViewState.svelte';
  import { getExtBuilderService, getExtensionManager } from '../extBuilderState';

  interface Props {
    context: ExtensionContext;
    extensionId: string;
  }

  let { context, extensionId }: Props = $props();
  const extBuilder = getExtBuilderService();
  const extensionManager = getExtensionManager();
  const actions = untrack(() => context.getService<IActionService>('actions'));
  const feedback = untrack(() => context.getService<IFeedbackService>('feedback'));

  const items = $derived(createdExtensionsViewState.filtered());
  const selectedIndex = $derived(createdExtensionsViewState.selectedIndex);

  onMount(() => {
    void environment.getEnvironment().catch(() => {});
    void createdExtensionsViewState.load();
    void extensionManager.setActiveViewActionLabel('Open');

    const unsubSearch = onSearch((query) => {
      void createdExtensionsViewState.setSearch(query);
    });

    const unsubKey = onKey((e) => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        createdExtensionsViewState.moveSelection(e.key === 'ArrowUp' ? 'up' : 'down');
      }
    });

    const handleKeydown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        createdExtensionsViewState.moveSelection(e.key === 'ArrowUp' ? 'up' : 'down');
      }
    };
    window.addEventListener('keydown', handleKeydown);

    return () => {
      unsubSearch();
      unsubKey();
      window.removeEventListener('keydown', handleKeydown);
      void extensionManager.setActiveViewActionLabel(null);
      createdExtensionsViewState.reset();
    };
  });

  $effect(() => {
    const err = createdExtensionsViewState.loadError;
    if (!err) return;
    void feedback.report({
      kind: 'manual',
      severity: 'warning',
      retryable: false,
      context: { message: err },
    });
  });

  $effect(() => {
    const selected = createdExtensionsViewState.selectedItem;
    const openEditorId = `${extensionId}:open-editor`;
    const publishId = `${extensionId}:publish`;

    untrack(() => {
      actions.registerAction({
        id: openEditorId,
        title: t('act.open_editor'),
        label: t('act.open_editor'),
        icon: 'icon:terminal',
        shortcut: 'Enter',
        primary: true,
        category: t('category'),
        extensionId,
        context: ActionContext.EXTENSION_VIEW,
        disabled: !selected,
        execute: async () => {
          const s = createdExtensionsViewState.selectedItem;
          if (s) await extBuilder.openInEditor(s.path);
        },
      });

      actions.registerAction({
        id: publishId,
        title: t('act.publish'),
        label: t('act.publish'),
        icon: 'icon:cloud-upload',
        category: t('category'),
        extensionId,
        context: ActionContext.EXTENSION_VIEW,
        disabled: !selected,
        execute: async () => {
          const s = createdExtensionsViewState.selectedItem;
          if (s) await extBuilder.publishExtension(s.path);
        },
      });
    });

    return () => {
      actions.unregisterAction(openEditorId);
      actions.unregisterAction(publishId);
    };
  });
</script>

<div class="view-container">
  <div class="form-body custom-scrollbar">
    {#if createdExtensionsViewState.loadError}
      <div class="empty-state">
        <p class="empty-title">Could not load extensions</p>
        <p class="empty-desc">{createdExtensionsViewState.loadError}</p>
      </div>
    {:else if items.length === 0}
      <div class="empty-state">
        <p class="empty-title">{t('no_extensions')}</p>
        <p class="empty-desc">
          {t('no_extensions_description')}
        </p>
      </div>
    {:else}
      {#each items as ext, i (ext.path)}
        <button
          type="button"
          class="list-item"
          class:selected={i === selectedIndex}
          onclick={() => {
            createdExtensionsViewState.selectedIndex = i;
          }}
          ondblclick={() => {
            void extBuilder.openInEditor(ext.path);
          }}
        >
          <div class="item-main">
            <span class="item-title">{ext.name}</span>
            {#if ext.description}
              <span class="item-subtitle">{ext.description}</span>
            {/if}
          </div>
          <div class="item-trailing">
            <span class="text-caption">v{ext.version}</span>
            <span class="text-caption text-mono">{ext.id}</span>
          </div>
        </button>
      {/each}
    {/if}
  </div>
</div>

<style>
  .view-container {
    display: flex;
    flex-direction: column;
    height: 100%;
    overflow: hidden;
    background: transparent;
  }

  .form-body {
    flex: 1;
    overflow-y: auto;
    padding: var(--space-3);
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  .empty-state {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    padding: var(--space-8);
    gap: var(--space-2);
  }

  .empty-title {
    margin: 0;
    font-size: var(--font-size-md);
    font-weight: 600;
    color: var(--text-primary);
  }

  .empty-desc {
    margin: 0;
    font-size: var(--font-size-sm);
    color: var(--text-tertiary);
    max-width: 360px;
  }

  .list-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    width: 100%;
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-sm);
    border: none;
    background: transparent;
    color: inherit;
    text-align: left;
    cursor: default;
    transition: background var(--transition-fast);
  }

  .list-item:hover {
    background: var(--bg-hover);
  }

  .list-item.selected {
    background: var(--bg-selected);
  }

  .item-main {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .item-title {
    font-size: var(--font-size-sm);
    font-weight: 500;
    color: var(--text-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .item-subtitle {
    font-size: var(--font-size-xs);
    color: var(--text-tertiary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .item-trailing {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    flex-shrink: 0;
  }

  .text-caption {
    font-size: var(--font-size-xs);
    color: var(--text-tertiary);
  }

  .text-mono {
    font-family: var(--font-mono);
  }
</style>
