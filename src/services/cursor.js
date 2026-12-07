export function encodeCursor(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

export function decodeCursor(cursor, schema) {
  if (!cursor) return undefined;
  try {
    const value = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
    const result = schema.safeParse(value);
    if (result.success) return result.data;
  } catch {
    // Return the same client-facing error for malformed base64 and invalid payloads.
  }
  const error = new Error('Invalid pagination cursor');
  error.status = 400;
  throw error;
}
