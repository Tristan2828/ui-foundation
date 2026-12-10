// Where a 422 on the sign-in and Create Account forms shows
// (placeFieldErrors, src/lib/form-errors.ts): on the field it names when
// the form has that field, and as one message for the whole form
// otherwise. A 422 with a sentence and no fields (the server refusing a
// rule, FastAPI's HTTPException shape) used to show nothing at all.
import { describe, expect, it } from 'vitest'
import { toAppError } from '../src/api/gateway/errors'
import { placeFieldErrors } from '../src/lib/form-errors'

const FIELDS = { email: '', password: '' }

function place(fieldErrors: Record<string, string[]>) {
  const placed: [string, string][] = []
  const leftOver = placeFieldErrors(fieldErrors, FIELDS, (field, message) => void placed.push([field, message]))
  return { placed, leftOver }
}

describe('placeFieldErrors', () => {
  it('a 422 with a sentence and no fields is left for the whole form', () => {
    const error = toAppError(422, { detail: 'Sign-ups are closed on this server.' })
    expect(place(error.fieldErrors!)).toEqual({ placed: [], leftOver: true })
  })

  it("puts each field's first message on the field", () => {
    expect(place({ email: ['Not an email address', 'Too long'] })).toEqual({
      placed: [['email', 'Not an email address']],
      leftOver: false,
    })
  })

  it("a field the form doesn't have is left for the whole form, and the rest still placed", () => {
    expect(place({ password: ['Too short'], inviteCode: ['Required'] })).toEqual({
      placed: [['password', 'Too short']],
      leftOver: true,
    })
  })
})
