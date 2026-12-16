/** A secret a header can carry: printable ASCII without leading or trailing spaces, as the gateway accepts it. */
export const SECRET = /^[\x21-\x7e](?:[\x20-\x7e]*[\x21-\x7e])?$/u;
