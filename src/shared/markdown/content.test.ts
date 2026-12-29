import { describe, expect, test } from 'bun:test';
import { prepareMarkdown, resolveMarkdownLink } from './content';

describe('prepareMarkdown', () => {
  test('strips CRLF frontmatter and agent instruction blocks outside fences', () => {
    const raw =
      '---\r\ntitle: Switch\r\n---\r\n\r\n# Switch\n\n<AgentInstructions>\nInternal note\n</AgentInstructions>\n\nVisible copy.';
    expect(prepareMarkdown(raw)).toBe('# Switch\n\n\nVisible copy.');
  });

  test('preserves agent tags inside tilde fences and nested longer backtick fences', () => {
    const raw = [
      '~~~tsx',
      '<AgentInstructions>',
      '~~~',
      '````md',
      '```',
      '<AgentInstructions>',
      '````',
      'After fences.',
    ].join('\n');
    expect(prepareMarkdown(raw)).toBe(raw);
  });
});

describe('resolveMarkdownLink', () => {
  const sourceUrl =
    'https://docs.expo.dev/versions/v58.0.0/sdk/ui/universal/button/';

  test('allows http, https, and mailto URLs and resolves relative targets', () => {
    expect(resolveMarkdownLink('https://expo.dev', sourceUrl)).toBe(
      'https://expo.dev/',
    );
    expect(resolveMarkdownLink('http://example.com/a', sourceUrl)).toBe(
      'http://example.com/a',
    );
    expect(
      resolveMarkdownLink('mailto:admin@biermancollective.com', sourceUrl),
    ).toBe('mailto:admin@biermancollective.com');
    expect(resolveMarkdownLink('../switch/', sourceUrl)).toBe(
      'https://docs.expo.dev/versions/v58.0.0/sdk/ui/universal/switch/',
    );
  });

  test('rejects unsafe or malformed URLs', () => {
    expect(resolveMarkdownLink('javascript:alert(1)', sourceUrl)).toBeUndefined();
    expect(
      resolveMarkdownLink('data:text/html,<script>alert(1)</script>', sourceUrl),
    ).toBeUndefined();
    expect(resolveMarkdownLink('tel:+15550100', sourceUrl)).toBeUndefined();
    expect(resolveMarkdownLink('http://[::1', sourceUrl)).toBeUndefined();
  });
});
