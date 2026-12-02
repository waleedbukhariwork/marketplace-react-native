#!/usr/bin/env node
// Generates the Supabase auth email templates from one branded layout.
// Output goes to supabase/templates; paste each file into the matching hosted template.
// Usage: node scripts/brand/build-email-templates.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '../..')
const OUT_DIR = join(ROOT, 'supabase/templates')
const otp = JSON.parse(readFileSync(join(ROOT, 'src/config/otp.json'), 'utf8'))

// Same source as the app's code length and expiry (src/config/app.ts).
const expiryNotice = `This code expires in ${Math.round(otp.expirySeconds / 60)} minutes and can be used once.`

// Mirrors src/theme/tokens.ts and the brand mark (email HTML can't import app code).
const c = {
	ink: '#0B0D12',
	secondary: '#5B6170',
	tertiary: '#8A90A0',
	border: '#E6E8EC',
	page: '#F4F5F7',
	card: '#FFFFFF',
	primary: '#1D4ED8',
	primarySubtle: '#EEF3FF',
	primaryBorder: '#BFD0FF',
	tile: '#0A0D1A',
	glyph: '#8FB4FF',
	node: '#3DE0F5',
}

const font = `-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif`
const mono = `'SF Mono', 'Roboto Mono', Menlo, Consolas, monospace`

// Logo drawn in HTML so it shows even when a client blocks or strips images.
const brandHeader = `
<table role="presentation" cellpadding="0" cellspacing="0" border="0">
	<tr>
		<td width="44" height="44" align="center" valign="middle" bgcolor="${c.tile}" class="tile" style="width:44px;height:44px;border-radius:12px;background-color:${c.tile};font-family:${font};font-size:24px;font-weight:800;line-height:44px;color:${c.glyph};">E<span style="display:inline-block;width:7px;height:7px;margin-left:2px;border-radius:50%;background-color:${c.node};vertical-align:middle;"></span></td>
		<td style="padding-left:12px;font-family:${font};font-size:20px;font-weight:700;letter-spacing:-0.3px;color:${c.ink};" class="ink">Electra</td>
	</tr>
</table>`

function layout({ title, preheader, intro, ignoreNote }) {
	return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${title}</title>
<style>
	@media (prefers-color-scheme: dark) {
		.page { background-color: #0B0D12 !important; }
		.card { background-color: #14171F !important; border-color: #1E222C !important; }
		.ink { color: #F4F5F7 !important; }
		.muted { color: #8A90A0 !important; }
		.code { background-color: #111B3D !important; border-color: #2A3A7A !important; color: #F4F5F7 !important; }
		.rule { border-color: #1E222C !important; }
		.tile { border: 1px solid #2A3A7A !important; }
	}
</style>
</head>
<body style="margin:0;padding:0;background-color:${c.page};" class="page">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${c.page}" class="page" style="background-color:${c.page};">
	<tr>
		<td align="center" style="padding:40px 16px;">
			<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;">
				<tr>
					<td style="padding:0 4px 20px;">${brandHeader}</td>
				</tr>
				<tr>
					<td class="card" bgcolor="${c.card}" style="background-color:${c.card};border:1px solid ${c.border};border-radius:16px;padding:36px 32px;">
						<h1 class="ink" style="margin:0 0 12px;font-family:${font};font-size:24px;line-height:30px;font-weight:700;letter-spacing:-0.3px;color:${c.ink};">${title}</h1>
						<p class="muted" style="margin:0 0 24px;font-family:${font};font-size:16px;line-height:24px;color:${c.secondary};">${intro}</p>
						<div class="code" style="margin:0 0 24px;padding:18px 12px;border:1px solid ${c.primaryBorder};border-radius:12px;background-color:${c.primarySubtle};text-align:center;font-family:${mono};font-size:32px;line-height:40px;font-weight:700;letter-spacing:8px;color:${c.ink};">{{ .Token }}</div>
						<p class="muted" style="margin:0 0 8px;font-family:${font};font-size:14px;line-height:20px;color:${c.secondary};">${expiryNotice}</p>
						<p class="muted" style="margin:0;font-family:${font};font-size:14px;line-height:20px;color:${c.secondary};">Never share this code. Electra will never ask for it by phone, chat or email.</p>
						<hr class="rule" style="margin:28px 0 20px;border:0;border-top:1px solid ${c.border};">
						<p class="muted" style="margin:0;font-family:${font};font-size:13px;line-height:18px;color:${c.tertiary};">${ignoreNote}</p>
					</td>
				</tr>
				<tr>
					<td style="padding:20px 4px 0;font-family:${font};font-size:12px;line-height:18px;color:${c.tertiary};" class="muted">
						Electra · Genuine electronics from trusted sellers<br>
						This is an automated message. Replies aren’t monitored.
					</td>
				</tr>
			</table>
		</td>
	</tr>
</table>
</body>
</html>
`
}

const templates = {
	'confirmation.html': layout({
		title: 'Verify your email',
		preheader: 'Your Electra verification code is {{ .Token }}',
		intro: 'Enter this code in the Electra app to finish creating your account for {{ .Email }}.',
		ignoreNote: 'Didn’t create an Electra account? You can safely ignore this email.',
	}),
	'recovery.html': layout({
		title: 'Reset your password',
		preheader: 'Your Electra password reset code is {{ .Token }}',
		intro: 'Enter this code in the Electra app to choose a new password for {{ .Email }}.',
		ignoreNote:
			'Didn’t request a password reset? You can ignore this email. Your password won’t change.',
	}),
}

for (const [name, html] of Object.entries(templates)) {
	// The app verifies with the one-time code; a template without it would lock users out.
	if (!html.includes('{{ .Token }}')) throw new Error(`${name} is missing {{ .Token }}`)
	if (/<(img|a)\b/i.test(html)) throw new Error(`${name} must not contain images or links`)
	writeFileSync(join(OUT_DIR, name), html)
	console.log(`supabase/templates/${name}`)
}
