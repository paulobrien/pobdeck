/** The ids of examples start with this, so that they can all be found and cleared. */
export const EXAMPLE = 'example-'

/**
 * Everything written in what a new deck starts with. The page sends these in its language, in this
 * order, because the Worker has only English.
 */
export const EXAMPLE_WORDS = [
  // What stays once the examples are cleared.
  'Home|dashboard',
  'To do',
  'Doing',
  'Done',
  'Get started',
  '[Connect your agent](#/settings/agents)',
  'Ask it to build a dashboard for you',
  '[Add a task](#/tasks) or [follow your calendar](#/calendar)',
  '[Choose a look](#/settings/look), or [turn off what you do not need](#/settings/general)',
  'Delete this list when you are done: press Edit, then the bin',
  'Tasks due',
  'Next up',
  'Today’s habits',
  'Notes',
  'Quick note',
  // Widgets.
  'Walked this month',
  '6 km more than last month',
  'Books read this year',
  'Two more than last year',
  'Hours of sleep',
  'Anything you like',
  'days left this year',
  'Tracked items',
  'Month',
  'Shortcuts',
  'Calendar',
  'Tasks',
  'Habits',
  'Tracker',
  'History',
  // Tasks.
  'Book a dentist appointment',
  'Return the library books',
  'Plan the weekend walk',
  'Choose a route',
  'Check the weather',
  'Sort the holiday photos',
  // Calendar.
  'Coffee with Sam',
  'Corner café',
  'Yoga class',
  'Weekend away',
  // Habits.
  'Go for a walk',
  'Read for 20 minutes',
  // Notes.
  'Weekend pancakes',
  'Ingredients',
  '150 g plain flour',
  '2 eggs',
  '300 ml milk',
  'Method',
  'Whisk everything until smooth.',
  'Rest for 20 minutes, then fry in a little butter.',
  'Welcome to your notes',
  'Notes can have **formatting**, lists, pictures and tags. Open one to change it.',
  // Tracker.
  'Home',
  'Travel',
  'Boiler service',
  'Two dates offered. Which one suits you?',
  'New desk lamp',
  'Out for delivery tomorrow',
  'Train tickets',
  'Cheaper fares go on sale next week',
] as const
export type ExampleWord = (typeof EXAMPLE_WORDS)[number]
/** Gives words in the language of the page. */
export type Say = (english: ExampleWord) => string
