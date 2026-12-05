export interface CustomImage {
  id: string
  name: string
  url: string
}

export const CUSTOM_IMAGES: readonly CustomImage[] = [
  { id: 'sbuga', name: 'Sbuga', url: '/custom/sbuga.png' },
]
