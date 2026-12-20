import serve from 'rollup-plugin-serve';

import baseConfig, { basePlugins } from './rollup.config.mjs';

export default {
	...baseConfig,
	plugins: [
		...basePlugins,
		serve({
			contentBase: './dist',
			host: '0.0.0.0',
			port: 5500,
			allowCrossOrigin: true,
			headers: {
				'Access-Control-Allow-Origin': '*',
			},
		}),
	],
};
