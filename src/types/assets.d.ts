// Metro resolves image imports to an asset reference accepted by <Image source>.
declare module '*.png' {
	import type { ImageSourcePropType } from 'react-native'

	const source: ImageSourcePropType
	export default source
}
