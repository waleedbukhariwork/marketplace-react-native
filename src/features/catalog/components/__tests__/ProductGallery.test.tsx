import { fireEvent, render, screen } from '@testing-library/react-native'

import type { ProductImage } from '@/features/catalog/types'

import { ProductGallery } from '../ProductGallery'

const image = (alt: string): ProductImage => ({
	alt,
	aspectRatio: 1,
	placeholderColor: null,
	sources: [{ uri: `https://example.com/${alt}.jpg`, width: 800, height: 800 }],
})

it('opens the full-screen photos at the photo the buyer tapped', async () => {
	const onOpenPhoto = jest.fn()
	await render(
		<ProductGallery
			productId='p1'
			title='Phone'
			images={[image('front'), image('back')]}
			onOpenPhoto={onOpenPhoto}
		/>,
	)

	await fireEvent.press(screen.getByRole('imagebutton', { name: 'back, photo 2 of 2' }))

	expect(onOpenPhoto).toHaveBeenCalledWith(1)
})
