// Builds the local seed images: supabase/seed-assets/product-images/seed/<key>/<width>.webp.
// Each pool key (catalog.json → category `images`) uses the stock photo listed for it in
// image-credits.json, verified by SHA-256, or a generated placeholder when none is listed.
// Rendering uses headless Chrome (no extra dependencies). Override its path with CHROME_PATH.
// LOCAL DEVELOPMENT ONLY: `supabase start`, `db reset` and `seed buckets` load these files into
// the local Storage bucket. Nothing here talks to a hosted project.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const ASSETS = join(ROOT, 'supabase/seed-assets')
const OUT_DIR = join(ASSETS, 'product-images/seed')
const CACHE_DIR = join(ASSETS, 'download-cache')
const CHROME =
	process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
// Must match appConfig.images.renditionWidths in the app.
const WIDTHS = [320, 640, 1280]
const MAX_DOWNLOAD_BYTES = 15 * 1024 * 1024
const ALLOWED_HOSTS = new Set(['images.unsplash.com', 'unsplash.com', 'images.pexels.com'])

const catalog = JSON.parse(readFileSync(join(ROOT, 'scripts/seed/catalog.json'), 'utf8'))
const credits = JSON.parse(readFileSync(join(ROOT, 'scripts/seed/image-credits.json'), 'utf8'))
const photos = new Map(credits.photos.map((photo) => [photo.key, photo]))

// Device outlines on a 96×96 grid for placeholders, by category icon key.
const GLYPHS = {
	phones: 'M34 14h28a6 6 0 0 1 6 6v56a6 6 0 0 1-6 6H34a6 6 0 0 1-6-6V20a6 6 0 0 1 6-6zM43 74h10',
	tablets: 'M22 12h52a6 6 0 0 1 6 6v60a6 6 0 0 1-6 6H22a6 6 0 0 1-6-6V18a6 6 0 0 1 6-6zM44 76h8',
	laptops: 'M22 26h52a4 4 0 0 1 4 4v32H18V30a4 4 0 0 1 4-4zM10 66h76l-4 6H14z',
	audio: 'M20 58v-10a28 28 0 0 1 56 0v10M16 56h10v20H16zM70 56h10v20H70z',
	speakers:
		'M30 12h36a6 6 0 0 1 6 6v60a6 6 0 0 1-6 6H30a6 6 0 0 1-6-6V18a6 6 0 0 1 6-6zM48 62a12 12 0 1 0 0-24 12 12 0 0 0 0 24zM48 28h.01',
	wearables:
		'M36 32h24a6 6 0 0 1 6 6v20a6 6 0 0 1-6 6H36a6 6 0 0 1-6-6V38a6 6 0 0 1 6-6zM38 32l3-14h14l3 14M38 64l3 14h14l3-14',
	power:
		'M32 16h32a6 6 0 0 1 6 6v52a6 6 0 0 1-6 6H32a6 6 0 0 1-6-6V22a6 6 0 0 1 6-6zM50 30l-8 16h12l-8 16',
	accessories: 'M30 20h16v20H30zM34 40v16a14 14 0 0 0 28 0V30M62 30h-6V18h12v12h-6',
	appliances:
		'M12 30h72a6 6 0 0 1 6 6v18a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6V36a6 6 0 0 1 6-6zM20 50h56M30 66v6M48 66v6M66 66v6',
	tv: 'M12 22h72a4 4 0 0 1 4 4v40a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4V26a4 4 0 0 1 4-4zM36 78h24',
	gaming:
		'M28 36h40a14 14 0 0 1 0 28c-6 0-9-6-14-6H42c-5 0-8 6-14 6a14 14 0 0 1 0-28zM30 44v12M24 50h12M64 46h.01M70 52h.01',
}

function sha256(buffer) {
	return createHash('sha256').update(buffer).digest('hex')
}

function mimeOf(buffer) {
	if (buffer[0] === 0xff && buffer[1] === 0xd8) return 'image/jpeg'
	if (buffer.subarray(0, 4).toString('hex') === '89504e47') return 'image/png'
	if (buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP') {
		return 'image/webp'
	}
	return null
}

async function loadPhoto(photo) {
	const cached = join(CACHE_DIR, `${photo.key}.bin`)
	let buffer = existsSync(cached) ? readFileSync(cached) : null
	if (!buffer || sha256(buffer) !== photo.sha256) {
		const url = new URL(photo.download)
		if (url.protocol !== 'https:' || !ALLOWED_HOSTS.has(url.hostname)) {
			throw new Error(
				`${photo.key}: downloads are allowed only from ${[...ALLOWED_HOSTS].join(', ')}`,
			)
		}
		const response = await fetch(url, { redirect: 'follow' })
		if (!response.ok) throw new Error(`${photo.key}: download failed with HTTP ${response.status}`)
		const length = Number(response.headers.get('content-length') ?? 0)
		if (length > MAX_DOWNLOAD_BYTES) throw new Error(`${photo.key}: file is larger than allowed`)
		buffer = Buffer.from(await response.arrayBuffer())
		if (buffer.length > MAX_DOWNLOAD_BYTES)
			throw new Error(`${photo.key}: file is larger than allowed`)
		mkdirSync(CACHE_DIR, { recursive: true })
		writeFileSync(cached, buffer)
	}
	// A changed upstream file must never slip into the seed unnoticed.
	const digest = sha256(buffer)
	if (digest !== photo.sha256) {
		throw new Error(`${photo.key}: SHA-256 mismatch (expected ${photo.sha256}, got ${digest})`)
	}
	const mime = mimeOf(buffer)
	if (!mime) throw new Error(`${photo.key}: not a JPEG, PNG or WebP image`)
	return `data:${mime};base64,${buffer.toString('base64')}`
}

function page({ source, glyph, label }) {
	return `<!doctype html><meta charset="utf-8"><body><pre id="out"></pre><script>
const WIDTHS = ${JSON.stringify(WIDTHS)}
const SOURCE = ${JSON.stringify(source)}
const GLYPH = ${JSON.stringify(glyph)}
const LABEL = ${JSON.stringify(label)}
function draw(image) {
	const out = {}
	for (const width of WIDTHS) {
		const canvas = document.createElement('canvas')
		canvas.width = width
		canvas.height = width
		const g = canvas.getContext('2d')
		g.imageSmoothingQuality = 'high'
		if (image) {
			g.fillStyle = '#FFFFFF'
			g.fillRect(0, 0, width, width)
			const scale = Math.min(width / image.naturalWidth, width / image.naturalHeight) * 0.92
			const w = image.naturalWidth * scale
			const h = image.naturalHeight * scale
			g.drawImage(image, (width - w) / 2, (width - h) / 2, w, h)
		} else {
			g.fillStyle = '#EEF3FF'
			g.fillRect(0, 0, width, width)
			g.save()
			const size = width * 0.5
			g.translate((width - size) / 2, width * 0.16)
			g.scale(size / 96, size / 96)
			g.strokeStyle = '#1D4ED8'
			g.lineWidth = 3
			g.lineCap = 'round'
			g.lineJoin = 'round'
			g.stroke(new Path2D(GLYPH))
			g.restore()
			g.fillStyle = '#14171F'
			g.font = '600 ' + Math.round(width * 0.07) + 'px -apple-system, system-ui, sans-serif'
			g.textAlign = 'center'
			g.fillText(LABEL, width / 2, width * 0.84)
		}
		out[width] = canvas.toDataURL('image/webp', 0.82)
	}
	document.getElementById('out').textContent = JSON.stringify(out)
}
if (SOURCE) {
	const image = new Image()
	image.onload = () => draw(image)
	image.onerror = () => { document.getElementById('out').textContent = 'ERROR' }
	image.src = SOURCE
} else {
	draw(null)
}
</script>`
}

function render(html, workDir, key) {
	const file = join(workDir, `${key}.html`)
	writeFileSync(file, html)
	const dom = execFileSync(
		CHROME,
		[
			'--headless=new',
			'--disable-gpu',
			'--no-first-run',
			'--no-default-browser-check',
			'--virtual-time-budget=20000',
			'--dump-dom',
			pathToFileURL(file).href,
		],
		{ maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] },
	).toString()
	const match = dom.match(/<pre id="out">([\s\S]*?)<\/pre>/)
	const payload = match?.[1]?.replaceAll('&quot;', '"').replaceAll('&amp;', '&') ?? ''
	if (!payload.startsWith('{')) throw new Error(`${key}: rendering failed`)
	return JSON.parse(payload)
}

if (!existsSync(CHROME)) {
	throw new Error(`Chrome not found at ${CHROME}. Set CHROME_PATH.`)
}

const pool = catalog.categories.flatMap((top) =>
	top.children.flatMap((leaf) =>
		leaf.images.map((key) => ({
			key,
			label: leaf.name,
			glyph: GLYPHS[leaf.icon] ?? GLYPHS.phones,
		})),
	),
)
const unknown = [...photos.keys()].filter((key) => !pool.some((item) => item.key === key))
if (unknown.length > 0)
	throw new Error(`image-credits.json lists unknown keys: ${unknown.join(', ')}`)

const workDir = mkdtempSync(join(tmpdir(), 'electra-seed-images-'))
let fromPhotos = 0
try {
	rmSync(OUT_DIR, { recursive: true, force: true })
	for (const item of pool) {
		const photo = photos.get(item.key)
		const source = photo ? await loadPhoto(photo) : null
		const renditions = render(page({ ...item, source }), workDir, item.key)
		const dir = join(OUT_DIR, item.key)
		mkdirSync(dir, { recursive: true })
		for (const width of WIDTHS) {
			const data = renditions[width]
			if (typeof data !== 'string' || !data.startsWith('data:image/webp;base64,')) {
				throw new Error(`${item.key}: no WebP rendition at ${width}px`)
			}
			writeFileSync(join(dir, `${width}.webp`), Buffer.from(data.split(',')[1], 'base64'))
		}
		if (photo) fromPhotos += 1
	}
} finally {
	rmSync(workDir, { recursive: true, force: true })
}
console.log(
	`Wrote ${pool.length} images (${fromPhotos} stock photos, ${pool.length - fromPhotos} placeholders) to ${OUT_DIR}`,
)
