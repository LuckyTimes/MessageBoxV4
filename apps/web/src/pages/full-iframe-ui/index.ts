import { createElement, useState, type ReactElement } from 'react';
import { createCabinetSession, type CabinetSession } from '#features/full-iframe-ui';
import { Page as CabinetPage } from './Page';

function startCabinetFrame(): CabinetSession {
  const url = new URL(window.location.href);
  const marker = document.getElementById('root')?.dataset['relaunch'];
  const codes = new URLSearchParams(url.hash.slice(1));
  const exact = /^(\?reference=[0-9a-f-]{36})$/u.test(url.search);
  const trusted = marker === '0' || marker === '1';
  const launch =
    trusted && exact && [...codes.keys()].length === 1
      ? { reference: url.searchParams.get('reference'), code: codes.get('code') }
      : null;
  const session = createCabinetSession({ launch, confirmCurrent: (current) => current() });
  if (trusted) window.history.replaceState(null, '', '?relaunch=' + marker);
  return session;
}

export function Page({ session: existing }: Readonly<{ session?: CabinetSession }>): ReactElement {
  const [session] = useState(() => existing ?? startCabinetFrame());
  return createElement(CabinetPage, { session });
}
