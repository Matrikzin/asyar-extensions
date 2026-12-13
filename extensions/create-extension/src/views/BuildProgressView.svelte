<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import {
    ActionContext,
    type AiBuildJob,
    type ExtensionContext,
    type IActionService,
    type IFeedbackService,
    type ReadyBuilderProviderSummary,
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

  let prompt = $state('');
  let answer = $state('');
  let startError = $state<string | null>(null);
  let isStarting = $state(false);
  let readyProviders = $state<ReadyBuilderProviderSummary[]>([]);
  let selectedProviderId = $state('');

  let job = $state<AiBuildJob | null>(null);
  let startingLabel = $state('Starting…');

  onMount(() => {
    let active = true;

    void extBuilder
      .getBuildState()
      .then((snap) => {
        if (!active) return;
        job = snap.job;
        startingLabel = snap.startingLabel;
      })
      .catch(() => {});

    void extBuilder
      .listReadyProviders()
      .then((res) => {
        if (!active) return;
        readyProviders = res.providers;
        if (!selectedProviderId || !res.providers.some((p) => p.id === selectedProviderId)) {
          selectedProviderId = res.defaultProviderId ?? '';
        }
      })
      .catch(() => {
        if (active) readyProviders = [];
      });

    const unsub = extBuilder.subscribeBuildState((snap) => {
      if (!active) return;
      job = snap.job;
      startingLabel = snap.startingLabel;
    });

    return () => {
      active = false;
      unsub();
    };
  });

  $effect(() => {
    const status = job?.status ?? null;
    const promptEmpty = !prompt.trim();
    const answerEmpty = !answer.trim();
    const starting = isStarting;

    if (
      status === null ||
      (status === 'waiting' && job?.pendingQuestion && job.pendingQuestion.inputKind !== 'confirm')
    ) {
      const isIdle = status === null;
      const actionId = isIdle ? `${extensionId}:start-build` : `${extensionId}:send-answer`;
      const label = isIdle ? 'Build Extension' : 'Send Answer';
      untrack(() => {
        actions.registerAction({
          id: actionId,
          title: label,
          label,
          icon: isIdle ? 'icon:sparkles' : 'icon:arrow-right',
          disabled: isIdle ? promptEmpty || starting : answerEmpty,
          shortcut: 'Mod+Enter',
          primary: true,
          category: 'Developer Tools',
          extensionId,
          context: ActionContext.EXTENSION_VIEW,
          execute: async () => {
            if (isIdle) {
              await onStart();
            } else {
              await onAnswer();
            }
          },
        });
      });
      return () => {
        actions.unregisterAction(actionId);
      };
    }

    if (status === 'working') {
      const cancelId = `${extensionId}:cancel`;
      untrack(() => {
        actions.registerAction({
          id: cancelId,
          title: 'Cancel Build',
          label: 'Cancel Build',
          icon: 'icon:scissors',
          category: 'Developer Tools',
          extensionId,
          context: ActionContext.EXTENSION_VIEW,
          execute: async () => {
            await extBuilder.cancelBuild();
          },
        });
      });
      return () => {
        actions.unregisterAction(cancelId);
      };
    }

    if (status === 'waiting' && job?.pendingQuestion?.inputKind === 'confirm') {
      const yesId = `${extensionId}:confirm-yes`;
      const noId = `${extensionId}:confirm-no`;
      untrack(() => {
        actions.registerAction({
          id: yesId,
          title: 'Yes',
          label: 'Yes',
          icon: 'icon:check',
          shortcut: 'Enter',
          primary: true,
          category: 'Developer Tools',
          extensionId,
          context: ActionContext.EXTENSION_VIEW,
          execute: async () => {
            await onConfirm('yes');
          },
        });
        actions.registerAction({
          id: noId,
          title: 'No',
          label: 'No',
          icon: 'icon:cross',
          category: 'Developer Tools',
          extensionId,
          context: ActionContext.EXTENSION_VIEW,
          execute: async () => {
            await onConfirm('no');
          },
        });
      });
      return () => {
        actions.unregisterAction(yesId);
        actions.unregisterAction(noId);
      };
    }

    if (status === 'done' && job?.result) {
      const resultPath = job.result.path;
      const openEditorId = `${extensionId}:open-editor`;
      const buildAnotherId = `${extensionId}:build-another`;
      const publishId = `${extensionId}:publish`;

      untrack(() => {
        actions.registerAction({
          id: openEditorId,
          title: 'Open in Editor',
          label: 'Open in Editor',
          icon: 'icon:terminal',
          shortcut: 'Mod+O',
          primary: true,
          category: 'Developer Tools',
          extensionId,
          context: ActionContext.EXTENSION_VIEW,
          execute: async () => {
            await extBuilder.openInEditor(resultPath);
          },
        });
        actions.registerAction({
          id: buildAnotherId,
          title: 'Build Another',
          label: 'Build Another',
          icon: 'icon:sparkles',
          category: 'Developer Tools',
          extensionId,
          context: ActionContext.EXTENSION_VIEW,
          execute: async () => {
            await extBuilder.resetBuild();
          },
        });
        actions.registerAction({
          id: publishId,
          title: 'Publish to Store',
          label: 'Publish to Store',
          icon: 'icon:cloud-upload',
          category: 'Developer Tools',
          extensionId,
          context: ActionContext.EXTENSION_VIEW,
          execute: async () => {
            await extBuilder.publishExtension(resultPath);
          },
        });
      });
      return () => {
        actions.unregisterAction(openEditorId);
        actions.unregisterAction(buildAnotherId);
        actions.unregisterAction(publishId);
      };
    }

    if (status === 'failed' && job?.failure) {
      const failedPrompt = job.prompt;
      const retryId = `${extensionId}:retry`;
      const startOverId = `${extensionId}:start-over`;
      untrack(() => {
        actions.registerAction({
          id: retryId,
          title: 'Retry Build',
          label: 'Retry Build',
          icon: 'icon:refresh',
          primary: true,
          category: 'Developer Tools',
          extensionId,
          context: ActionContext.EXTENSION_VIEW,
          execute: async () => {
            await extBuilder.resetBuild();
            await extBuilder.startAiBuild(failedPrompt, selectedProviderId || undefined);
          },
        });
        actions.registerAction({
          id: startOverId,
          title: 'Start Over',
          label: 'Start Over',
          icon: 'icon:trash',
          category: 'Developer Tools',
          extensionId,
          context: ActionContext.EXTENSION_VIEW,
          execute: async () => {
            await extBuilder.resetBuild();
          },
        });
      });
      return () => {
        actions.unregisterAction(retryId);
        actions.unregisterAction(startOverId);
      };
    }

    return () => {};
  });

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

  async function onStart() {
    const trimmed = prompt.trim();
    if (!trimmed || isStarting) return;
    startError = null;
    isStarting = true;
    try {
      const result = await extBuilder.startAiBuild(trimmed, selectedProviderId || undefined);
      if (!result.ok) {
        startError = result.reason ?? 'Build could not start.';
        void feedback.report({
          kind: 'manual',
          severity: 'error',
          retryable: false,
          context: { message: startError },
        });
      }
    } catch (err) {
      startError = err instanceof Error ? err.message : String(err);
      void feedback.report({
        kind: 'manual',
        severity: 'error',
        retryable: false,
        context: { message: startError },
        developerDetail: String(err),
      });
    } finally {
      isStarting = false;
    }
  }

  async function onAnswer() {
    const trimmed = answer.trim();
    if (!trimmed) return;
    await extBuilder.answerQuestion(trimmed);
    answer = '';
  }

  async function onConfirm(value: 'yes' | 'no') {
    await extBuilder.answerQuestion(value);
    answer = '';
  }
</script>

<div class="view-container">
  <div class="form-body custom-scrollbar">
    {#if !job}
      <div class="header">
        <h1 class="text-page-title">Build Extension with AI</h1>
        <p class="text-subtitle">Describe an extension in plain English and AI will build it</p>
      </div>

      <div class="warning-banner">
        AI-generated extensions run locally with the permissions you approve. Review generated code
        before publishing.
      </div>

      <p class="text-caption">
        Tip: Mention APIs, shortcuts, or search behavior you want included.
      </p>

      <div class="fields">
        {#if readyProviders.length > 0}
          <label class="form-field">
            <span class="field-label">AI Provider</span>
            <select
              bind:value={selectedProviderId}
              disabled={isStarting}
              class="field-select"
              onfocus={handleFocus}
              onblur={handleBlur}
            >
              {#each readyProviders as provider (provider.id)}
                <option value={provider.id}>{provider.label}</option>
              {/each}
            </select>
          </label>
        {/if}

        <label class="form-field">
          <span class="field-label">What should the extension do?</span>
          <textarea
            bind:value={prompt}
            placeholder="e.g. A Pomodoro timer with desktop notifications and a status bar countdown..."
            rows={4}
            autocomplete="off"
            onfocus={handleFocus}
            onblur={handleBlur}
            class="field-textarea prompt-textarea"
          ></textarea>
          <span class="field-hint">Press ⌘+Enter to start building</span>
        </label>

        {#if isStarting}
          <div class="starting-status">
            <span class="text-caption animate-pulse">{startingLabel}</span>
          </div>
        {/if}

        {#if startError}
          <div class="inline-error">{startError}</div>
        {/if}
      </div>
    {:else if job.status === 'working'}
      <div class="header">
        <h1 class="text-page-title">Building Extension…</h1>
        <p class="text-subtitle">This can take a minute while dependencies install and tests run</p>
      </div>

      {#if job.steps.length > 0}
        <ol class="step-list" aria-label="Build progress">
          {#each job.steps as step, i}
            <li class="step-item" class:step-latest={i === job.steps.length - 1}>
              <span class="step-label">{step.label}</span>
              {#if step.detail}
                <span class="step-detail">{step.detail}</span>
              {/if}
            </li>
          {/each}
        </ol>
        <p class="text-caption">
          {job.steps.length}
          {job.steps.length === 1 ? 'step' : 'steps'} completed
        </p>
      {:else}
        <p class="text-caption">Starting…</p>
      {/if}
    {:else if job.status === 'waiting' && job.pendingQuestion}
      <div class="header">
        <h1 class="text-page-title">Input Needed</h1>
      </div>

      {#if job.pendingQuestion.inputKind === 'confirm'}
        <p class="confirm-prompt">{job.pendingQuestion.prompt}</p>
        <div class="confirm-actions">
          <button type="button" class="btn" onclick={() => void onConfirm('no')}>No</button>
          <button type="button" class="btn btn-primary" onclick={() => void onConfirm('yes')}>
            Yes
          </button>
        </div>
      {:else}
        <div class="fields">
          <label class="form-field">
            <span class="field-label">{job.pendingQuestion.prompt}</span>
            {#if job.pendingQuestion.inputKind === 'secret'}
              <input
                type="password"
                bind:value={answer}
                placeholder={job.pendingQuestion.placeholder ?? ''}
                autocomplete="off"
                onfocus={handleFocus}
                onblur={handleBlur}
                class="field-input text-mono"
              />
            {:else}
              <input
                type="text"
                bind:value={answer}
                placeholder={job.pendingQuestion.placeholder ?? ''}
                autocomplete="off"
                onfocus={handleFocus}
                onblur={handleBlur}
                class="field-input text-mono"
              />
            {/if}
          </label>
        </div>
      {/if}
    {:else if job.status === 'done' && job.result}
      <div class="header">
        <h1 class="text-page-title">Extension Ready</h1>
        <p class="text-subtitle">Your new extension has been built and registered in Asyar</p>
      </div>

      <div class="result-card">
        <div class="result-row">
          <span class="result-label">Extension ID</span>
          <code class="result-value text-mono">{job.result.extensionId}</code>
        </div>
        <div class="result-divider"></div>
        <div class="result-row">
          <span class="result-label">Smoke Test</span>
          <span class="result-value">{job.result.smokeSummary}</span>
        </div>
      </div>

      <p class="text-caption">
        Press <kbd class="kbd">⌘K</kbd> to open in editor, build another, or publish to the store.
      </p>
    {:else if job.status === 'failed' && job.failure}
      <div class="header">
        <h1 class="text-page-title">Build Failed</h1>
        <p class="text-subtitle">
          <span class="text-mono">{job.failure.step}</span>: {job.failure.error}
        </p>
      </div>

      {#if job.failure.log}
        <div class="log-section">
          <span class="section-header">Build Log</span>
          <pre class="build-log custom-scrollbar">{job.failure.log}</pre>
        </div>
      {/if}

      <p class="text-caption">
        Press <kbd class="kbd">⌘K</kbd> to retry the build or start over.
      </p>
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

  .text-caption {
    margin: 0;
    font-size: var(--font-size-xs);
    color: var(--text-tertiary);
  }

  .text-mono {
    font-family: var(--font-mono);
  }

  .warning-banner {
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-sm);
    background: color-mix(in srgb, var(--accent-warning, #f59e0b) 12%, transparent);
    border: 1px solid color-mix(in srgb, var(--accent-warning, #f59e0b) 35%, transparent);
    color: var(--text-primary);
    font-size: var(--font-size-xs);
    line-height: 1.5;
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

  .field-hint {
    font-size: var(--font-size-xs);
    color: var(--text-tertiary);
  }

  .field-input,
  .field-select,
  .field-textarea {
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
  }

  .field-input:focus,
  .field-select:focus,
  .field-textarea:focus {
    border-color: var(--accent-primary);
  }

  .prompt-textarea {
    resize: vertical;
    min-height: 96px;
  }

  .confirm-prompt {
    font-size: var(--font-size-md);
    color: var(--text-primary);
    line-height: 1.5;
    margin: 0;
  }

  .confirm-actions {
    display: flex;
    gap: var(--space-3);
  }

  .btn {
    padding: var(--space-2) var(--space-4);
    border-radius: var(--radius-sm);
    border: 1px solid var(--border-color);
    background: var(--bg-secondary);
    color: var(--text-primary);
    font-size: var(--font-size-sm);
    cursor: default;
  }

  .btn-primary {
    background: var(--accent-primary);
    border-color: var(--accent-primary);
    color: #fff;
  }

  .starting-status {
    display: flex;
    align-items: center;
    color: var(--text-secondary);
  }

  .inline-error {
    font-size: var(--font-size-sm);
    color: var(--accent-danger);
    background: color-mix(in srgb, var(--accent-danger) 10%, transparent);
    border-radius: var(--radius-sm);
    padding: var(--space-3) var(--space-4);
  }

  .step-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .step-item {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-sm);
    background: var(--bg-secondary);
    border-left: 2px solid var(--separator);
    opacity: 0.7;
    transition: opacity var(--transition-fast);
  }

  .step-item.step-latest {
    opacity: 1;
    border-left-color: var(--accent-primary);
    background: var(--bg-selected);
  }

  .step-label {
    font-size: var(--font-size-sm);
    font-weight: 500;
    color: var(--text-primary);
  }

  .step-detail {
    font-size: var(--font-size-xs);
    color: var(--text-tertiary);
  }

  .result-card {
    display: flex;
    flex-direction: column;
    border-radius: var(--radius-md);
    border: 1px solid var(--border-color);
    overflow: hidden;
  }

  .result-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    padding: var(--space-4) var(--space-5);
  }

  .result-label {
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
    font-weight: 500;
    flex-shrink: 0;
  }

  .result-value {
    font-size: var(--font-size-sm);
    color: var(--text-primary);
    text-align: right;
    overflow-wrap: anywhere;
  }

  .result-divider {
    height: 1px;
    background: var(--separator);
  }

  .log-section {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  .section-header {
    font-size: var(--font-size-xs);
    font-weight: 600;
    color: var(--text-secondary);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  .build-log {
    font-family: var(--font-mono);
    font-size: var(--font-size-xs);
    line-height: 1.6;
    color: var(--text-secondary);
    background: var(--bg-secondary);
    border-radius: var(--radius-sm);
    padding: var(--space-4) var(--space-5);
    margin: 0;
    max-height: 200px;
    overflow-y: auto;
    white-space: pre-wrap;
    word-break: break-all;
  }

  .kbd {
    display: inline-block;
    padding: 1px 5px;
    border-radius: 4px;
    border: 1px solid var(--border-color);
    background: var(--bg-secondary);
    font-family: var(--font-mono);
    font-size: 11px;
    color: var(--text-primary);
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
