import commonjs from '@rollup/plugin-commonjs';
import eslint from '@rollup/plugin-eslint';
import json from '@rollup/plugin-json';
import { nodeResolve } from '@rollup/plugin-node-resolve';
import terser from '@rollup/plugin-terser';
import typescript from '@rollup/plugin-typescript';

export const basePlugins = [
	nodeResolve(),
	eslint(),
	commonjs(),
	typescript({ tsconfig: './tsconfig.json', sourceMap: false }),
	json(),
];

export const assertSelfContainedBundle = () => ({
	name: 'assert-self-contained-bundle',
	generateBundle(_options, bundle) {
		for (const [fileName, output] of Object.entries(bundle)) {
			if (output.type !== 'chunk') {
				continue;
			}
			const externalImports = [...output.imports, ...output.dynamicImports];
			if (externalImports.length > 0) {
				this.error(
					`Bundle "${fileName}" contains unresolved external imports: ${externalImports.join(', ')}`
				);
			}
		}
	},
});

export default {
	input: ['./src/index.ts'],
	output: {
		file: 'dist/atomic-calendar-revive.js',
		format: 'esm',
		name: 'AtomicCalendarRevive',
		inlineDynamicImports: true,
	},
	watch: {
		clearScreen: false,
	},
	plugins: [...basePlugins, terser(), assertSelfContainedBundle()],
	onwarn: function (warning, handler) {
		if (warning.code === 'THIS_IS_UNDEFINED') {
			return;
		}
		if (warning.code === 'UNRESOLVED_IMPORT') {
			throw new Error(`Unresolved import: ${warning.message}`);
		}

		// console.warn everything else
		handler(warning);
	},
};
