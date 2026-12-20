import { type Plugin, rollup } from 'rollup';
import { describe, expect, test } from 'vitest';

describe('rollup build', () => {
	test('keeps Babel helpers inside the generated bundle', async () => {
		const configUrl = new URL('../../rollup.config.mjs', import.meta.url);
		const { basePlugins } = (await import(configUrl.href)) as { basePlugins: Plugin[] };
		const babelPlugin = basePlugins.find((plugin) => plugin.name === 'babel');
		expect(babelPlugin).toBeDefined();

		const entry = '/virtual-entry.js';
		const virtualEntry: Plugin = {
			name: 'virtual-entry',
			resolveId(id) {
				if (id === entry) return id;

				return null;
			},
			load(id) {
				if (id === entry) {
					return 'function tag(strings, ...values) { return strings.join(values); }\nexport const value = tag`hello ${1}`;\n';
				}

				return null;
			},
		};
		const warnings: string[] = [];
		const bundle = await rollup({
			input: entry,
			plugins: [virtualEntry, babelPlugin!],
			onwarn(warning) {
				warnings.push(`${warning.code}: ${warning.message}`);
			},
		});

		try {
			const { output } = await bundle.generate({ format: 'es' });

			expect(warnings).toEqual([]);
			expect(output[0].code).not.toContain('rollupPluginBabelHelpers.js');
		} finally {
			await bundle.close();
		}
	}, 30000);
});
