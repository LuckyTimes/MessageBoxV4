import type {
  CapabilityContext,
  CapabilitySupport,
  CapabilityDirection,
  CapabilityChatKind,
  Preservation,
  Provider,
} from '../domain/provider-contract.js';
import { telegramObligations } from './provider-capabilities.telegram.js';
import { whatsappObligations } from './provider-capabilities.whatsapp.js';
import { maxObligations } from './provider-capabilities.max.js';
export { applicationObligations } from './provider-capabilities.application.js';

export type ObligationRow = readonly [
  id: string,
  operations: readonly string[],
  direction: CapabilityDirection,
  kinds: readonly CapabilityChatKind[],
  support: CapabilitySupport,
  sourceRefs: readonly string[],
  profile: string,
  category: 'provider_preservation' | 'runtime_obligation' | 'application_policy',
];
const providerObligations: Readonly<Record<Provider, readonly ObligationRow[]>> = {
  telegram: telegramObligations,
  whatsapp: whatsappObligations,
  max: maxObligations,
};
export function preservationFor(provider: Provider, context: CapabilityContext): Preservation {
  const rows = providerObligations[provider].filter(
    (row) =>
      row[1].includes(context.operation) &&
      row[2] === context.direction &&
      row[3].includes(context.chatKind),
  );
  const first = rows[0];
  const support = first && rows.every((row) => row[4] === first[4]) ? first[4] : null;
  return Object.freeze({
    support,
    obligationIds: Object.freeze(rows.map((row) => row[0])),
  });
}
export function providerObligationRows(provider: Provider): readonly ObligationRow[] {
  return providerObligations[provider];
}

export const capabilityEvidence = {
  revision: 'D08-r2',
  decisionSha256: 'bf26ab5ff4f4e8089a25288078176fba055e65bc507935cd2e72614a8856e8e9',
  sourceCommit: 'c5148946340d06c9549ea3a539daab723c88fad5',
} as const;

export const capabilitySourceIndex: Readonly<Record<string, string | undefined>> = {
  S01: 'solutions/telegram/worker.py:446,451; solutions/whatsapp/adapter.go:218; solutions/max/service.py:238,262',
  S02: 'solutions/telegram/worker.py:386,405,411; solutions/whatsapp/service.go:175; solutions/whatsapp/recovery.go:15,100,247; solutions/max/service.py:288,354,369,961',
  S03: 'solutions/telegram/worker.py:510; solutions/whatsapp/adapter.go:317; solutions/max/service.py:816',
  S04: 'solutions/telegram/worker.py:533,736; solutions/whatsapp/adapter.go:327; solutions/whatsapp/service.go:554; solutions/max/service.py:824',
  S05: 'solutions/telegram/worker.py:58,550; solutions/whatsapp/adapter.go:427; solutions/whatsapp/content.go:169,457; solutions/max/service.py:548,714,734',
  S06: 'solutions/telegram/worker.py:607; solutions/whatsapp/adapter.go:383; solutions/max/service.py:50,750,762',
  S07: 'solutions/telegram/worker.py:578; solutions/whatsapp/adapter.go:408; solutions/max/service.py:879',
  S08: 'solutions/whatsapp/avatar.go:24,393,408; solutions/max/service.py:792; TG absence: audit §3',
  S09: 'solutions/whatsapp/group_metadata.go:26; solutions/whatsapp/community_metadata.go:43; UI/CommunityTree.tsx:10–31,40–86',
  S10: 'solutions/whatsapp/stories.go:101,321,492; solutions/max/service.py:879 stories=null; TG absence: audit §3',
  S11: 'solutions/telegram/calls.py:33; solutions/whatsapp/calls.go:247,367,435–444; solutions/whatsapp/calls_sdk.go:30,50; solutions/max/calls.py:33,57; solutions/max/service.py:217,434; solutions/max/calls_outgoing.py:20',
  S12: 'solutions/telegram/calls_media.py:26; solutions/telegram/calls_audio.py:1; solutions/whatsapp/calls_media.go:35; solutions/max/calls_media.py:24,71; solutions/max/calls_provider.py:30',
  S13: 'solutions/telegram/calls_history.py:18,48; UI/CallServiceLine.tsx:1–16; UI/ConversationTimeline.tsx:33',
  S14: 'solutions/telegram/worker.py:867; solutions/whatsapp/service.go:588,617; solutions/whatsapp/adapter.go:484; solutions/max/service.py:409,843',
  S15: 'solutions/telegram/worker.py:136; solutions/whatsapp/service.go:497; solutions/max/service.py:937',
  S16: 'solutions/max/service.py:548,621,750; solutions/max/media.py:16,24,67; solutions/whatsapp/content.go:23,43,84,235,393; solutions/whatsapp/history_refresh_guard.go:5,10',
  S17: 'solutions/telegram/deploy/tunnel/start.py:24; solutions/max/network.py:8; solutions/max/compose.yaml:93; solutions/max/deploy/tunnel/start.py:1',
  S18: 'solutions/telegram/worker.py:70,615,819',
  S19: 'UI/CallConsole.tsx:24–69,71–99,101–136; UI/AccountPage.tsx:8–12,24–47',
  S20: 'solutions/telegram/worker.py:675,695; solutions/whatsapp/registry.go:53,84; solutions/max/service.py:881,913; solutions/connectors/contracts/openapi.json:232,341,567,717,846,965,1083,1219,1356,1475,1604,1743,1845,2898',
  S21: 'UI/ConversationTimeline.tsx:11–26; UI/useMessageReads.ts:7–50; UI/App.tsx:78–81,229',
  S22: 'UI/VoiceMessage.tsx:11–36; UI/GroupComposer.tsx:55–59,64–66',
  S23: 'D12-r4 ACL-013/014, source solutions/messagebox/service/src/Calls.php:26–42,75–87,108–145,147–200 at source c5148946340d06c9549ea3a539daab723c88fad5; D05-r3 §13 T6',
  S24: 'D12-r4 ACL-015, source solutions/messagebox/service/src/Api.php:116,140; Store.php:25,30; Groups.php:54–59 at the same SHA; D05-r3 §13',
  S25: 'D05-r3 X1–X5 and §§11/13; D12-r4 ACL-001–015',
};
