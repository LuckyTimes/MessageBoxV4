import { z } from 'zod';

export const AccountType = z.enum(['owner', 'practitioner', 'admin']);
export type AccountType = z.infer<typeof AccountType>;

export const AccountStatus = z.enum(['active', 'blocked', 'deleted']);
export type AccountStatus = z.infer<typeof AccountStatus>;

export const LoginEmail = z.string().trim().toLowerCase().max(254).pipe(z.email());
export type LoginEmail = z.infer<typeof LoginEmail>;

export const LoginPassword = z
  .string()
  .refine((value) => value.isWellFormed(), 'Пароль содержит некорректные символы Unicode')
  .refine((value) => {
    const length = Array.from(value).length;
    return length >= 1 && length <= 64;
  }, 'Пароль должен содержать от 1 до 64 символов');
export type LoginPassword = z.infer<typeof LoginPassword>;

export const NewPassword = LoginPassword.refine(
  (value) => Array.from(value).length >= 12,
  'Новый пароль должен содержать от 12 до 64 символов',
);
export type NewPassword = z.infer<typeof NewPassword>;

export const PractitionerName = z
  .string()
  .trim()
  .refine((value) => value.isWellFormed(), 'Имя содержит некорректные символы Unicode')
  .refine((value) => !value.includes('\0'), 'Имя содержит недопустимые символы')
  .refine((value) => {
    const length = Array.from(value).length;
    return length >= 1 && length <= 200;
  }, 'Имя мастера должно содержать от 1 до 200 символов');
export type PractitionerName = z.infer<typeof PractitionerName>;

export const AccountResponse = z.strictObject({
  id: z.uuid(),
  type: AccountType,
  email: LoginEmail,
  status: AccountStatus,
});
export type AccountResponse = z.infer<typeof AccountResponse>;

export const CreateAccountRequest = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('owner'),
    email: LoginEmail,
    password: NewPassword,
  }),
  z.strictObject({
    type: z.literal('practitioner'),
    email: LoginEmail,
    password: NewPassword,
    name: PractitionerName,
    citySelectionToken: z.string().min(1).max(16384),
  }),
]);
export type CreateAccountRequest = z.infer<typeof CreateAccountRequest>;

export const AccountParams = z.strictObject({
  id: z.uuid(),
});
export type AccountParams = z.infer<typeof AccountParams>;

export const UpdateAccountCredentialsRequest = z
  .strictObject({
    email: LoginEmail.optional(),
    password: NewPassword.optional(),
  })
  .refine(
    (value) => value.email !== undefined || value.password !== undefined,
    'Укажите email или новый пароль',
  );
export type UpdateAccountCredentialsRequest = z.infer<typeof UpdateAccountCredentialsRequest>;

export const AccountListQuery = z.strictObject({
  q: z
    .string()
    .trim()
    .max(200)
    .refine((value) => !value.includes('\0'), 'Недопустимый символ поиска')
    .optional(),
  type: AccountType.optional(),
  status: AccountStatus.optional(),
  offset: z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER).default(0),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
export type AccountListQuery = z.infer<typeof AccountListQuery>;
export const AccountListResponse = z.strictObject({
  items: z.array(AccountResponse),
  total: z.number().int().nonnegative(),
});
export type AccountListResponse = z.infer<typeof AccountListResponse>;
