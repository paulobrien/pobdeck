import { example, type DeckModule } from '../../worker/modules.js'
import { NOTE } from './records.js'

const EMPTY = {
  parent: null,
  cover: null,
  favourite: false,
  archived: false,
  template: 'none',
} as const

export const examples: DeckModule['examples'] = ({ say }) => [
  example(NOTE, 'example-pancakes', {
    ...EMPTY,
    tags: [],
    title: say('Weekend pancakes'),
    icon: '🥞',
    text: [
      `## ${say('Ingredients')}`,
      '',
      `- [ ] ${say('150 g plain flour')}`,
      `- [ ] ${say('2 eggs')}`,
      `- [ ] ${say('300 ml milk')}`,
      '',
      `## ${say('Method')}`,
      '',
      `1. ${say('Whisk everything until smooth.')}`,
      `2. ${say('Rest for 20 minutes, then fry in a little butter.')}`,
    ].join('\n'),
  }),
  example(NOTE, 'example-welcome', {
    ...EMPTY,
    tags: [],
    title: say('Welcome to your notes'),
    icon: '👋',
    text: say('Notes can have **formatting**, lists, pictures and tags. Open one to change it.'),
  }),
]
