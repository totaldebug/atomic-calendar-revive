import { describe, expect, test, vi } from 'vitest';

// @ts-expect-error rollup.config.mjs is an untyped ESM config module
import rollupConfig, { assertSelfContainedBundle } from '../../rollup.config.mjs';

describe('rollup.config.mjs hardening', () => {
	describe('onwarn', () => {
		test('ignores THIS_IS_UNDEFINED warnings', () => {
			const handler = vi.fn();
			rollupConfig.onwarn({ code: 'THIS_IS_UNDEFINED', message: 'this is undefined' }, handler);
			expect(handler).not.toHaveBeenCalled();
		});

		test('throws on UNRESOLVED_IMPORT warnings', () => {
			const handler = vi.fn();
			expect(() =>
				rollupConfig.onwarn(
					{ code: 'UNRESOLVED_IMPORT', message: '"\0rollupPluginBabelHelpers.js" is imported by "src/index.ts"' },
					handler,
				),
			).toThrow(/Unresolved import/);
			expect(handler).not.toHaveBeenCalled();
		});

		test('passes other warnings to default handler', () => {
			const handler = vi.fn();
			const warning = { code: 'CIRCULAR_DEPENDENCY', message: 'Circular dependency' };
			rollupConfig.onwarn(warning, handler);
			expect(handler).toHaveBeenCalledWith(warning);
		});
	});

	describe('assertSelfContainedBundle', () => {
		test('passes for self-contained chunks and non-chunk assets', () => {
			const plugin = assertSelfContainedBundle();
			const error = vi.fn();

			plugin.generateBundle.call(
				{ error },
				{},
				{
					'atomic-calendar-revive.js': { type: 'chunk', imports: [], dynamicImports: [] },
					'asset.json': { type: 'asset' },
				},
			);

			expect(error).not.toHaveBeenCalled();
		});

		test('fails when a chunk contains unresolved static imports', () => {
			const plugin = assertSelfContainedBundle();
			const error = vi.fn((message: string) => {
				throw new Error(message);
			});

			expect(() =>
				plugin.generateBundle.call(
					{ error },
					{},
					{
						'atomic-calendar-revive.js': {
							type: 'chunk',
							imports: ['\0rollupPluginBabelHelpers.js'],
							dynamicImports: [],
						},
					},
				),
			).toThrow(/rollupPluginBabelHelpers\.js/);

			expect(error).toHaveBeenCalledTimes(1);
		});

		test('fails when a chunk contains unresolved dynamic imports', () => {
			const plugin = assertSelfContainedBundle();
			const error = vi.fn((message: string) => {
				throw new Error(message);
			});

			expect(() =>
				plugin.generateBundle.call(
					{ error },
					{},
					{
						'atomic-calendar-revive.js': {
							type: 'chunk',
							imports: [],
							dynamicImports: ['some-external-chunk.js'],
						},
					},
				),
			).toThrow(/some-external-chunk\.js/);

			expect(error).toHaveBeenCalledTimes(1);
		});
	});
});
