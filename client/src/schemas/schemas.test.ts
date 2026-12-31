import { describe, expect, it } from 'vitest'
import { brandFormSchema } from './brand-form'
import { customerFormSchema } from './customer-form'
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
  country: 'BG',
  city: 'Sofia',
  isActive: true,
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

describe('brandFormSchema', () => {
  it('needs a name of at least 2 characters', () => {
    expect(errorsOf(brandFormSchema, { name: 'A' })).toEqual({
      name: ['validation.nameTooShort'],
    })
    expect(errorsOf(brandFormSchema, { name: 'Acme' })).toEqual({})
  })

  it('accepts an empty website or an http or https link', () => {
    for (const url of ['', 'https://acme.example.com', 'http://acme.test']) {
      expect(errorsOf(brandFormSchema, { name: 'Acme', url }), url).toEqual({})
    }
  })

  it.each(['acme', 'javascript:alert(1)', 'ftp://acme.example.com'])(
    'rejects %s as the website',
    (url) => {
      expect(errorsOf(brandFormSchema, { name: 'Acme', url })).toEqual({
        url: ['validation.url'],
      })
    },
  )

  it('limits the description to 150 characters, as the API does', () => {
    expect(
      errorsOf(brandFormSchema, { name: 'Acme', description: 'x'.repeat(151) }),
    ).toEqual({ description: ['validation.tooLong'] })
  })
})

describe('customerFormSchema', () => {
  it('accepts a valid customer, without a password', () => {
    expect(errorsOf(customerFormSchema, validCustomer)).toEqual({})
  })

  it('accepts one without an address, but not half of one', () => {
    const none = { ...validCustomer, country: '', city: '' }
    expect(errorsOf(customerFormSchema, none)).toEqual({})
    expect(errorsOf(customerFormSchema, { ...none, address: 'A 1' })).toEqual({
      country: ['validation.countryRequired'],
      city: ['validation.nameTooShort'],
    })
  })

  it('accepts an optional birth date', () => {
    expect(
      errorsOf(customerFormSchema, {
        ...validCustomer,
        birthDate: new Date(2000, 9, 20),
      }),
    ).toEqual({})
  })

  it('rejects a birth date in the future', () => {
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    expect(
      errorsOf(customerFormSchema, { ...validCustomer, birthDate: tomorrow }),
    ).toEqual({ birthDate: ['validation.dateInFuture'] })
  })

  it('reports each invalid field with its message', () => {
    expect(
      errorsOf(customerFormSchema, {
        ...validCustomer,
        email: 'jane',
        firstName: 'J',
        country: '',
        gender: 'other',
      }),
    ).toEqual({
      email: ['validation.email'],
      firstName: ['validation.nameTooShort'],
      country: ['validation.countryRequired'],
      gender: [expect.any(String)],
    })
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
        isOwnPassword: false,
        currentPassword: '',
      }),
    ).toEqual({ confirmPassword: ['validation.passwordsDoNotMatch'] })
  })

  it('need the current password only for your own password', () => {
    const values = {
      password: validPassword,
      confirmPassword: validPassword,
      currentPassword: '',
    }
    expect(
      errorsOf(changePasswordFormSchema, { ...values, isOwnPassword: true }),
    ).toEqual({ currentPassword: ['validation.required'] })
    expect(
      errorsOf(changePasswordFormSchema, { ...values, isOwnPassword: false }),
    ).toEqual({})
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

describe('the limits of the API', () => {
  const long = (length: number) => 'x'.repeat(length)

  it.each([
    ['userCreateFormSchema', userCreateFormSchema, validUser],
    ['customerFormSchema', customerFormSchema, validCustomer],
  ])('%s takes no more than the API does', (_name, schema, valid) => {
    const fits = {
      ...valid,
      firstName: long(100),
      lastName: long(100),
      phone: long(200),
      address: long(200),
    }
    expect(errorsOf(schema, fits)).toEqual({})
    const tooLong = {
      ...fits,
      firstName: long(101),
      lastName: long(101),
      phone: long(201),
      address: long(201),
    }
    expect(errorsOf(schema, tooLong)).toEqual({
      firstName: ['validation.tooLong'],
      lastName: ['validation.tooLong'],
      phone: ['validation.tooLong'],
      address: ['validation.tooLong'],
    })
    // The API trims it before it counts
    expect(errorsOf(schema, { ...valid, firstName: ' A ' })).toEqual({
      firstName: ['validation.nameTooShort'],
    })
  })
})
