import type { GalleryEntry } from '../../app/deck.js'
import type { Image } from './images.js'

const own: GalleryEntry['own'] = {
  command: 'images_list',
  input: () => ({ limit: 1 }),
  isEmpty: ({ images }: { images: Image[] }) => images.length === 0,
}

export const gallery: Record<string, GalleryEntry> = {
  image: {
    group: 'Pictures',
    about: 'One picture, with a caption if you like.',
    icon: 'picture',
    suggested: 9,
    settings: ({ images }: { images: Image[] }) => ({ image: images[0]?.id ?? '' }),
    own,
  },
  image_rotation: {
    group: 'Pictures',
    about: 'Several pictures, one at a time.',
    icon: 'picture',
    own,
  },
}
