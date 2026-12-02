import { request } from 'node:http';
export function sessionBodyGet(
  endpoint: string,
  cookie: string,
): Promise<Readonly<{ status: number; body: string }>> {
  return new Promise((resolve, reject) => {
    const outgoing = request(
      endpoint,
      {
        method: 'GET',
        headers: { cookie, 'content-type': 'application/json', 'content-length': '2' },
      },
      (response) => {
        let body = '';
        response.setEncoding('utf8');
        response.on('data', (chunk: unknown) => {
          if (typeof chunk !== 'string') reject(new Error('Unexpected HTTP payload chunk'));
          else body += chunk;
        });
        response.once('error', reject);
        response.once('end', () => {
          if (response.statusCode === undefined) reject(new Error('Missing payload GET status'));
          else resolve({ status: response.statusCode, body });
        });
      },
    );
    outgoing.once('error', reject);
    outgoing.end('{}');
  });
}
