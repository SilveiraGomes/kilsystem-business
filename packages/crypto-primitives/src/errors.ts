export type CryptoPrimitiveErrorCode =
  | 'JSON_INVALID_UTF8'
  | 'JSON_INVALID_SYNTAX'
  | 'JSON_DUPLICATE_PROPERTY'
  | 'JSON_NOT_IJSON'
  | 'JSON_LIMIT_EXCEEDED'
  | 'JCS_INVALID_VALUE'
  | 'BASE64URL_INVALID'
  | 'BASE64URL_NON_CANONICAL'
  | 'BASE64URL_LENGTH_MISMATCH'
  | 'INSTANT_INVALID'
  | 'DOMAIN_INVALID'
  | 'DIGEST_INVALID';

const ERROR_MESSAGES = Object.freeze({
  JSON_INVALID_UTF8: 'Invalid JSON encoding.',
  JSON_INVALID_SYNTAX: 'Invalid JSON syntax.',
  JSON_DUPLICATE_PROPERTY: 'Duplicate JSON property.',
  JSON_NOT_IJSON: 'Value is not valid I-JSON.',
  JSON_LIMIT_EXCEEDED: 'JSON limit exceeded.',
  JCS_INVALID_VALUE: 'Value cannot be canonicalized.',
  BASE64URL_INVALID: 'Invalid Base64url input.',
  BASE64URL_NON_CANONICAL: 'Non-canonical Base64url input.',
  BASE64URL_LENGTH_MISMATCH: 'Base64url length mismatch.',
  INSTANT_INVALID: 'Invalid KIL instant.',
  DOMAIN_INVALID: 'Invalid digest domain input.',
  DIGEST_INVALID: 'Invalid digest input.',
} satisfies Readonly<Record<CryptoPrimitiveErrorCode, string>>);

export class CryptoPrimitiveError extends Error {
  readonly code: CryptoPrimitiveErrorCode;

  constructor(code: CryptoPrimitiveErrorCode) {
    super(ERROR_MESSAGES[code]);
    this.name = 'CryptoPrimitiveError';
    this.code = code;
  }
}
