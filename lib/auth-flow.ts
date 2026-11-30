const authErrors = {
  credentials: 'Invalid username, email, or password.',
  administrator: 'This account does not have administrator access.',
  student: 'Use a student account to sign in for this event.',
  invalid: 'Check your sign-in details and try again.',
  registration_invalid: 'Check your school email, student ID, and the other required fields.',
  password_mismatch: 'Passwords must match.',
  account_exists: 'An account already uses that email or student ID.',
  unavailable: 'Sign-in is temporarily unavailable. Try again.',
};

export type AuthErrorCode = keyof typeof authErrors;

export function authErrorMessage(code: unknown) {
  return typeof code === 'string' && Object.hasOwn(authErrors, code) ? authErrors[code as AuthErrorCode] : '';
}
