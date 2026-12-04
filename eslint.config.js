// https://docs.expo.dev/guides/using-eslint/
const { defineConfig, globalIgnores } = require('eslint/config')
const expoConfig = require('eslint-config-expo/flat')
const eslintPluginPrettierRecommended = require('eslint-plugin-prettier/recommended')

const { commentRules } = require('./scripts/eslint/commentRules')

// Architecture boundaries (AGENTS.md → Layering). Each layer lists what it may NOT import.
const forbid = {
	supabaseAccess: {
		group: [
			'@/lib/supabase/client',
			'@/lib/supabase/result',
			'@/lib/supabase/secureSessionStorage',
		],
		message: 'Only feature services may access Supabase.',
	},
	supabaseSdk: {
		group: ['@supabase/*'],
		allowTypeImports: true,
		message: 'Only feature services may use the Supabase SDK (type imports are fine).',
	},
	httpClient: {
		group: ['@/lib/api', '@/lib/api/*'],
		message: 'Only feature services may call external APIs.',
	},
	otherFeatureServices: {
		group: ['@/features/*/services', '@/features/*/services/*'],
		message: "A feature's services are private to it. Use that feature's hooks.",
	},
	ownServicesFromUi: {
		group: ['**/services', '**/services/*'],
		message: 'Screens and components go through hooks, never services.',
	},
	features: {
		group: ['@/features/*', '@/features/**'],
		message: 'Lower layers must not depend on features.',
	},
	components: {
		group: ['@/components/*', '@/components/**'],
		message: 'Lower layers must not depend on components.',
	},
	appShell: {
		group: ['@/app/*', '@/app/**', '@/providers/*', '@/providers/**'],
		message: 'Nothing may depend on routes or root providers.',
	},
	lib: {
		group: ['@/lib/*', '@/lib/**'],
		message: 'Foundational modules (config, i18n, theme, ui) must not depend on lib.',
	},
	uiFrameworks: {
		group: [
			'@tanstack/*',
			'react-hook-form',
			'expo-router',
			'@/config/*',
			'@/components/form',
			'@/components/form/*',
			'@/components/shared',
			'@/components/shared/*',
		],
		message: 'UI primitives are presentational: theme and i18n only.',
	},
	react: {
		group: ['react', 'react-native', 'expo-router', '@tanstack/*', '@/theme', '@/theme/*'],
		message: 'Services and pure modules must not depend on React or UI.',
	},
	reactExceptRouterTypes: {
		group: ['react', 'react-native', '@tanstack/*', '@/theme', '@/theme/*'],
		message: 'Pure modules must not depend on React or UI.',
	},
}

// Import/export standard (AGENTS.md → Imports and exports). Merged into every layer below,
// because a later config block replaces this rule's options rather than merging them.
const importStandard = [
	{
		regex: '^\\.\\./\\.\\./',
		message: 'Never climb more than one directory. Use the `@/` alias outside the current module.',
	},
	{
		group: [
			'@/components/ui/*',
			'@/components/form/*',
			'@/i18n/*',
			'@/lib/errors/*',
			'@/lib/api/*',
			'@/theme/*',
		],
		message: 'Import this module through its public index (e.g. `@/components/ui`).',
	},
	{
		regex: '^(src/|[^.@][^/]*/(dist|build|src)/|@[^/]+/[^/]+/(dist|build|src)/)',
		message:
			'Never import package internals or `src/` paths. Use the package entry or the `@/` alias.',
	},
]

const restrictedSyntax = [
	{
		selector: 'ExportAllDeclaration',
		message: "Re-export names explicitly so a module's public API is deliberate.",
	},
	{
		selector: 'ImportExpression',
		message: 'Use static imports. Expo Router already splits routes.',
	},
]

const envAccess = {
	selector: "MemberExpression[object.name='process'][property.name='env']",
	message: 'Read configuration through `@/config/env` only (it validates and guards secrets).',
}

const TESTS = ['**/__tests__/**', 'src/test-utils/**']
const DEV_ONLY_FILES = [...TESTS, 'jest.setup.ts', '*.config.js']

const layers = [
	{
		name: 'routes',
		files: ['src/app/**'],
		patterns: [
			forbid.supabaseAccess,
			forbid.supabaseSdk,
			forbid.httpClient,
			forbid.otherFeatureServices,
		],
	},
	{
		name: 'root providers',
		files: ['src/providers/**'],
		patterns: [
			forbid.supabaseAccess,
			forbid.supabaseSdk,
			forbid.httpClient,
			forbid.otherFeatureServices,
		],
	},
	{
		name: 'feature UI (screens, components)',
		files: ['src/features/*/screens/**', 'src/features/*/components/**'],
		patterns: [
			forbid.supabaseAccess,
			forbid.supabaseSdk,
			forbid.httpClient,
			forbid.otherFeatureServices,
			forbid.ownServicesFromUi,
			forbid.appShell,
		],
	},
	{
		name: 'feature state (hooks, providers)',
		files: ['src/features/*/hooks/**', 'src/features/*/providers/**'],
		patterns: [
			forbid.supabaseAccess,
			forbid.supabaseSdk,
			forbid.httpClient,
			forbid.otherFeatureServices,
			forbid.components,
			forbid.appShell,
		],
	},
	{
		name: 'feature services',
		files: ['src/features/*/services/**'],
		patterns: [forbid.react, forbid.otherFeatureServices, forbid.components, forbid.appShell],
	},
	{
		name: 'feature pure modules (schemas, navigation, types)',
		files: ['src/features/*/schemas/**', 'src/features/*/navigation/**', 'src/features/*/types.ts'],
		patterns: [
			forbid.reactExceptRouterTypes,
			{
				group: ['expo-router'],
				allowTypeImports: true,
				message: 'Pure modules may only import router types.',
			},
			forbid.supabaseAccess,
			forbid.httpClient,
			forbid.otherFeatureServices,
			forbid.ownServicesFromUi,
			forbid.components,
			forbid.appShell,
		],
	},
	{
		name: 'shared components',
		files: ['src/components/shared/**'],
		patterns: [
			forbid.features,
			forbid.supabaseAccess,
			forbid.supabaseSdk,
			forbid.httpClient,
			forbid.appShell,
		],
	},
	{
		name: 'form components',
		files: ['src/components/form/**'],
		patterns: [
			forbid.features,
			forbid.lib,
			forbid.appShell,
			{
				group: ['@/components/shared', '@/components/shared/*'],
				message: 'Form components must not depend on shared components.',
			},
		],
	},
	{
		name: 'UI primitives',
		files: ['src/components/ui/**'],
		patterns: [
			forbid.features,
			forbid.lib,
			forbid.appShell,
			forbid.uiFrameworks,
			forbid.supabaseSdk,
		],
	},
	{
		name: 'infrastructure (lib)',
		files: ['src/lib/**'],
		patterns: [forbid.features, forbid.components, forbid.appShell],
	},
	{
		name: 'foundations (config, i18n, theme)',
		files: ['src/config/**', 'src/i18n/**', 'src/theme/**'],
		patterns: [forbid.features, forbid.components, forbid.appShell, forbid.lib],
	},
].map(({ name, files, patterns }) => ({
	name: `layering/${name}`,
	files,
	ignores: TESTS,
	rules: {
		'@typescript-eslint/no-restricted-imports': [
			'error',
			{ patterns: [...patterns, ...importStandard] },
		],
	},
}))

const importsAndExports = [
	{
		name: 'imports-exports/all',
		files: ['**/*.{ts,tsx}'],
		settings: {
			'import/resolver': {
				typescript: { project: './tsconfig.json', alwaysTryTypes: true },
				node: true,
			},
		},
		rules: {
			'@typescript-eslint/consistent-type-imports': [
				'error',
				{ prefer: 'type-imports', fixStyle: 'inline-type-imports' },
			],
			'@typescript-eslint/no-import-type-side-effects': 'error',
			'@typescript-eslint/no-require-imports': 'error',
			'import/first': 'error',
			'import/newline-after-import': 'error',
			'import/no-duplicates': ['error', { 'prefer-inline': true }],
			'import/no-cycle': ['error', { ignoreExternal: true }],
			'import/no-self-import': 'error',
			'import/no-useless-path-segments': ['error', { noUselessIndex: true }],
			'import/no-absolute-path': 'error',
			'import/no-mutable-exports': 'error',
			'import/no-default-export': 'error',
			'import/no-extraneous-dependencies': [
				'error',
				{ devDependencies: DEV_ONLY_FILES, includeTypes: true },
			],
			'import/no-unassigned-import': ['error', { allow: ['react-native-url-polyfill/auto'] }],
			'import/order': [
				'error',
				{
					groups: [['builtin', 'external'], 'internal', ['parent', 'sibling', 'index']],
					pathGroups: [{ pattern: '@/**', group: 'internal' }],
					pathGroupsExcludedImportTypes: ['builtin'],
					'newlines-between': 'always',
					alphabetize: { order: 'asc', caseInsensitive: true },
				},
			],
			'no-restricted-syntax': ['error', ...restrictedSyntax],
		},
	},
	{
		name: 'imports-exports/src',
		files: ['src/**/*.{ts,tsx}'],
		rules: {
			'@typescript-eslint/no-restricted-imports': ['error', { patterns: importStandard }],
			'no-restricted-syntax': ['error', ...restrictedSyntax, envAccess],
		},
	},
	{
		name: 'imports-exports/env-module',
		files: ['src/config/env.ts'],
		rules: { 'no-restricted-syntax': ['error', ...restrictedSyntax] },
	},
	{
		// Default exports are allowed only where the platform dictates them: Expo Router routes,
		// and ambient declarations describing default-exported asset modules.
		name: 'imports-exports/platform-defaults',
		files: ['src/app/**', 'src/types/**/*.d.ts'],
		rules: { 'import/no-default-export': 'off' },
	},
]

module.exports = defineConfig([
	globalIgnores([
		'dist/*',
		'.expo/*',
		'expo-env.d.ts',
		'coverage/*',
		'supabase/*',
		'src/lib/supabase/database.types.ts',
	]),
	expoConfig,
	eslintPluginPrettierRecommended,
	{
		files: ['**/*.{ts,tsx}'],
		rules: {
			'@typescript-eslint/no-explicit-any': 'error',
			'no-console': ['warn', { allow: ['warn', 'error'] }],
		},
	},
	{
		name: 'comments/all',
		files: ['**/*.{js,cjs,mjs,ts,tsx}'],
		plugins: { comments: commentRules },
		rules: { 'comments/short': 'error' },
	},
	// Order matters: generic import rules first, then per-layer blocks that extend them.
	...importsAndExports,
	...layers,
])
