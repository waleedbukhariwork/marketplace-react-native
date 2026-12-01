#!/usr/bin/env node
// Generates the Electra brand SVG sources and every platform PNG from one definition.
// Rendering uses headless Chrome (no extra dependencies). Override its path with CHROME_PATH.
// Usage: node scripts/brand/build-brand-assets.mjs
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '../..')
const BRAND_DIR = join(ROOT, 'assets/brand')
const IMAGES_DIR = join(ROOT, 'assets/images')
const APP_BRAND_DIR = join(ROOT, 'src/assets/brand')
const CHROME =
	process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const CENTER = 512
const BACKGROUND = '#0A0D1A'

// Monoline "E" whose middle stroke ends in a power-on LED node.
function glyph({ scale, ink, node, led }) {
	const leds = led
		? `<circle cx="672" cy="512" r="92" fill="#22D3EE" opacity="0.55" filter="url(#halo)"/>
<circle cx="672" cy="512" r="47" fill="${node}"/>
<circle cx="672" cy="512" r="19" fill="#FFFFFF" filter="url(#soft)"/>`
		: `<circle cx="672" cy="512" r="47" fill="${node}"/>`
	return `<g transform="translate(${CENTER} ${CENTER}) scale(${scale}) translate(${-CENTER} ${-CENTER})">
<path d="M672 318H352V706H672" fill="none" stroke="${ink}" stroke-width="88" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M352 512H520" fill="none" stroke="${ink}" stroke-width="88" stroke-linecap="round"/>
${leds}
</g>`
}

const glyphDefs = `<linearGradient id="ink" x1="300" y1="270" x2="740" y2="760" gradientUnits="userSpaceOnUse">
<stop offset="0" stop-color="#B4C8FF"/><stop offset="0.55" stop-color="#7FB2FF"/><stop offset="1" stop-color="#46E2F6"/>
</linearGradient>
<filter id="halo" x="-2" y="-2" width="5" height="5"><feGaussianBlur stdDeviation="34"/></filter>
<filter id="soft" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="5"/></filter>`

const backgroundDefs = `<radialGradient id="aurA" cx="250" cy="200" r="620" gradientUnits="userSpaceOnUse">
<stop offset="0" stop-color="#2B45B8" stop-opacity="0.85"/><stop offset="1" stop-color="#2B45B8" stop-opacity="0"/>
</radialGradient>
<radialGradient id="aurB" cx="860" cy="900" r="560" gradientUnits="userSpaceOnUse">
<stop offset="0" stop-color="#0E7C92" stop-opacity="0.55"/><stop offset="1" stop-color="#0E7C92" stop-opacity="0"/>
</radialGradient>`

const background = `<rect width="1024" height="1024" fill="${BACKGROUND}"/>
<rect width="1024" height="1024" fill="url(#aurA)"/>
<rect width="1024" height="1024" fill="url(#aurB)"/>`

const svg = (body, defs = '', viewBox = '0 0 1024 1024') =>
	`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"><defs>${defs}</defs>${body}</svg>\n`

const darkMark = { ink: 'url(#ink)', node: '#3DE0F5', led: true }
const lightMark = { ink: '#0B0D12', node: '#1D4ED8', led: false }
const whiteMark = { ink: '#FFFFFF', node: '#FFFFFF', led: false }

// Tight square around the glyph (and LED halo) for in-app use.
const MARK_VIEWBOX = '270 270 484 484'

const sources = {
	// iOS masks the icon itself: full-bleed square, no transparency.
	'electra-icon.svg': svg(
		background + glyph({ scale: 1.14, ...darkMark }),
		backgroundDefs + glyphDefs,
	),
	'electra-mark-dark.svg': svg(glyph({ scale: 1, ...darkMark }), glyphDefs, MARK_VIEWBOX),
	'electra-mark-light.svg': svg(glyph({ scale: 1, ...lightMark }), glyphDefs, MARK_VIEWBOX),
	// Android adaptive layers: the glyph must stay inside the 66% safe zone.
	'android-foreground.svg': svg(glyph({ scale: 0.94, ...darkMark }), glyphDefs),
	'android-background.svg': svg(background, backgroundDefs),
	'android-monochrome.svg': svg(glyph({ scale: 0.94, ...whiteMark }), glyphDefs),
	'splash-light.svg': svg(glyph({ scale: 1.6, ...lightMark }), glyphDefs),
	'splash-dark.svg': svg(glyph({ scale: 1.6, ...darkMark }), glyphDefs),
}

const exports = [
	['electra-icon.svg', join(IMAGES_DIR, 'icon.png'), 1024, false],
	['electra-icon.svg', join(IMAGES_DIR, 'favicon.png'), 48, false],
	['android-foreground.svg', join(IMAGES_DIR, 'android-icon-foreground.png'), 512, true],
	['android-background.svg', join(IMAGES_DIR, 'android-icon-background.png'), 512, false],
	['android-monochrome.svg', join(IMAGES_DIR, 'android-icon-monochrome.png'), 432, true],
	['splash-light.svg', join(IMAGES_DIR, 'splash-icon.png'), 1024, true],
	['splash-dark.svg', join(IMAGES_DIR, 'splash-icon-dark.png'), 1024, true],
	['electra-mark-light.svg', join(APP_BRAND_DIR, 'mark-light.png'), 64, true],
	['electra-mark-light.svg', join(APP_BRAND_DIR, 'mark-light@2x.png'), 128, true],
	['electra-mark-light.svg', join(APP_BRAND_DIR, 'mark-light@3x.png'), 192, true],
	['electra-mark-dark.svg', join(APP_BRAND_DIR, 'mark-dark.png'), 64, true],
	['electra-mark-dark.svg', join(APP_BRAND_DIR, 'mark-dark@2x.png'), 128, true],
	['electra-mark-dark.svg', join(APP_BRAND_DIR, 'mark-dark@3x.png'), 192, true],
]

function render(svgPath, outPath, size, transparent, workDir) {
	const page = join(workDir, 'page.html')
	writeFileSync(
		page,
		`<html><body style="margin:0;background:transparent"><img src="file://${svgPath}" width="${size}" height="${size}" style="display:block"></body></html>`,
	)
	execFileSync(
		CHROME,
		[
			'--headless=new',
			'--disable-gpu',
			'--hide-scrollbars',
			'--force-device-scale-factor=1',
			`--window-size=${size},${size}`,
			`--default-background-color=${transparent ? '00000000' : 'FFFFFFFF'}`,
			`--screenshot=${outPath}`,
			`file://${page}`,
		],
		{ stdio: 'ignore' },
	)
}

mkdirSync(BRAND_DIR, { recursive: true })
mkdirSync(APP_BRAND_DIR, { recursive: true })
for (const [name, content] of Object.entries(sources)) writeFileSync(join(BRAND_DIR, name), content)

const workDir = mkdtempSync(join(tmpdir(), 'electra-brand-'))
try {
	for (const [source, out, size, transparent] of exports) {
		render(join(BRAND_DIR, source), out, size, transparent, workDir)
		console.log(`${size}px  ${out.replace(`${ROOT}/`, '')}`)
	}
} finally {
	rmSync(workDir, { recursive: true, force: true })
}
