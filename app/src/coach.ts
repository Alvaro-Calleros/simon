import type { RepResult } from './engine/rules.ts'

type Moment = { name?: string; rep?: RepResult; partial: boolean; partialMessage?: string }

const REPEAT_AFTER = 3

const lowerFirst = (text: string) => text[0].toLowerCase() + text.slice(1)

/** Decides what to say in a set. Short on purpose: a rep takes about two seconds. */
export class Coach {
  private readonly announceExercise: boolean
  private announced?: string
  private lastCorrection?: string
  private quietReps = 0

  constructor(announceExercise: boolean) {
    this.announceExercise = announceExercise
  }

  next({ name, rep, partial, partialMessage }: Moment): string | undefined {
    const isNewExercise = this.announceExercise && name !== undefined && name !== this.announced
    if (isNewExercise) this.announced = name
    const lead = isNewExercise ? `Looks like ${name}` : undefined

    if (rep) return this.phrase(lead ?? String(rep.number), rep.messages[0])
    if (partial && partialMessage) return this.phrase('Not counted', partialMessage, partialMessage.replace('Rep not counted: ', ''))
    return lead
  }

  /** The same correction rep after rep is nagging: say it, stay quiet for two reps, then say it again. */
  private phrase(lead: string, message?: string, spoken = message) {
    this.quietReps = message === this.lastCorrection ? this.quietReps + 1 : 0
    this.lastCorrection = message
    return spoken && this.quietReps % REPEAT_AFTER === 0 ? `${lead}, ${lowerFirst(spoken)}` : lead
  }
}
