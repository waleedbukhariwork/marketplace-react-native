// Enforces AGENTS.md hard rule 6: comments are rare, short and explain why.
const MAX_LINES = 2

const TOOL_DIRECTIVE = /^\s*(eslint|global\s|prettier-ignore|@ts-|istanbul|#region|#endregion)/
const BANNER = /[-=*#~_/]{4,}/

function contentLines(comment) {
	const lines = comment.value
		.split('\n')
		.map((line) => (comment.type === 'Block' ? line.replace(/^\s*\*+/, '').trim() : line.trim()))
	return lines.filter((line) => line.length > 0)
}

// Adjacent `//` lines read as one comment, so they are measured together.
function groupComments(comments) {
	const groups = []
	for (const comment of comments) {
		const previous = groups.at(-1)?.at(-1)
		const continues =
			previous &&
			previous.type === 'Line' &&
			comment.type === 'Line' &&
			comment.loc.start.line === previous.loc.end.line + 1
		if (continues) groups.at(-1).push(comment)
		else groups.push([comment])
	}
	return groups
}

const short = {
	meta: {
		type: 'suggestion',
		docs: { description: `Comments are at most ${MAX_LINES} lines and never banners.` },
		schema: [],
		messages: {
			tooLong:
				'Comment is {{lines}} lines (max ' +
				MAX_LINES +
				'). Keep one short line on why; move detail to docs/ or delete it.',
			banner: 'Banner and divider comments are not allowed.',
		},
	},
	create(context) {
		return {
			Program() {
				const comments = context.sourceCode
					.getAllComments()
					.filter((comment) => comment.type !== 'Shebang')
					.filter((comment) => !TOOL_DIRECTIVE.test(comment.value))
				for (const group of groupComments(comments)) {
					const lines = group.flatMap(contentLines)
					const loc = { start: group[0].loc.start, end: group.at(-1).loc.end }
					if (lines.some((line) => BANNER.test(line.replace(/https?:\/\/\S+/g, '')))) {
						context.report({ loc, messageId: 'banner' })
					} else if (lines.length > MAX_LINES) {
						context.report({ loc, messageId: 'tooLong', data: { lines: lines.length } })
					}
				}
			},
		}
	},
}

module.exports = { commentRules: { rules: { short } }, MAX_LINES }
