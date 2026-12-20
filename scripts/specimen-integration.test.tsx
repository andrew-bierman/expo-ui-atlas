import './test-support/native-bridge';
import { afterEach, describe, expect, test } from 'bun:test';
import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import {
  resetBridgeState,
  setMockPlatform,
  setMockSearchParams,
} from './test-support/native-bridge';

const { CatalogEntryId, CatalogPlatform, catalogForPlatform } = await import(
  '../src/entities/catalog-entry'
);
const { ExampleCard, universalExamples } = await import(
  '../src/features/explore-examples'
);
const { default: CatalogDetailPage } = await import(
  '../src/pages/catalog-detail/ui/catalog-detail-page'
);
const { CatalogReferencePage } = await import(
  '../src/pages/catalog-detail/ui/catalog-reference-page'
);
const { PlaygroundPage } = await import(
  '../src/pages/playground/ui/playground-page'
);
const { i18n } = await import('../src/shared/config');

const roots: { root: Root; container: HTMLElement }[] = [];

async function mount(element: ReactElement) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  roots.push({ root, container });
  await act(async () => {
    root.render(element);
  });
  return container;
}

afterEach(async () => {
  while (roots.length) {
    const item = roots.pop();
    if (!item) continue;
    await act(async () => {
      item.root.unmount();
    });
    item.container.remove();
  }
  resetBridgeState();
});

function findByText(container: HTMLElement, text: string): HTMLElement | null {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_ELEMENT);
  let node = walker.nextNode();
  while (node) {
    if (
      node instanceof HTMLElement &&
      node.textContent?.trim() === text &&
      node.children.length === 0
    ) {
      return node;
    }
    node = walker.nextNode();
  }
  return null;
}

describe('specimen integration rendering', () => {
  test('every web-supported universal specimen renders without SpecimenBoundary fallback', async () => {
    setMockPlatform('web');
    const webEntries = catalogForPlatform(CatalogPlatform.Web);
    expect(webEntries.length).toBeGreaterThan(0);

    for (const entry of webEntries) {
      const examples = universalExamples[entry.id] ?? [];
      expect(examples.length).toBeGreaterThan(0);
      for (const [index, example] of examples.entries()) {
        const container = await mount(
          <ExampleCard example={example} index={index} customization={false} />,
        );
        expect(container.textContent).not.toContain(
          i18n.t('examples.renderError'),
        );
        expect(container.textContent).toContain(example.title);
      }
    }
  });

  test('SpecimenBoundary catches render errors and recovers on Reset example', async () => {
    let shouldThrow = true;
    function FlakySpecimen() {
      if (shouldThrow) {
        throw new Error('Simulated specimen failure');
      }
      return <span>Recovered specimen</span>;
    }

    const container = await mount(
      <ExampleCard
        example={{
          id: 'flaky-specimen',
          title: 'Flaky specimen',
          description: 'Verifies boundary recovery',
          component: FlakySpecimen,
        }}
        index={0}
        customization={false}
      />,
    );

    expect(container.textContent).toContain(i18n.t('examples.renderError'));
    shouldThrow = false;

    const resetNode = findByText(container, i18n.t('examples.reset'));
    expect(resetNode).not.toBeNull();
    await act(async () => {
      resetNode?.click();
    });

    expect(container.textContent).not.toContain(i18n.t('examples.renderError'));
    expect(container.textContent).toContain('Recovered specimen');
  });

  test('TuningControls changes propagate to the rendered specimen', async () => {
    setMockPlatform('web');
    const buttonExample =
      universalExamples[CatalogEntryId.UniversalButton]?.[0];
    expect(buttonExample).toBeDefined();
    if (!buttonExample) return;

    const container = await mount(
      <ExampleCard example={buttonExample} index={0} customization={true} />,
    );

    expect(container.textContent).not.toContain(i18n.t('examples.renderError'));
    expect(container.textContent).toContain('Add a point');

    const variantSelect = container.querySelector('select');
    expect(variantSelect).not.toBeNull();
    if (variantSelect) {
      await act(async () => {
        variantSelect.selectedIndex = 1;
        variantSelect.value = 'outlined';
        variantSelect.dispatchEvent(new Event('change', { bubbles: true }));
      });
    }
    expect(container.querySelector('textarea')?.value).toContain(
      '"variant": "outlined"',
    );

    const addAPointLabel = findByText(container, 'Add a point');
    const addAPointButton = addAPointLabel?.closest('[role="button"]');
    expect(addAPointButton?.getAttribute('aria-disabled')).not.toBe('true');

    const enabledSwitch = container.querySelector('[role="switch"]');
    expect(enabledSwitch).not.toBeNull();
    await act(async () => {
      (enabledSwitch as HTMLElement | null)?.click();
    });
    expect(container.querySelector('textarea')?.value).toContain(
      '"enabled": false',
    );
    expect(addAPointButton?.getAttribute('aria-disabled')).toBe('true');
  });
});

describe('catalog page integration on web', () => {
  test('valid web entry renders detail, playground, and reference pages with Link fallbacks', async () => {
    setMockPlatform('web');
    setMockSearchParams({ id: CatalogEntryId.UniversalButton });

    const detail = await mount(<CatalogDetailPage />);
    expect(detail.textContent).not.toContain(i18n.t('examples.renderError'));
    expect(
      detail.querySelector(
        `a[href="/playground/${CatalogEntryId.UniversalButton}"]`,
      )?.textContent,
    ).toBe(i18n.t('navigation.customize'));
    expect(
      detail.querySelector(
        `a[href="/reference/${CatalogEntryId.UniversalButton}"]`,
      )?.textContent,
    ).toBe(i18n.t('navigation.docs'));

    const playground = await mount(<PlaygroundPage />);
    expect(playground.textContent).not.toContain(
      i18n.t('examples.renderError'),
    );
    expect(playground.textContent).toContain(i18n.t('examples.liveControls'));
    expect(
      playground.querySelector(
        `a[href="/component/${CatalogEntryId.UniversalButton}"]`,
      )?.textContent,
    ).toBe(i18n.t('navigation.done'));

    const reference = await mount(<CatalogReferencePage />);
    expect(reference.textContent).toContain('Official Expo documentation');
    expect(
      reference.querySelector(
        `a[href="/component/${CatalogEntryId.UniversalButton}"]`,
      )?.textContent,
    ).toBe(i18n.t('navigation.done'));
  });

  test('unsupported entry on web renders back Link fallbacks on all three pages', async () => {
    setMockPlatform('web');
    setMockSearchParams({ id: CatalogEntryId.ComposeButtons });

    const detail = await mount(<CatalogDetailPage />);
    expect(detail.querySelector('a[href="/"]')?.textContent).toBe(
      i18n.t('catalog.back'),
    );

    const playground = await mount(<PlaygroundPage />);
    expect(playground.textContent).toContain(i18n.t('catalog.unavailable'));
    expect(playground.querySelector('a[href="/"]')?.textContent).toBe(
      i18n.t('catalog.back'),
    );

    const reference = await mount(<CatalogReferencePage />);
    expect(reference.textContent).toContain(i18n.t('catalog.notFound'));
    expect(reference.querySelector('a[href="/"]')?.textContent).toBe(
      i18n.t('catalog.back'),
    );
  });
});
