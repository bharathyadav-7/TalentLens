export const GMAIL_REGEX = /^[a-z0-9._%+-]+@gmail\.com$/i;

export function isGmailAddress(email = '') {
  return GMAIL_REGEX.test(email.trim());
}

export function evaluatePasswordRules(password = '') {
  const rules = [
    {
      id: 'length',
      label: '8 to 64 characters',
      passed: password.length >= 8 && password.length <= 64,
    },
    {
      id: 'upper',
      label: 'At least one uppercase letter (A–Z)',
      passed: /[A-Z]/.test(password),
    },
    {
      id: 'lower',
      label: 'At least one lowercase letter (a–z)',
      passed: /[a-z]/.test(password),
    },
    {
      id: 'number',
      label: 'At least one number (0–9)',
      passed: /[0-9]/.test(password),
    },
    {
      id: 'special',
      label: 'At least one special character (!@#$...)',
      passed: /[^A-Za-z0-9]/.test(password),
    },
  ];

  const allPassed = rules.every((r) => r.passed);
  const firstError = rules.find((r) => !r.passed)?.label || '';

  return { rules, allPassed, firstError };
}
