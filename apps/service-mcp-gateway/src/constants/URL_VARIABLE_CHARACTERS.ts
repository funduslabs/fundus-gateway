/**
 * What a URL variable's value may hold besides its own pattern: letters,
 * digits, `.` and `-`, so a value can never change the scheme, user info,
 * path or query of the URL.
 */
export const URL_VARIABLE_CHARACTERS = /^[A-Za-z0-9.-]{1,253}$/u;
