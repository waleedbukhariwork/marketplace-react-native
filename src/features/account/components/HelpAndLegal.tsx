import Constants from 'expo-constants'
import type { SymbolViewProps } from 'expo-symbols'
import { useState } from 'react'
import { Linking } from 'react-native'

import { AppText, Column, InlineMessage, SettingsRow, SettingsSection } from '@/components/ui'
import { appConfig, type SupportLink } from '@/config/app'
import { copy, formatMessage } from '@/i18n'

const t = copy.account.help

const LINKS: readonly { link: SupportLink; icon: SymbolViewProps['name'] }[] = [
	{ link: 'help', icon: { ios: 'questionmark.circle', android: 'help', web: 'help' } },
	{ link: 'terms', icon: { ios: 'doc.text', android: 'description', web: 'description' } },
	{ link: 'privacy', icon: { ios: 'hand.raised', android: 'privacy_tip', web: 'privacy_tip' } },
	{
		link: 'returns',
		icon: { ios: 'arrow.uturn.backward', android: 'assignment_return', web: 'assignment_return' },
	},
]

/** Web pages the owner publishes; a row appears only once its URL is configured. */
export function HelpAndLegal() {
	const [openFailed, setOpenFailed] = useState(false)
	const links = LINKS.flatMap(({ link, icon }) => {
		const url = appConfig.support.urls[link]
		return url ? [{ link, icon, url }] : []
	})
	if (links.length === 0) return null

	const open = (url: string) => {
		setOpenFailed(false)
		Linking.openURL(url).catch(() => setOpenFailed(true))
	}

	return (
		<Column gap='sm'>
			<SettingsSection title={t.title}>
				{links.map(({ link, icon, url }) => (
					<SettingsRow key={link} icon={icon} label={t[link]} external onPress={() => open(url)} />
				))}
			</SettingsSection>
			<InlineMessage message={openFailed ? t.openFailed : null} />
		</Column>
	)
}

export function AppVersion() {
	const version = Constants.expoConfig?.version
	return version ? (
		<AppText variant='caption' color='textSecondary' align='center'>
			{formatMessage(copy.account.version, { version })}
		</AppText>
	) : null
}
