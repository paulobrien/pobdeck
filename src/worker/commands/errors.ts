import { fillMessage, type MessageValues } from '../../shared/language.js'

/**
 * A refusal the caller can act on. Its message is shown to people and agents. Give anything that
 * varies as a value, such as {count}, so that the page can translate the rest.
 */
export class CommandError extends Error {
  constructor(
    readonly code: 'not_found' | 'conflict' | 'invalid_input',
    readonly template: string,
    readonly values: MessageValues = {},
  ) {
    super(fillMessage(template, values))
    this.name = 'CommandError'
  }
}
