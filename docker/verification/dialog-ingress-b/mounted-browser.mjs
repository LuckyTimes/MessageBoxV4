import assert from 'node:assert/strict';
import {
  MessageBoxDialogExchangeResponse,
  MessageBoxDialogSnapshotResponse,
} from '../../../packages/contracts/dist/index.js';
import { entry, exchangePath, gateway } from './gateway-support.mjs';

const currentPath = '/api/v1/dialog-embed/current';
const snapshotPath = '/api/v1/dialog-embed/snapshot';
const clean = gateway + '/embed/launch';
const historyPath = '/api/v1/dialog-embed/history';
const timeout = 6500;

export async function inspectPage(context, parent, options = {}) {
  const events = [];
  const violations = [];
  const readWire = [];
  await context.addInitScript((expectedOrigin) => {
    const {
      location,
      window,
      document,
      HTMLElement,
      Element,
      HTMLScriptElement,
      HTMLLinkElement,
      Storage,
    } = globalThis;
    if (location.origin !== expectedOrigin || location.pathname !== '/embed/launch') return;
    const audit = { beforeAsset: [], storageCalls: 0, messages: 0 };
    Object.defineProperty(window, '__mountAudit', { value: audit });
    const append = document.head ? HTMLElement.prototype.append : Element.prototype.append;
    Element.prototype.append = function (...children) {
      for (const child of children) {
        if (child instanceof HTMLScriptElement || child instanceof HTMLLinkElement) {
          audit.beforeAsset.push(location.search === '' && location.hash === '');
        }
      }
      return append.apply(this, children);
    };
    for (const name of ['getItem', 'setItem', 'removeItem', 'clear', 'key']) {
      const original = Storage.prototype[name];
      Storage.prototype[name] = function (...args) {
        audit.storageCalls++;
        return original.apply(this, args);
      };
    }
    globalThis.addEventListener(
      'message',
      () => {
        audit.messages++;
      },
      { capture: true },
    );
  }, gateway);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCookieControls', {
    enableThirdPartyCookieRestriction: true,
    disableThirdPartyCookieMetadata: true,
    disableThirdPartyCookieHeuristics: true,
  });
  if (options.cookie) {
    await context.addCookies([
      {
        name: 'mb_session',
        value: options.cookie,
        domain: new URL(gateway).hostname,
        path: '/',
        secure: true,
        httpOnly: true,
        sameSite: 'None',
      },
    ]);
  }
  const pending = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    const path = url.pathname;
    if (
      url.href === parent + '/parent' ||
      (url.origin === gateway &&
        (path === '/embed/launch' ||
          [currentPath, snapshotPath, exchangePath, historyPath].includes(path) ||
          /^\/assets\/index-[A-Za-z0-9_-]+\.(?:js|css)$/.test(path) ||
          /^\/fonts\/onest-[a-z-]+-wght-normal\.woff2$/.test(path)))
    ) {
      events.push({ path, method: request.method() });
    } else {
      violations.push('request');
    }
    if ([currentPath, snapshotPath, exchangePath, historyPath].includes(path)) {
      const address = request.frame().url();
      pending.push(
        request.allHeaders().then(
          (h) => {
            if (path !== exchangePath) {
              readWire.push({
                path,
                method: request.method(),
                originAbsent: h.origin === undefined,
                site: h['sec-fetch-site'],
                mode: h['sec-fetch-mode'],
                dest: h['sec-fetch-dest'],
              });
            }
            if (
              address !== clean ||
              h.cookie ||
              h.referer ||
              h['x-csrf-token'] ||
              (path === exchangePath
                ? h.authorization || h.origin !== gateway
                : !h.authorization?.startsWith('Bearer ') || h.origin !== undefined)
            ) {
              violations.push('credential-or-address');
            }
          },
          () => violations.push('header-audit-unavailable'),
        ),
      );
    }
  });
  page.on('websocket', () => violations.push('websocket'));
  page.on('popup', () => violations.push('popup'));
  assert.equal((await page.goto(parent + '/parent', { timeout })).status(), 200);

  async function open(code, blocked = false) {
    const target = gateway + entry(code);
    const responsePromise = page.waitForResponse((response) => response.url() === target, {
      timeout,
    });
    const violation = blocked
      ? page.waitForEvent('console', {
          predicate: (event) =>
            event.type() === 'error' && event.text().includes('frame-ancestors'),
          timeout,
        })
      : null;
    await page.evaluate((src) => {
      const { document } = globalThis;
      const current = document.querySelector('iframe');
      if (current) {
        current.src = src;
      } else {
        const frame = document.createElement('iframe');
        frame.src = src;
        document.body.append(frame);
      }
    }, target);
    const response = await responsePromise;
    const headers = await response.allHeaders();
    assert.equal(headers['cache-control'], 'no-store');
    assert.equal(headers['referrer-policy'], 'no-referrer');
    assert.equal(headers['set-cookie'], undefined);
    if (blocked) {
      await violation;
      assert.equal(await page.frameLocator('iframe').getByRole('main').count(), 0);
    }
    return { status: response.status(), csp: headers['content-security-policy'] };
  }

  function frame() {
    const cleanFrame = page.frames().find((candidate) => candidate.url() === clean);
    assert.ok(cleanFrame, 'browser frame uses scrubbed address');
    return cleanFrame;
  }

  async function privacy(expectedExchanges) {
    await Promise.all(pending);
    assert.deepEqual(violations, []);
    assert.equal(events.filter((event) => event.path === exchangePath).length, expectedExchanges);
    const audit = await frame().evaluate(async () => ({
      ...globalThis.window.__mountAudit,
      local: localStorage.length,
      session: sessionStorage.length,
      idb: (await globalThis.indexedDB.databases()).length,
      caches: (await globalThis.caches.keys()).length,
      workers: (await navigator.serviceWorker.getRegistrations()).length,
      clientCookies: globalThis.document.cookie.length,
      historyState: JSON.stringify(globalThis.history.state),
      name: globalThis.window.name,
    }));
    assert.deepEqual(audit.beforeAsset, [true, true]);
    for (const field of [
      'storageCalls',
      'local',
      'session',
      'idb',
      'caches',
      'workers',
      'clientCookies',
      'messages',
    ]) {
      assert.equal(audit[field], 0, field);
    }
    assert.equal(audit.name, '');
    assert.ok(audit.historyState === 'null' || /^\{"idx":0\}$/.test(audit.historyState));
    return {
      assetsAfterScrub: 2,
      durableStores: 0,
      storageCalls: 0,
      parentMessages: 0,
      unauthorizedRequests: 0,
    };
  }

  return {
    page,
    events,
    readWire,
    open,
    frame,
    privacy,
    view: page.frameLocator('iframe'),
  };
}

function response(page, path, status) {
  return page.waitForResponse(
    (r) => r.url() === gateway + path && (status === undefined || r.status() === status),
    { timeout },
  );
}

async function ready(h, label, unexpected) {
  const history = h.view.getByRole('region', { name: 'История диалога' });
  await history.getByText(label, { exact: true }).waitFor({ timeout });
  if (unexpected) assert.equal(await history.getByText(unexpected, { exact: true }).count(), 0);
}

export async function accepted(h, code, owner, otherLabel) {
  const exchangePromise = response(h.page, exchangePath, 200);
  const snapshotPromise = response(h.page, snapshotPath);
  assert.deepEqual(await h.open(code), {
    status: 200,
    csp: 'frame-ancestors ' + owner.parentOrigin,
  });
  const exchange = MessageBoxDialogExchangeResponse.parse(await (await exchangePromise).json());
  const snapshotReply = await snapshotPromise;
  assert.equal(snapshotReply.status(), 200);
  const snapshot = MessageBoxDialogSnapshotResponse.parse(await snapshotReply.json());
  assert.equal(
    exchange.subjectId === owner.subjectId && snapshot.subjectId === owner.subjectId,
    true,
  );
  assert.equal(snapshot.scopeRevision, exchange.scopeRevision);
  await ready(h, owner.label, otherLabel);
  return exchange;
}

export async function inspectCabinetReads(page, cabinet, subjectId, navigate) {
  const waitFor = (action) =>
    page.waitForResponse(
      (response) => response.url() === cabinet + '/api/v1/cabinet-sso/' + action,
    );
  const [exchange, current] = await Promise.all([
    waitFor('exchange'),
    waitFor('current'),
    navigate(),
  ]);
  await page.frameLocator('iframe').getByRole('button', { name: 'Выйти' }).waitFor();
  assert.deepEqual([exchange.status(), current.status()], [200, 200]);
  const { bearer } = await exchange.json();
  const results = await exchange.frame().evaluate(
    async ({ bearer, subjectId }) => {
      const base = '/api/v1/subjects';
      const reads = [];
      for (const suffix of ['?mode=all', '/session', '/history', '?mode=invalid']) {
        const path = suffix.startsWith('?') ? base : base + '/' + subjectId;
        const response = await fetch(path + suffix, {
          credentials: 'omit',
          headers: { authorization: 'Bearer ' + bearer },
        });
        const data = await response.json();
        reads.push({
          status: response.status,
          own:
            suffix === '?mode=all'
              ? data.items.some((item) => item.id === subjectId)
              : data.subject_id === subjectId,
          cache: response.headers.get('cache-control'),
          referrer: response.headers.get('referrer-policy'),
        });
      }
      return reads;
    },
    { bearer, subjectId },
  );
  for (const row of results) {
    assert.equal(row.cache, 'no-store');
    assert.equal(row.referrer, 'no-referrer');
    assert.equal(row.own, row.status === 200);
  }
  const statuses = results.map((row) => row.status);
  assert.deepEqual(statuses, [200, 200, 200, 400]);
  return statuses;
}
