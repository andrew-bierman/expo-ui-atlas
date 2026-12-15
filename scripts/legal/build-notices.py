#!/usr/bin/env python3
"""Build a public notice inventory from license-checker-rseidelsohn JSON.

Regenerate input after `bun install --frozen-lockfile`:
bunx license-checker-rseidelsohn@5.0.1 --production --json \
  --excludePrivatePackages --customPath scripts/legal/license-format.json \
  > .expo/qa-receipts/production-licenses.json
python3 scripts/legal/build-notices.py

Publisher/email/path metadata is deliberately excluded. Copyright-holder contact
details inside verbatim license text must remain part of that notice.
"""

import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
INPUT = ROOT / '.expo/qa-receipts/production-licenses.json'
OUTPUT = ROOT / 'docs/dependency-notices.md'
METRO_VERSIONS = ('0.87.1', '0.88.2')
HERMES_SOURCE = ('https://raw.githubusercontent.com/facebook/hermes/'
                 '9a115f15785851f4ff2747ebb090ddd066fc8ad2/LICENSE')


def main():
    native = json.loads((ROOT / 'scripts/legal/native-notices.json').read_text())
    react_native = json.loads((ROOT / 'node_modules/react-native/package.json').read_text())
    if react_native['version'] != native['reactNativeVersion']:
        raise ValueError('Reconcile native notice sources for the installed React Native version')
    native_texts = []
    for notice in native['notices']:
        data = (ROOT / 'scripts/legal' / notice['file']).read_bytes()
        if hashlib.sha256(data).hexdigest() != notice['sha256']:
            raise ValueError(f'Native notice checksum mismatch: {notice["component"]}')
        native_texts.append((notice, data.decode('utf8')))
    packages = json.loads(INPUT.read_text())
    groups = {}
    unresolved = []
    rows = []
    for name, metadata in sorted(packages.items()):
        package_dir = Path(metadata.get('path', ''))
        text = metadata.get('licenseText') or ''
        source = 'Installed package license text'
        version = name.rsplit('@', 1)[-1]
        if not text and name.startswith('metro-') and version in METRO_VERSIONS:
            text = (ROOT / f'scripts/legal/upstream/metro-v{version}-LICENSE.txt').read_text()
            source = f'https://raw.githubusercontent.com/facebook/metro/v{version}/LICENSE'
        if not text and name == 'hermes-compiler@260318099.0.5':
            text = (ROOT / 'scripts/legal/upstream/hermes-LICENSE.txt').read_text()
            source = HERMES_SOURCE + ' (commit from published npm version gitHead)'
        notices = []
        if package_dir.is_dir():
            for file in sorted(package_dir.iterdir()):
                if file.is_file() and 'notice' in file.name.lower():
                    notice = file.read_text(errors='strict')
                    if notice not in text:
                        notices.append((file.name, notice))
        # Only byte-identical complete license/NOTICE combinations share a section.
        key = (text, tuple(notices))
        if text:
            if key not in groups:
                groups[key] = {'id': len(groups) + 1, 'packages': []}
            group = groups[key]
            group['packages'].append((name, source))
            target = f'[Notice {group["id"]}](#notice-{group["id"]})'
        else:
            unresolved.append(name)
            target = '**UNRESOLVED — no complete notice in installed package**'
        license_id = str(metadata.get('licenses', 'UNKNOWN')).replace('|', '\\|')
        rows.append(f'| `{name}` | {license_id} | {target} |')

    output = [
        '# Dependency licenses and notices',
        '',
        'Generated from the installed, lockfile-resolved production dependency graph using '
        '`license-checker-rseidelsohn@5.0.1`. Regenerate with the commands in '
        '`scripts/legal/build-notices.py`; do not edit generated notice text.',
        '',
        'This graph includes transitive build tools (including Metro and TypeScript). '
        'It is an inclusive source dependency inventory, not an audit of an iOS/Android '
        'archive or proof that every listed package ships in an app. A pinned native '
        'supplement below covers the React Native prebuilt dependency constituents. '
        'Final archive inventory still requires verification. License identifiers are '
        'package declarations, not a legal compatibility determination.',
        '',
        'Package publisher/email metadata and local filesystem paths are omitted. '
        'Required copyright/contact details inside original license notices are preserved. '
        'Identical complete notices are shared by reference; distinct copyright text '
        'and additional NOTICE files remain separate.',
        '',
        f'Packages: {len(packages)}. Complete notice groups: {len(groups)}. '
        f'Unresolved package notices: {len(unresolved)}.',
        '',
        '## Unresolved notices',
        '',
    ]
    for name in unresolved:
        output.append(f'- `{name}`: package declares a license but supplies no complete '
                      'license text in the installed distribution. No replacement boilerplate '
                      'has been inferred. Obtain the exact applicable upstream notice before '
                      'claiming a complete distribution audit.')
    output += ['', '## Package index', '', '| Package | Declared license | Full text |',
               '| --- | --- | --- |', *rows, '', '## Full notices', '']
    for (text, notices), group in groups.items():
        output += [f'### Notice {group["id"]}', '']
        for name, source in group['packages']:
            output.append(f'- `{name}` — {source}')
        output += ['', '````text', text.rstrip('\n'), '````', '']
        for filename, notice in notices:
            output += [f'Additional `{filename}`:', '', '````text',
                       notice.rstrip('\n'), '````', '']
    output += [
        '## Native prebuilt dependency supplement', '',
        f'React Native {native["reactNativeVersion"]} embeds these constituents in '
        '`ReactNativeDependencies.framework`. Versions and source tags come from '
        f'[its prebuild configuration]({native["provenanceUrl"]}). '
        'Generated CocoaPods facade acknowledgements do not include their original '
        'upstream notices. These complete, checksum-pinned files supplement the '
        'installed npm notices above.', '',
    ]
    for notice, text in native_texts:
        output += [
            f'### {notice["component"]} {notice["version"]}', '',
            f'License: {notice["license"]}. Source: {notice["sourceUrl"]}', '',
            '````text', text.rstrip('\n'), '````', '',
        ]
    OUTPUT.write_text('\n'.join(output))
    print(f'{len(packages)} packages; {len(groups)} groups; unresolved: {", ".join(unresolved)}')


if __name__ == '__main__':
    main()
