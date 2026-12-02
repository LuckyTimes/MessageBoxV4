import { describe, expect, it } from 'vitest';
import { isMembershipCreationEmail } from './membership-email.js';

// Native PHP 8.5.12 FILTER_VALIDATE_EMAIL, no Unicode flag. Full oracle in MB4-025 evidence.
const vectors = [
  { email: 'a@example.com', accepted: true },
  { email: 'a@localhost', accepted: false },
  { email: 'user+tag@example.com', accepted: true },
  { email: 'a..b@example.com', accepted: false },
  { email: '.a@example.com', accepted: false },
  { email: 'a.@example.com', accepted: false },
  { email: 'a@-example.com', accepted: false },
  { email: 'a@example-.com', accepted: false },
  { email: 'a@example.c', accepted: true },
  { email: 'a@example.123', accepted: false },
  { email: 'a@xn--p1ai', accepted: false },
  { email: 'a@example.xn--p1ai', accepted: true },
  { email: '\u00e9@example.com', accepted: false },
  { email: 'a@\u00e9xample.com', accepted: false },
  { email: 'a@127.0.0.1', accepted: false },
  { email: 'a@[127.0.0.1]', accepted: true },
  { email: 'a@[01.2.3.4]', accepted: false },
  { email: 'a@[256.0.0.1]', accepted: false },
  { email: 'a@[IPv6:::1]', accepted: true },
  { email: 'a@[IPv6:2001:db8::1]', accepted: true },
  { email: 'a@[IPv6:1:2:3:4:5:6:7:8]', accepted: true },
  { email: 'a@[IPv6:::ffff:192.0.2.1]', accepted: true },
  { email: 'a@example.com\n', accepted: false },
  { email: 'a@example.com\r\n', accepted: false },
  { email: ' a@example.com', accepted: false },
  { email: 'a@example.com ', accepted: false },
  { email: '"a b"@example.com', accepted: false },
  { email: '"a\\ b"@example.com', accepted: true },
  { email: '"a@b"@example.com', accepted: true },
  { email: '"a.b".c@example.com', accepted: true },
  { email: '""@example.com', accepted: true },
  { email: '"a\\"b"@example.com', accepted: true },
  { email: 'a(comment)@example.com', accepted: false },
  { email: '', accepted: false },
  {
    email: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa@example.com',
    accepted: true,
  },
  {
    email: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa@example.com',
    accepted: false,
  },
  {
    email: 'a@bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.com',
    accepted: true,
  },
  {
    email: 'a@bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.com',
    accepted: false,
  },
  { email: '\u0000@example.com', accepted: false },
  { email: '\u212a@example.com', accepted: false },
  { email: '\u017f@example.com', accepted: false },
  { email: 'a@\u212a.example', accepted: false },
  { email: 'a@\u017f.example', accepted: false },
  { email: 'A@EXAMPLE.COM', accepted: true },
];
describe('Membership creation email parity', () => {
  it.each(vectors)('matches native PHP vector %#', ({ email, accepted }) => {
    expect(isMembershipCreationEmail(email)).toBe(accepted);
  });
});
