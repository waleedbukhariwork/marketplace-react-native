export const queryKeys = {
	profile: {
		all: ['profile'] as const,
		own: (userId: string) => ['profile', 'own', userId] as const,
	},
} as const
