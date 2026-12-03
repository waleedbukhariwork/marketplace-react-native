const { RuleTester } = require('eslint')

const { commentRules } = require('../commentRules')

const tester = new RuleTester({ languageOptions: { ecmaVersion: 'latest', sourceType: 'module' } })

tester.run('comments/short', commentRules.rules.short, {
	valid: [
		'// One line on why.\nconst a = 1',
		'// Two lines on why,\n// when one is not enough.\nconst a = 1',
		'/** One line. */\nexport const a = 1',
		'/**\n * Two lines\n * of JSDoc.\n */\nexport const a = 1',
		'// First.\nconst a = 1\n// Second, separate.\nconst b = 2',
		'// eslint-disable-next-line no-console\nconsole.log(1)',
		'// See https://example.com/a----b for the limit.\nconst a = 1',
	],
	invalid: [
		{ code: '// One\n// two\n// three\nconst a = 1', errors: [{ messageId: 'tooLong' }] },
		{ code: '/*\n * One\n * two\n * three\n */\nconst a = 1', errors: [{ messageId: 'tooLong' }] },
		{ code: '// --- Section ---------\nconst a = 1', errors: [{ messageId: 'banner' }] },
		{ code: '// =====\nconst a = 1', errors: [{ messageId: 'banner' }] },
	],
})
