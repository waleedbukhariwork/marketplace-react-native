import { appConfig } from '../app'

describe('support links', () => {
	it('are unset or secure web addresses', () => {
		for (const url of Object.values(appConfig.support.urls)) {
			if (url !== null) expect(new URL(url).protocol).toBe('https:')
		}
	})
})
