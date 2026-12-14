<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import {
    ActionContext,
    environment,
    type ExtensionContext,
    type ExtensionType,
    type IActionService,
    type IFeedbackService,
  } from 'asyar-sdk/contracts';
  import { t } from '../i18n';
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
      label: t('type_view'),
      description: t('type_view_desc'),
    },
    {
      value: 'result',
      icon: 'filter',
      label: t('type_result'),
      description: t('type_result_desc'),
    },
    {
      value: 'logic',
      icon: 'snippets',
      label: t('type_logic'),
      description: t('type_logic_desc'),
    },
    {
      value: 'theme',
      icon: 'layers',
      label: t('type_theme'),
      description: t('type_theme_desc'),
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
      ? t('error_dot_notation')
      : '',
  );
  let nameError = $derived(
    extName && (extName.length < 2 || extName.length > 50)
      ? t('error_name_length')
      : '',
  );
  let descError = $derived(
    extDesc && (extDesc.length < 10 || extDesc.length > 200)
      ? t('error_desc_length')
      : '',
  );

  onMount(() => {
    void environment.getEnvironment().catch(() => {});
  });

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
    const label = isGenerating ? t('creating_button') : t('create_button');
    const createId = `${extensionId}:create`;
    untrack(() => {
      actions.registerAction({
        id: createId,
        title: label,
        label,
        icon: '✨',
        shortcut: 'Mod+Enter',
        primary: true,
        category: t('category'),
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
      <h1 class="text-page-title">{t('title')}</h1>
      <p class="text-subtitle">{t('subtitle')}</p>
    </div>

    <div class="fields">
      <div class="form-field">
        <span class="field-label">{t('extension_type')}</span>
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
        <span class="field-label">{t('extension_name')}</span>
        <input
          type="text"
          bind:value={extName}
          placeholder={t('placeholder_name')}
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
        <span class="field-label">{t('extension_id')}</span>
        <input
          type="text"
          bind:value={extId}
          placeholder={t('ui.bundle_id_placeholder')}
          autocomplete="off"
          onfocus={handleFocus}
          onblur={handleBlur}
          class="field-input text-mono {idError ? 'error' : ''}"
        />
        {#if idError}
          <span class="field-error">{idError}</span>
        {:else}
          <span class="field-hint">{t('hint_id')}</span>
        {/if}
      </label>

      <label class="form-field">
        <span class="field-label">{t('description')}</span>
        <input
          type="text"
          bind:value={extDesc}
          placeholder={t('placeholder_desc')}
          autocomplete="off"
          onfocus={handleFocus}
          onblur={handleBlur}
          class="field-input {descError ? 'error' : ''}"
        />
        {#if descError}
          <span class="field-error">{descError}</span>
        {:else}
          <span class="field-hint">{t('hint_desc')}</span>
        {/if}
      </label>

      <label class="form-field">
        <span class="field-label">{t('save_location')}</span>
        <div class="location-row">
          <input
            type="text"
            value={finalSaveLocation || saveLocation}
            readonly
            placeholder={t('select_folder')}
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
