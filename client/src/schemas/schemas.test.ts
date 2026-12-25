import { describe, expect, it } from 'vitest'
import { brandFormSchema } from './brand-form'
import { customerCreateFormSchema } from './customer-form'
import { loginFormSchema } from './login-form'
import {
  changePasswordFormSchema,
  profileFormSchema,
  userCreateFormSchema,
} from './user-form'
import type { ZodType } from 'zod'

// The forms show these messages to the user, so the tests check them
// exactly, field by field.
function errorsOf(schema: ZodType, value: unknown) {
  const result = schema.safeParse(value)
  if (result.success) return {}
  const errors: Record<string, Array<string>> = {}
  for (const issue of result.error.issues) {
    const field = issue.path.join('.')
    ;(errors[field] ??= []).push(issue.message)
  }
  return errors
}

const validPassword = 'Secret123'

const validCustomer = {
  email: 'jane@example.com',
  firstName: 'Jane',
  lastName: 'Doe',
  country: 'bg',
  city: 'Sofia',
  isActive: true,
  password: validPassword,
  confirmPassword: validPassword,
}

const validUser = {
  email: 'admin@example.com',
  firstName: 'Ann',
  lastName: 'Smith',
  role: 'administrator',
  permissions: ['view_users'],
  isActive: true,
  password: validPassword,
  confirmPassword: validPassword,
}

describe('loginFormSchema', () => {
  // The messages are translation keys, which the form translates
  it('accepts an email and a password of any length', () => {
    expect(
      errorsOf(loginFormSchema, { email: 'a@example.com', password: 'a' }),
    ).toEqual({})
  })

  it('rejects an invalid email', () => {
    expect(
      errorsOf(loginFormSchema, { email: 'not-an-email', password: 'abcdefg' }),
    ).toEqual({ email: ['validation.email'] })
  })

  it('needs a password', () => {
    expect(
      errorsOf(loginFormSchema, { email: 'a@example.com', password: '' }),
    ).toEqual({ password: ['validation.required'] })
  })
})

describe('brandFormSchema', () => {
  it('needs a name of at least 2 characters', () => {
    expect(errorsOf(brandFormSchema, { name: 'A' })).toEqual({
      name: ['Must be at least 2 characters'],
    })
    expect(errorsOf(brandFormSchema, { name: 'Acme' })).toEqual({})
  })
})

describe('customerCreateFormSchema', () => {
  it('accepts a valid customer', () => {
    expect(errorsOf(customerCreateFormSchema, validCustomer)).toEqual({})
  })

  it('accepts an optional birth date', () => {
    expect(
      errorsOf(customerCreateFormSchema, {
        ...validCustomer,
        birthDate: new Date(2000, 9, 20),
      }),
    ).toEqual({})
  })

  it('reports each invalid field with its message', () => {
    expect(
      errorsOf(customerCreateFormSchema, {
        ...validCustomer,
        email: 'jane',
        firstName: 'J',
        country: '',
        gender: 'other',
      }),
    ).toEqual({
      email: ['Invalid email address'],
      firstName: ['Must be at least 2 characters'],
      country: ['Must select country'],
      gender: [expect.any(String)],
    })
  })

  it.each([
    ['short', 'Ab1', 'Must be at least 8 characters'],
    ['no upper case', 'secret123', 'Enter at least one upper case letter'],
    ['no lower case', 'SECRET123', 'Enter at least one lower case letter'],
    ['no digit', 'SecretPass', 'Enter at least one digit'],
  ])('rejects a password with %s', (_case, password, message) => {
    const errors = errorsOf(customerCreateFormSchema, {
      ...validCustomer,
      password,
      confirmPassword: password,
    })
    expect(errors.password).toContain(message)
  })

  it('reports a password mismatch on confirmPassword', () => {
    expect(
      errorsOf(customerCreateFormSchema, {
        ...validCustomer,
        confirmPassword: 'Other1234',
      }),
    ).toEqual({ confirmPassword: ['Passwords do NOT match'] })
  })
})

describe('user schemas', () => {
  it('accept a valid user', () => {
    expect(errorsOf(userCreateFormSchema, validUser)).toEqual({})
  })

  it('need a role', () => {
    expect(errorsOf(userCreateFormSchema, { ...validUser, role: '' })).toEqual({
      role: ['validation.roleRequired'],
    })
  })

  it('check the password mismatch when changing the password', () => {
    expect(
      errorsOf(changePasswordFormSchema, {
        password: validPassword,
        confirmPassword: 'Other1234',
        sendEmail: true,
      }),
    ).toEqual({ confirmPassword: ['validation.passwordsDoNotMatch'] })
  })

  it('report each invalid field with its translation key', () => {
    expect(
      errorsOf(userCreateFormSchema, {
        ...validUser,
        email: 'ann',
        lastName: 'S',
      }),
    ).toEqual({
      email: ['validation.email'],
      lastName: ['validation.nameTooShort'],
    })
  })

  it.each([
    ['short', 'Ab1', 'validation.passwordTooShort'],
    ['no upper case', 'secret123', 'validation.passwordUppercase'],
    ['no lower case', 'SECRET123', 'validation.passwordLowercase'],
    ['no digit', 'SecretPass', 'validation.passwordDigit'],
  ])('reject a password with %s', (_case, password, key) => {
    const errors = errorsOf(userCreateFormSchema, {
      ...validUser,
      password,
      confirmPassword: password,
    })
    expect(errors.password).toContain(key)
  })

  it('leave role, permissions and password out of the profile', () => {
    expect(
      errorsOf(profileFormSchema, {
        email: 'ann@example.com',
        firstName: 'Ann',
        lastName: 'Smith',
      }),
    ).toEqual({})
  })
})
