import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Coach } from './coach.ts'

const rep = (number: number, ...messages: string[]) => ({
  name: 'Squat',
  partial: false,
  partialMessage: 'Rep not counted: go deeper',
  rep: { number, score: 100, duration: 2, minAngle: 80, failed: [], messages },
})
const partial = { name: 'Squat', partial: true, partialMessage: 'Rep not counted: go deeper' }
const quiet = { name: 'Squat', partial: false }

test('counts good reps and stays silent between them', () => {
  const coach = new Coach(false)
  assert.deepEqual([quiet, rep(1), quiet, rep(2)].map((moment) => coach.next(moment)), [undefined, '1', undefined, '2'])
})

test('says a repeated correction once every three reps', () => {
  const coach = new Coach(false)
  const said = [1, 2, 3, 4].map((number) => coach.next(rep(number, 'Go deeper')))
  assert.deepEqual(said, ['1, go deeper', '2', '3', '4, go deeper'])
})

test('a different mistake or a good rep in between is corrected right away', () => {
  const coach = new Coach(false)
  const moments = [rep(1, 'Go deeper'), rep(2, 'Keep your chest up'), rep(3), rep(4, 'Keep your chest up', 'Other')]
  assert.deepEqual(moments.map((moment) => coach.next(moment)), ['1, go deeper', '2, keep your chest up', '3', '4, keep your chest up'])
})

test('always says that a rep was not counted', () => {
  const coach = new Coach(false)
  assert.deepEqual([partial, partial].map((moment) => coach.next(moment)), ['Not counted, go deeper', 'Not counted'])
})

test('the first uncounted rep says why, even right after the same correction', () => {
  const coach = new Coach(false)
  assert.deepEqual([rep(1, 'Go deeper'), partial].map((moment) => coach.next(moment)), ['1, go deeper', 'Not counted, go deeper'])
})

test('announces the detected exercise once, and again if it changes', () => {
  const coach = new Coach(true)
  const moments = [{ partial: false }, rep(1, 'Go deeper'), rep(2), { name: 'Lunge', partial: false }]
  assert.deepEqual(moments.map((moment) => coach.next(moment)), [undefined, 'Looks like Squat, go deeper', '2', 'Looks like Lunge'])
})
