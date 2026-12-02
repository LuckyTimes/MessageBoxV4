export function uniqueCookie(response: Response, name: string): string {
  const values = response.headers.getSetCookie().filter((value) => value.startsWith(name + '='));
  const value = values[0]?.split(';')[0];
  if (values.length !== 1 || !value) throw new Error('Missing unique policy login cookie');
  return value;
}
export async function successfulJson(response: Response, phase: string): Promise<unknown> {
  const status = response.status;
  if (status !== 200) {
    const text = await response.text();
    const code = /"code"\s*:\s*"([A-Z_]{1,64})"/.exec(text)?.[1] ?? 'UNPARSEABLE_RESPONSE';
    throw new Error(phase + ':' + String(status) + ':' + code);
  }
  const value: unknown = await response.json();
  return value;
}
