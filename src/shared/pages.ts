/** The pages of the modules, in the order they have until the owner chooses another. */
export const PAGES = ['calendar', 'tasks', 'notes', 'habits', 'tracker', 'images'] as const
export type PageName = (typeof PAGES)[number]

/** The modules that the owner can turn off, by the names of their folders. */
export const SWITCHES = [...PAGES, 'live'] as const
export type ModuleName = (typeof SWITCHES)[number]

export interface PageChoice {
  page: PageName
  /** False if it is left out of the side bar. It can still be opened. */
  shown: boolean
}

const isPage = (name: string): name is PageName => (PAGES as readonly string[]).includes(name)

/** Those chosen first, in that order, then the others as they were. */
export function arrangeDashboards<Item extends { id: string }>(
  items: readonly Item[],
  order: readonly string[],
): Item[] {
  const place = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length)
  return items.toSorted((a, b) => place(a.id) - place(b.id))
}

/** Every page once: those chosen first, then the others. Pages that no longer exist are left out. */
export function arrangePages(chosen: readonly { page: string; shown: boolean }[]): PageChoice[] {
  const pages = new Map<PageName, boolean>()
  for (const { page, shown } of chosen) if (isPage(page) && !pages.has(page)) pages.set(page, shown)
  for (const page of PAGES) if (!pages.has(page)) pages.set(page, true)
  return [...pages].map(([page, shown]) => ({ page, shown }))
}
