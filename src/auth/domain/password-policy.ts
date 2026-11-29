/** At least 8 characters with a letter and a number (spec: Password policy). */
export const isStrongPassword = (password: string) =>
  password.length >= 8 && /\p{L}/u.test(password) && /\d/.test(password);
