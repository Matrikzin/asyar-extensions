<script lang="ts">
  import { untrack } from 'svelte';
  import {
    ActionContext,
    type ExtensionContext,
    type ExtensionType,
    type IActionService,
    type IFeedbackService,
  } from 'asyar-sdk/contracts';
  import { getExtBuilderService } from '../extBuilderState';

  interface Props {
    context: ExtensionContext;
    extensionId: string;
  }

  let { context, extensionId }: Props = $props();
  const extBuilder = getExtBuilderService();
  const actions = untrack(() => context.getService<IActionService>('actions'));
  const feedback = untrack(() => context.getService<IFeedbackService>('feedback'));

  const typeOptions: { value: ExtensionType; label: string; icon: string; description: string }[] = [
    {
      value: 'view',
      icon: 'image',
      label: 'Custom View',
      description: 'Interactive UI component rendered inside Asyar',
    },
    {
      value: 'result',
      icon: 'filter',
      label: 'Searchable Results',
      description: 'Return search items with a detail view',
    },
    {
      value: 'logic',
      icon: 'snippets',
      label: 'Background Command',
      description: 'Headless worker command or background script',
    },
    {
      value: 'theme',
      icon: 'layers',
      label: 'Theme',
      description: 'Custom color palette and visual theme',
    },
  ];

  let extType = $state<ExtensionType>('view');
  let extName = $state('');
  let extId = $state('');
  let extDesc = $state('');
  let saveLocation = $state('');
  let finalSaveLocation = $derived(saveLocation && extId ? `${saveLocation}/${extId}` : '');

  let isBrowsing = $state(false);
  let isGenerating = $state(false);
  let generateStatus = $state('');

  let idError = $derived(
    extId && !/^[a-z][a-z0-9\-]*(\.[a-z][a-z0-9\-]*)+$/.test(extId)
      ? 'Use reverse dot notation (e.g. com.author.my-extension)'
      : '',
  );
  let nameError = $derived(
    extName && (extName.length < 2 || extName.length > 50)
      ? 'Name must be between 2 and 50 characters'
      : '',
  );
  let descError = $derived(
    extDesc && (extDesc.length < 10 || extDesc.length > 200)
      ? 'Description must be between 10 and 200 characters'
      : '',
  );

  let isValidForm = $derived(
    Boolean(
      !idError &&
        !nameError &&
        !descError &&
        extName &&
        extId &&
        finalSaveLocation &&
        (!extDesc || extDesc.length >= 10),
    ),
  );

  async function handleBrowse() {
    if (isBrowsing) return;
    isBrowsing = true;
    try {
      const selectedPath = await extBuilder.pickDirectory();
      if (selectedPath) {
        saveLocation = selectedPath;
      }
    } catch (e) {
      void feedback.report({
        kind: 'manual',
        severity: 'error',
        retryable: false,
        context: {
          message: `Failed to open folder picker: ${e instanceof Error ? e.message : String(e)}`,
        },
        developerDetail: String(e),
      });
    } finally {
      isBrowsing = false;
    }
  }

  async function handleCreate() {
    if (!isValidForm || isGenerating) return;
    isGenerating = true;
    generateStatus = 'Initializing extension scaffold...';

    const unsubProgress = extBuilder.onScaffoldProgress((status) => {
      generateStatus = status;
    });

    try {
      await extBuilder.scaffold({
        name: extName,
        id: extId,
        description: extDesc || 'A custom Asyar extension',
        location: finalSaveLocation,
        extensionType: extType,
      });
      isGenerating = false;
      generateStatus = '';
      void feedback.report({
        kind: 'manual',
        severity: 'success',
        retryable: false,
        context: { message: 'Extension generated successfully!' },
      });
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e);
      isGenerating = false;
      generateStatus = '';
      void feedback.report({
        kind: 'manual',
        severity: 'error',
        retryable: false,
        context: { message: `Failed to scaffold extension: ${message}` },
        developerDetail: String(e),
      });
    } finally {
      unsubProgress();
    }
  }

  function handleFocus() {
    window.parent?.postMessage(
      { type: 'asyar:extension:input-focus', focused: true },
      '*',
    );
  }

  function handleBlur() {
    window.parent?.postMessage(
      { type: 'asyar:extension:input-focus', focused: false },
      '*',
    );
  }

  $effect(() => {
    const busy = isBrowsing;
    const browseId = `${extensionId}:browse`;
    untrack(() => {
      actions.registerAction({
        id: browseId,
        title: 'Browse',
        label: 'Browse',
        icon: '📁',
        shortcut: 'Mod+O',
        category: 'Developer Tools',
        extensionId,
        context: ActionContext.EXTENSION_VIEW,
        disabled: busy,
        execute: () => void handleBrowse(),
      });
    });
    return () => {
      actions.unregisterAction(browseId);
    };
  });

  $effect(() => {
    const disabled = !isValidForm || isGenerating;
    const label = isGenerating ? 'Creating Extension...' : 'Create Extension';
    const createId = `${extensionId}:create`;
    untrack(() => {
      actions.registerAction({
        id: createId,
        title: label,
        label,
        icon: '✨',
        shortcut: 'Mod+Enter',
        primary: true,
        category: 'Developer Tools',
        extensionId,
        context: ActionContext.EXTENSION_VIEW,
        disabled,
        execute: () => void handleCreate(),
      });
    });
    return () => {
      actions.unregisterAction(createId);
    };
  });
</script>

<div class="view-container">
  <div class="form-body custom-scrollbar">
    <div class="header">
      <h1 class="text-page-title">Create Extension</h1>
      <p class="text-subtitle">Scaffold a new Asyar extension ready for local development</p>
    </div>

    <div class="fields">
      <div class="form-field">
        <span class="field-label">Extension Type</span>
        <div class="type-grid">
          {#each typeOptions as opt}
            <label class="type-card" class:selected={extType === opt.value}>
              <input
                type="radio"
                name="ext-type"
                value={opt.value}
                checked={extType === opt.value}
                onchange={() => {
                  extType = opt.value;
                }}
                onfocus={handleFocus}
                onblur={handleBlur}
                class="sr-only"
              />
              <asyar-icon name="icon:{opt.icon}" size={18} class="type-icon"></asyar-icon>
              <div class="type-info">
                <span class="type-label">{opt.label}</span>
                <span class="type-desc">{opt.description}</span>
              </div>
            </label>
          {/each}
        </div>
      </div>

      <label class="form-field">
        <span class="field-label">Extension Name</span>
        <input
          type="text"
          bind:value={extName}
          placeholder="My Awesome Extension"
          autocomplete="off"
          onfocus={handleFocus}
          onblur={handleBlur}
          class="field-input {nameError ? 'error' : ''}"
        />
        {#if nameError}
          <span class="field-error">{nameError}</span>
        {/if}
      </label>

      <label class="form-field">
        <span class="field-label">Extension ID</span>
        <input
          type="text"
          bind:value={extId}
          placeholder="com.author.my-extension"
          autocomplete="off"
          onfocus={handleFocus}
          onblur={handleBlur}
          class="field-input text-mono {idError ? 'error' : ''}"
        />
        {#if idError}
          <span class="field-error">{idError}</span>
        {:else}
          <span class="field-hint">Unique reverse-domain identifier</span>
        {/if}
      </label>

      <label class="form-field">
        <span class="field-label">Description</span>
        <input
          type="text"
          bind:value={extDesc}
          placeholder="What does this extension do?"
          autocomplete="off"
          onfocus={handleFocus}
          onblur={handleBlur}
          class="field-input {descError ? 'error' : ''}"
        />
        {#if descError}
          <span class="field-error">{descError}</span>
        {:else}
          <span class="field-hint">Optional short summary (at least 10 characters if provided)</span>
        {/if}
      </label>

      <label class="form-field">
        <span class="field-label">Save Location</span>
        <div class="location-row">
          <input
            type="text"
            value={finalSaveLocation || saveLocation}
            readonly
            placeholder="Select a destination folder..."
            onclick={handleBrowse}
            onkeydown={(e) => {
              if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault();
                void handleBrowse();
              }
            }}
            onfocus={handleFocus}
            onblur={handleBlur}
            class="field-input text-mono location-input"
          />
        </div>
      </label>

      {#if generateStatus}
        <p class="status-text">
          {#if isGenerating}
            <span class="animate-pulse">{generateStatus}</span>
          {:else}
            {generateStatus}
          {/if}
        </p>
      {/if}
    </div>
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
    padding: var(--space-7) var(--space-7) var(--space-5);
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
  }

  .header {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  .text-page-title {
    margin: 0;
    font-size: var(--font-size-xl);
    font-weight: 600;
    color: var(--text-primary);
  }

  .text-subtitle {
    margin: 0;
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
  }

  .fields {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
  }

  .form-field {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .field-label {
    font-size: var(--font-size-sm);
    font-weight: 500;
    color: var(--text-primary);
  }

  .field-input {
    width: 100%;
    box-sizing: border-box;
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-sm);
    border: 1px solid var(--border-color);
    background: var(--bg-secondary);
    color: var(--text-primary);
    font-size: var(--font-size-sm);
    font-family: inherit;
    outline: none;
    transition: border-color var(--transition-fast);
  }

  .field-input:focus {
    border-color: var(--accent-primary);
  }

  .field-input.error {
    border-color: var(--accent-danger);
  }

  .text-mono {
    font-family: var(--font-mono);
  }

  .field-hint {
    font-size: var(--font-size-xs);
    color: var(--text-tertiary);
  }

  .field-error {
    font-size: var(--font-size-xs);
    color: var(--accent-danger);
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
  }

  .type-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-3);
  }

  .type-card {
    display: flex;
    align-items: flex-start;
    gap: var(--space-4);
    padding: var(--space-4);
    border-radius: var(--radius-md);
    border: 2px solid var(--border-color);
    cursor: default;
    transition:
      border-color var(--transition-fast),
      background var(--transition-fast);
  }

  .type-card:hover {
    border-color: var(--accent-primary);
    background: var(--bg-hover);
  }

  .type-card.selected {
    border-color: var(--accent-primary);
    background: var(--bg-selected);
  }

  .type-info {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  .type-label {
    font-size: var(--font-size-sm);
    font-weight: 600;
    color: var(--text-primary);
    line-height: 1.2;
  }

  .type-desc {
    font-size: var(--font-size-xs);
    color: var(--text-tertiary);
    line-height: 1.4;
  }

  .location-row {
    display: flex;
    gap: var(--space-3);
  }

  .location-input {
    flex: 1;
    opacity: 0.85;
    cursor: default;
  }

  .status-text {
    font-size: var(--font-size-sm);
    color: var(--text-tertiary);
    margin: 0;
  }

  @keyframes pulse {
    0%,
    100% {
      opacity: 1;
    }
    50% {
      opacity: 0.5;
    }
  }

  .animate-pulse {
    animation: pulse 1.5s cubic-bezier(0.4, 0, 0.6, 1) infinite;
  }
</style>
