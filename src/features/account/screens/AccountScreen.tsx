import { router } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { ScreenHeader } from '@/components/shared/ScreenHeader'
import {
	AppText,
	Avatar,
	Button,
	Column,
	Screen,
	SettingsRow,
	SettingsSection,
} from '@/components/ui'
import { routes } from '@/config/routes'
import { SignOutButton } from '@/features/auth/components/SignOutButton'
import { useAppRoute } from '@/features/auth/hooks/useAppRoute'
import { BuyerCityPickerSheet } from '@/features/catalog/components/CityPickerSheet'
import { useBuyerCityId } from '@/features/catalog/hooks/buyerCity'
import { useCities } from '@/features/catalog/hooks/useDelivery'
import { savedCountText } from '@/features/wishlist/components/wishlistLabels'
import { useWishlistIds } from '@/features/wishlist/hooks/useWishlist'
import { copy } from '@/i18n'
import { radius, spacing, useThemedStyles, type Theme } from '@/theme'

import { AccountHeader } from '../components/AccountHeader'
import { AppVersion, HelpAndLegal } from '../components/HelpAndLegal'
import { OrdersSummary } from '../components/OrdersSummary'

const t = copy.account

export function AccountScreen() {
	const route = useAppRoute()
	return route === 'guest' ? <GuestAccount /> : <SignedInAccount />
}

/** A sign-in card and help: everything else needs an account (sellers choose at sign-up). */
function GuestAccount() {
	const styles = useThemedStyles(createStyles)
	return (
		<Screen scroll edges={['top', 'left', 'right']}>
			<ScreenHeader title={t.title} />
			<Column gap='xxl'>
				<View style={styles.welcome}>
					<Avatar initials={null} />
					<Column gap='xs'>
						<AppText variant='headline' align='center' accessibilityRole='header'>
							{t.guestTitle}
						</AppText>
						<AppText variant='callout' color='textSecondary' align='center'>
							{t.guestDescription}
						</AppText>
					</Column>
					<Column gap='sm' style={styles.actions}>
						<Button label={t.signIn} onPress={() => router.push(routes.signIn)} />
						<Button
							label={t.createAccount}
							variant='secondary'
							onPress={() =>
								router.push({ pathname: routes.signUp, params: { accountType: 'customer' } })
							}
						/>
					</Column>
				</View>
				<HelpAndLegal />
				<AppVersion />
			</Column>
		</Screen>
	)
}

function SignedInAccount() {
	const savedIds = useWishlistIds()
	const [cityPickerOpen, setCityPickerOpen] = useState(false)
	return (
		<>
			<Screen scroll edges={['top', 'left', 'right']}>
				<ScreenHeader title={t.title} />
				<Column gap='xxl'>
					<AccountHeader />
					<OrdersSummary />
					<SettingsSection title={t.shopping}>
						<SettingsRow
							icon={{ ios: 'heart', android: 'favorite_border', web: 'favorite_border' }}
							label={t.wishlist}
							value={savedCountText(savedIds.data?.size ?? 0)}
							onPress={() => router.push(routes.shopWishlist)}
						/>
						<SettingsRow
							icon={{ ios: 'mappin.and.ellipse', android: 'location_on', web: 'location_on' }}
							label={t.addresses}
							onPress={() => router.push(routes.shopAddresses)}
						/>
					</SettingsSection>
					<SettingsSection title={t.settings}>
						<SettingsRow
							icon={{ ios: 'person', android: 'person', web: 'person' }}
							label={t.profile}
							onPress={() => router.push(routes.shopProfile)}
						/>
						<SettingsRow
							icon={{ ios: 'lock', android: 'lock', web: 'lock' }}
							label={t.security}
							onPress={() => router.push(routes.shopSecurity)}
						/>
						<SettingsRow
							icon={{ ios: 'bell', android: 'notifications', web: 'notifications' }}
							label={t.notifications}
							onPress={() => router.push(routes.shopNotifications)}
						/>
						<DeliveryCityRow onPress={() => setCityPickerOpen(true)} />
					</SettingsSection>
					<HelpAndLegal />
					<SignOutButton />
					<AppVersion />
				</Column>
			</Screen>
			{/* Outside the scroll view: RN routes a Modal's touches through its React ancestors (ADR-048). */}
			{cityPickerOpen ? <BuyerCityPickerSheet onClose={() => setCityPickerOpen(false)} /> : null}
		</>
	)
}

/** The city used for delivery dates and fees on this device (not an address). */
function DeliveryCityRow({ onPress }: { onPress: () => void }) {
	const cityId = useBuyerCityId()
	const cities = useCities({ enabled: cityId !== null })
	const city = cities.data?.find((candidate) => candidate.id === cityId)
	// A saved city that is no longer served reads as unset.
	const cityName = cityId === null || (cities.isSuccess && !city) ? t.deliveryCityUnset : city?.name

	return (
		<SettingsRow
			icon={{ ios: 'location', android: 'near_me', web: 'near_me' }}
			label={t.deliveryCity}
			value={cityName}
			accessibilityHint={t.deliveryCityHint}
			onPress={onPress}
		/>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		welcome: {
			alignItems: 'center',
			gap: spacing.lg,
			padding: spacing.xl,
			borderRadius: radius.lg,
			backgroundColor: colors.surface,
		},
		actions: { alignSelf: 'stretch' },
	})
