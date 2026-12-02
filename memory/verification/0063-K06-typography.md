# K06 typography verification

Host vladimir-CompName; cwd /home/vladimir/Documents/TakeRoom. Direct SSH; shell=/bin/sh login=false; Make/Docker.

## Baseline read-only hashes

fe7b3ef674abd410c63eefac4d5b8947d3f9b2c8c06a6e8cd4c5b91f358e3900  apps/web/src/app/App.tsx
91281f9a45edd6f1e93a8e73570245d90391af298f20c6aa80a863852679e7bd  apps/web/src/app/AppLayout.module.css
faf283837ee2e83a8b387795636ed4e4f031146fa9e6a8eec364f563ebf1e13c  apps/web/src/app/styles/global.css
23685ed0604dafddb21d5579c444f6250e8d49f5850d271877c7a8da88bd7fc8  apps/web/src/app/styles/tokens.css
40314974b595ffe3498616a8bf5f54c865d0c2275c1949c2351bf6b93565bb55  apps/web/src/app/AuthRoute.module.css
8ff2ecdd0a0aad6e8ed9f402f84098bd2e30d9a2fda2b17306bdde51a319df8a  apps/web/src/features/auth/index.ts
fe2eae6a6604acf8ee435d1e824399350e985b84f826bfe62a469f7f71701393  apps/web/src/features/auth/api/auth.ts
bb7a6826e99086a88f78aaf94cb4776c9dbffc35f721a8aa16991284c006d71d  apps/web/src/features/auth/model/use-auth-actions.ts
c7c224d4c95f4e52e379d36c0dc15cb4bba7d82c2ef8e8925f2d4fe4026d7333  apps/web/src/features/auth/model/use-session.ts
1866248d8ac39b43a38880ac913e5ae3c5fbea81a576321db4ce14d5187f5fea  packages/contracts/src/publication.ts
ebd6b34d6ff686e0748217c6707cd126ced196faaf84b1eab2afd8f73fcd3c6f  packages/contracts/src/equipment.ts
3669e5c23cea9b7fe5429aa5e04dcb62ff45e197fe568f1039c66d627f63dd15  packages/contracts/src/location-editor.ts
957c245a79e503a15e30813be80bfb9e42fbafe3bb6521ee12744a24db3e6239  packages/contracts/src/practitioner-search.ts
2aa99b596a00e99492918978ace115a955bad94c9b8062fa3c835049759727ef  packages/contracts/src/booking-details.ts
b01810bb11dd9b8bd5a53b0b00cb829b1dedb5824f42f9cc218e81f194062a3f  packages/contracts/src/rental-terms.ts
bb7a5cbcc60869c85139d37a65fad24892542dd59184349d607bb2f0577bc95e  packages/contracts/src/manual-blocks.ts
381d53f137599e540ac6c6047676f580a48dba2292bf63b1cc6ef7d01490eda8  packages/contracts/src/errors.ts
7cf7b18c697a0c74af0da4b07afd93d84cca1f1c5505c1699f37ff5ba25304ef  packages/contracts/src/health.ts
e98b672dbd307cffcdaef4e1dbb71f0ff1c3b61b38ffb156649f9daca789e28f  packages/contracts/src/booking-cancellation.ts
8b60334b4164c9a6d640322f64dc3ba867bfb88d5e6bb6a58a67a20ed2290cee  packages/contracts/src/locations.ts
ac8d77fe18098767d7200a50c5deef6febacf2de46931ea76bd23669bc393202  packages/contracts/src/owner-calendar.ts
fd9d80202f271d26704f721a6f9332734f8cb224c40f9c322e3951588b9df8c3  packages/contracts/src/index.ts
bd6ace7ce6c1dabf87b9dca1f97e63987dd084f1975c92ddfe71f78bc5fd17b5  packages/contracts/src/practitioner-schedules.ts
f98adf23bd35c070cb80000af689ca38a65e7abc87ca4a34005ae1f8a12e2e6f  packages/contracts/src/practitioners.ts
ea6527f3bb035897eb0e4fe16a76b2fd83df3328ff3fc43afb1d0439de9ed653  packages/contracts/src/rooms.ts
092725747c9f281fd03074b8c7e635ec29f1e9358e08a7ee44f428b986e55ffa  packages/contracts/src/geography.ts
28eff54168a656c39ed98f8904bff34b6451a71d7a2fca7eedbc0c1e0e816c83  packages/contracts/src/auth.ts
d5b08af4c3e883319be544999e16c930fc4cb2d0eb152a8b40be5f54dcd70d05  packages/contracts/src/location-search.ts
20c0965ae673c747f2664ddf53445f3d6c4a4f93139e5a8b0c7f3ff468519a9f  packages/contracts/src/room-schedules.ts
7eeb5a3871d8d764ae7dd337e51abb2167b7d299a9cce83839c19bec1de267e6  packages/contracts/src/practitioner-calendar.ts
41c145dd8e6d1f85e363c424dfab7770eeef3c65c47c12f6426f2949824fd907  packages/contracts/src/holdings.ts
3b401fa3c826f2c93937d601dc68ae89e6e1fa5fc6ba7ddf39766e9ac0ad3b0b  packages/contracts/src/activities.ts
a0b8d24db207308081718b7514ade8ca127405225251894d844c8c82700eb91b  packages/contracts/src/location-geography.ts
bc4ef13634d738790861ec712da95a7f04982865b192a1fbce9d9ad1a6b3887e  packages/contracts/src/services.ts
cc1e6c5f6cccfcf5e830391ff55ebeaed2b5b14feaf8c95e749393bdb13430d8  packages/contracts/src/accounts.ts
937b58c1a0ec5e537c1cd710100627143f3e4760acaae73f4ff3fc80f810f3cc  packages/contracts/src/page-lifecycle.ts
517fe0a05613e5214b0cbb34de235ed660ed991074a7aa0f14aa23bcbdd95847  packages/contracts/src/booking-confirmation.ts
a7b407d2bb03258ff85cf7cbb339d5136ff4cb3457ead6ff92a24ec3ce993759  packages/contracts/src/booking-servicing.ts
98ccd4a7ce971f3c120ab4a734e45a41cb0fc5a75d6627cad7b99aa1db5385cf  packages/contracts/src/public-availability.ts
20e46844dd71958e4c40c4c56a279f0eddcc86c9efa7bfc7dec100246ed67b1b  packages/contracts/src/account-lifecycle.ts
7124f2f5f87dbf5790fb7ffd279faf5a521370ed62292d7687cd9acdd5df3914  packages/contracts/src/associations.ts
eef311afe7f162bd08127e1ed71b81b775233e4f34bc37c293b497eaba6cc63f  packages/contracts/src/public-pages.ts

## Baseline scoped diff

```diff
diff --git a/apps/web/src/pages/account/AccountPage.module.css b/apps/web/src/pages/account/AccountPage.module.css
index 813735d..fc345a8 100644
--- a/apps/web/src/pages/account/AccountPage.module.css
+++ b/apps/web/src/pages/account/AccountPage.module.css
@@ -1,67 +1,84 @@
-.header {
-  display: flex;
-  align-items: flex-start;
-  justify-content: space-between;
-  gap: var(--tt-layout-space-24);
+.page {
+  max-width: 1120px;
+  margin: 0 auto;
+  padding: var(--tr-space-12) var(--tr-space-8);
+  display: grid;
+  gap: var(--tr-space-8);
+}
+.header h1 {
+  margin: 0 0 var(--tr-space-3);
+  font-size: var(--tr-font-page);
+  font-weight: 600;
+  letter-spacing: -0.035em;
+}
+.header p {
+  color: var(--tr-color-muted);
+  margin: 0 0 var(--tr-space-4);
 }
 .identity {
   display: flex;
   flex-wrap: wrap;
   align-items: center;
-  gap: var(--tt-layout-space-12);
-}
-.role {
-  padding: var(--tt-layout-space-4) var(--tt-layout-space-12);
-  border-radius: var(--tt-radius-pill);
-  background: var(--tt-accent-soft);
-  color: var(--tt-accent-ink);
+  gap: var(--tr-space-3);
+  overflow-wrap: anywhere;
 }
 .cards {
   display: grid;
   grid-template-columns: repeat(3, minmax(0, 1fr));
-  gap: var(--tt-layout-space-16);
+  gap: var(--tr-space-4);
 }
-.cards > :global(.tt-card) {
+.card {
   display: flex;
   flex-direction: column;
-  gap: var(--tt-layout-space-16);
-  padding: var(--tt-layout-space-24);
-  background: var(--tt-paper);
-  transition: border-color var(--tt-motion-fast);
+  gap: var(--tr-space-4);
+  padding: var(--tr-space-6);
+  border: 1px solid var(--tr-color-border);
+  border-radius: var(--tr-radius-card);
+  background: var(--tr-color-surface);
 }
-.cards > :global(.tt-card):hover {
-  border-color: var(--tt-accent-line);
+.card h2 {
+  margin: 0;
+  font-size: 20px;
+  font-weight: 600;
 }
-.cards a {
-  display: inline-flex;
-  width: fit-content;
-  align-items: center;
-  gap: var(--tt-layout-space-8);
+.card p {
+  margin: 0;
+  color: var(--tr-color-muted);
+}
+.card a {
   margin-top: auto;
 }
+.page a {
+  color: var(--tr-color-accent);
+  text-decoration: none;
+}
+.page a:hover {
+  text-decoration: underline;
+}
+.page a:focus-visible {
+  outline: 3px solid var(--tr-color-focus);
+  outline-offset: 4px;
+}
 .actions {
   display: flex;
   flex-wrap: wrap;
-  gap: var(--tt-layout-space-16);
   align-items: center;
-  padding-top: var(--tt-layout-space-16);
-  border-top: 1px solid var(--tt-line);
+  gap: var(--tr-space-6);
+  padding-top: var(--tr-space-6);
+  border-top: 1px solid var(--tr-color-border);
 }
-@media (max-width: 1100px) {
+@media (max-width: 1000px) {
   .cards {
     grid-template-columns: repeat(2, minmax(0, 1fr));
   }
 }
-
-.identity {
-  overflow-wrap: anywhere;
-}
-.cards a:focus-visible,
-.actions a:focus-visible {
-  outline: 3px solid var(--tt-accent);
-  outline-offset: 3px;
-}
-@media (max-width: 760px) {
+@media (max-width: 640px) {
+  .page {
+    padding: var(--tr-space-8) var(--tr-space-4);
+  }
+  .header h1 {
+    font-size: var(--tr-font-heading);
+  }
   .cards {
     grid-template-columns: 1fr;
   }

```

## Baseline computed

```json
[
  {
    "width": 1440,
    "path": "/login",
    "type": null,
    "code": 200,
    "h1": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "31px",
      "weight": "600",
      "line": "37.2px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "provider": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "overflow": false,
    "description": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22.4px",
      "outline": "none",
      "outlineWidth": "3px"
    }
  },
  {
    "width": 1440,
    "path": "/account",
    "type": "owner",
    "code": 200,
    "h1": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "37px",
      "weight": "600",
      "line": "22px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "provider": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "overflow": false,
    "description": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22.4px",
      "outline": "none",
      "outlineWidth": "3px"
    }
  },
  {
    "width": 1440,
    "path": "/account/password",
    "type": "owner",
    "code": 200,
    "h1": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "27px",
      "weight": "600",
      "line": "22px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "provider": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "overflow": false,
    "description": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22.4px",
      "outline": "none",
      "outlineWidth": "3px"
    }
  },
  {
    "width": 1440,
    "path": "/",
    "type": null,
    "code": 200,
    "h1": {
      "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
      "size": "54px",
      "weight": "600",
      "line": "61.02px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "provider": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "overflow": false,
    "description": {
      "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
      "size": "17px",
      "weight": "400",
      "line": "25.5px",
      "outline": "none",
      "outlineWidth": "3px"
    }
  },
  {
    "width": 1440,
    "path": "/missing-k06",
    "type": null,
    "code": 200,
    "h1": {
      "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
      "size": "37px",
      "weight": "700",
      "line": "42.55px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "provider": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "overflow": false,
    "description": {
      "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
      "size": "16px",
      "weight": "400",
      "line": "26.4px",
      "outline": "none",
      "outlineWidth": "3px"
    }
  },
  {
    "width": 1440,
    "path": "/account",
    "type": null,
    "code": 503,
    "h1": {
      "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
      "size": "37px",
      "weight": "700",
      "line": "42.55px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "provider": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "overflow": false
  },
  {
    "width": 1440,
    "path": "/public/locations",
    "type": null,
    "code": 200,
    "h1": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "28px",
      "weight": "600",
      "line": "34px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "provider": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "overflow": false,
    "legacyInput": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22px",
      "outline": "solid",
      "outlineWidth": "2px"
    }
  },
  {
    "width": 1440,
    "path": "/account",
    "type": "practitioner",
    "code": 200,
    "h1": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "37px",
      "weight": "600",
      "line": "22px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "provider": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "overflow": false,
    "description": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22.4px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "cityButton": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "13px",
      "weight": "500",
      "line": "18px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "cityInput": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22px",
      "outline": "solid",
      "outlineWidth": "2px"
    }
  },
  {
    "width": 390,
    "path": "/login",
    "type": null,
    "code": 200,
    "h1": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "31px",
      "weight": "600",
      "line": "37.2px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "provider": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "overflow": false,
    "description": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22.4px",
      "outline": "none",
      "outlineWidth": "3px"
    }
  },
  {
    "width": 390,
    "path": "/account",
    "type": "owner",
    "code": 200,
    "h1": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "27px",
      "weight": "600",
      "line": "22px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "provider": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "overflow": false,
    "description": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22.4px",
      "outline": "none",
      "outlineWidth": "3px"
    }
  },
  {
    "width": 390,
    "path": "/account/password",
    "type": "owner",
    "code": 200,
    "h1": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "27px",
      "weight": "600",
      "line": "22px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "provider": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "overflow": false,
    "description": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22.4px",
      "outline": "none",
      "outlineWidth": "3px"
    }
  },
  {
    "width": 390,
    "path": "/",
    "type": null,
    "code": 200,
    "h1": {
      "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
      "size": "36px",
      "weight": "600",
      "line": "40.68px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "provider": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "overflow": false,
    "description": {
      "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
      "size": "15px",
      "weight": "400",
      "line": "22.5px",
      "outline": "none",
      "outlineWidth": "3px"
    }
  },
  {
    "width": 390,
    "path": "/missing-k06",
    "type": null,
    "code": 200,
    "h1": {
      "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
      "size": "27px",
      "weight": "700",
      "line": "31.05px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "provider": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "overflow": false,
    "description": {
      "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
      "size": "16px",
      "weight": "400",
      "line": "26.4px",
      "outline": "none",
      "outlineWidth": "3px"
    }
  },
  {
    "width": 390,
    "path": "/account",
    "type": null,
    "code": 503,
    "h1": {
      "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
      "size": "27px",
      "weight": "700",
      "line": "31.05px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "provider": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "overflow": false
  },
  {
    "width": 390,
    "path": "/public/locations",
    "type": null,
    "code": 200,
    "h1": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "28px",
      "weight": "600",
      "line": "34px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "provider": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "overflow": false,
    "legacyInput": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22px",
      "outline": "solid",
      "outlineWidth": "2px"
    }
  },
  {
    "width": 390,
    "path": "/account",
    "type": "practitioner",
    "code": 200,
    "h1": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "27px",
      "weight": "600",
      "line": "22px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "provider": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "overflow": false,
    "description": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22.4px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "cityButton": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "13px",
      "weight": "500",
      "line": "18px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "cityInput": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22px",
      "outline": "solid",
      "outlineWidth": "2px"
    }
  }
]
```

## RED / GREEN and commands

Every project command used `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && ...'`, shell=/bin/sh, login=false.

- `make -C prog test F=apps/web/src/pages/login/LoginPage.typography.spec.ts`: RED at 07:59:12, 1 failed: expected selected family, received Onest Variable on real login h1. Size31/weight600/line37.2 already matched. Core K06-css changes already existed, proving independent page inheritance defect.
- Same command GREEN at08:00:38. Rechecked at08:01:11 after preserving original descendant color/size selectors while limiting new line-height to direct children; PASS1/1. Final at08:01:37 after grouping helper metrics for max-params lint: PASS1/1,4.48s. Expectations unchanged.
- `make -C prog sh` stdin `pnpm exec prettier --write apps/web/src/pages/login/LoginPage.module.css apps/web/src/pages/account/AccountPage.module.css apps/web/src/pages/password/PasswordPage.module.css apps/web/src/pages/login/LoginPage.typography.spec.ts`; later only changed account/password and test formatted.
- `make -C prog sh` stdin `pnpm exec eslint apps/web/src/pages/login/LoginPage.typography.spec.ts`: initial one max-params error; second PASS after metrics grouping. No third failure.
- Sources frozen and SOURCE_READY sent; common gate owned by coordinator.

## Baseline inline probe

Exact invocation: direct SSH wrapper above with `make -C prog sh <<'SH'`, then `PROBE_PHASE=Baseline node --input-type=module <<'JS'`, the script below, `JS`, `SH`. Script ran before production CSS edits; exit0 and unmatched0.

```js
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { appendFile, readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
const require=createRequire(resolve('apps/web/package.json'));
const {createServer}=await import(require.resolve('vite'));
const report='memory/verification/0063-K06-typography.md';
const phase=process.env.PROBE_PHASE;
const server=await createServer({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),cacheDir:resolve('.cache/k06-typography-smoke'),logLevel:'silent',server:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch();
const results=[];
const unmatched=[];
const account={id:'01900000-0000-4000-8000-000000000001',type:'owner',status:'active',email:'typography@example.test'};
let role=null,status=200;
const style=async locator=>locator.evaluate(e=>{const s=getComputedStyle(e);return {family:s.fontFamily,size:s.fontSize,weight:s.fontWeight,line:s.lineHeight,outline:s.outlineStyle,outlineWidth:s.outlineWidth};});
try {
 await server.listen();
 const origin='http://127.0.0.1:'+server.httpServer.address().port;
 const page=await browser.newPage({serviceWorkers:'block'});
 page.setDefaultTimeout(6000);
 await page.route('**/api/v1/**',async route=>{
  const p=new URL(route.request().url()).pathname,m=route.request().method();
  const json=(data,code=200)=>route.fulfill({status:code,contentType:'application/json',body:JSON.stringify(data)});
  if(p==='/api/v1/auth/sessions/current'&&m==='GET')return status!==200?json({error:{code:'FIXTURE',message:'Fixture'}},status):role?json({...account,type:role}):json({},401);
  if(p==='/api/v1/practitioners/mine'&&m==='GET')return json({id:account.id,name:'Fixture practitioner',city:null});
  if(p==='/api/v1/public/locations'&&m==='GET')return json({items:[],total:0});
  if(p.startsWith('/api/v1/catalogs/')&&m==='GET')return json({items:[]});
  unmatched.push(m+' '+p);await route.abort();
 });
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:width===1440?1000:844});
  for(const [path,type,code] of [['/login',null,200],['/account','owner',200],['/account/password','owner',200],['/',null,200],['/missing-k06',null,200],['/account',null,503],['/public/locations',null,200],['/account','practitioner',200]]){
   role=type;status=code;
   await page.goto(origin+path);
   await page.locator('h1').first().waitFor();
   if(type==='practitioner')await page.getByRole('button',{name:'Сохранить город',exact:true}).waitFor();
   await page.evaluate(()=>document.fonts.ready);
   const sample={width,path,type,code,h1:await style(page.locator('h1').first()),provider:await style(page.locator('.tt-react').first()),overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)};
   if(await page.locator('h1 + p').count())sample.description=await style(page.locator('h1 + p').first());
   if(type==='practitioner'){
    sample.cityButton=await style(page.getByRole('button',{name:'Сохранить город',exact:true}));
    const input=page.locator('input').first();await input.focus();sample.cityInput=await style(input);
   }
   if(path==='/public/locations'){const input=page.locator('input').first();await input.focus();sample.legacyInput=await style(input);}
   results.push(sample);
  }
 }
 assert.deepEqual(unmatched,[]);
 await appendFile(report,'\n## '+phase+' computed\n\n```json\n'+JSON.stringify(results,null,2)+'\n```\n');
 console.log(JSON.stringify(results));
} finally {await browser.close();await server.close();}

```

## Read-only final integrity

Baseline 42 hashes unchanged. Home/NotFound actual paths below were discovered after implementation; their pre-change source hash was not captured (baseline runtime styles were). No claim of pre/post source hashing for those two files.

5e5abf07186bcdcf681fb41906db47af4d6d008455bc593951f217121c83baff  apps/web/src/pages/home/ui/HomePage.module.css
0b5428f8704e1150d278edb2b0b4c324538d756826cd74ea5062e0733a001481  apps/web/src/app/NotFoundPage.module.css

## Final smoke attempt1 — STOPPED on legacy city input

Gate coordinator: `make -C prog check` PASS attempt1; web and Storybook builds PASS, evidence memory/verification/0063-K06-style-gate.md. Source manifest474 digest ad4abacd2935f603cdfdc87e3dc4a944161533d2c6b9d40b003e507fbe337834. No local repeat of shared gates.

Final inline command: `make -C prog sh <<'SH'` then `PROBE_PHASE=Final node --input-type=module <<'JS'`, script below, `JS`, `SH`, within the exact SSH wrapper already stated.

Attempt1 exited2 on preservation comparison of PractitionerCityPanel input (desktop): before Onest Variable14px/400/22px, after selected family16px/400/24px; focus outline solid2px unchanged. City button comparison passed. This is page-base inheritance into a legacy input using inherited font. Per task constraint, stopped and informed coordinator; no source edits or weakened expectations. Subsequent interaction checks and PNG not reached. Final16 measurements collected in memory but not appended because assertion occurred before append; no PASS claimed. Real API/DB writes0, all API requests intercepted.

```js
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { appendFile, readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
const require=createRequire(resolve('apps/web/package.json'));
const {createServer}=await import(require.resolve('vite'));
const report='memory/verification/0063-K06-typography.md';
const phase=process.env.PROBE_PHASE;
const server=await createServer({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),cacheDir:resolve('.cache/k06-typography-smoke'),logLevel:'silent',server:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch();
const results=[];
const unmatched=[];
const account={id:'01900000-0000-4000-8000-000000000001',type:'owner',status:'active',email:'typography@example.test'};
let role=null,status=200,loginPending=false,releaseLogin=null;
const style=async locator=>locator.evaluate(e=>{const s=getComputedStyle(e);return {family:s.fontFamily,size:s.fontSize,weight:s.fontWeight,line:s.lineHeight,outline:s.outlineStyle,outlineWidth:s.outlineWidth};});
try {
 await server.listen();
 const origin='http://127.0.0.1:'+server.httpServer.address().port;
 const page=await browser.newPage({serviceWorkers:'block'});
 page.setDefaultTimeout(6000);
 await page.route('**/api/v1/**',async route=>{
  const p=new URL(route.request().url()).pathname,m=route.request().method();
  const json=(data,code=200)=>route.fulfill({status:code,contentType:'application/json',body:JSON.stringify(data)});
  if(p==='/api/v1/auth/sessions/current'&&m==='GET')return status!==200?json({error:{code:'FIXTURE',message:'Fixture'}},status):role?json({...account,type:role}):json({},401);
  if(p==='/api/v1/auth/sessions'&&m==='POST'){
    if(loginPending)await new Promise(resolve=>{releaseLogin=resolve;});
    return json({error:{code:'INVALID_CREDENTIALS',message:'Fixture rejection'}},401);
  }
  if(p==='/api/v1/practitioners/mine'&&m==='GET')return json({id:account.id,name:'Fixture practitioner',city:null});
  if(p==='/api/v1/public/locations'&&m==='GET')return json({items:[],total:0});
  if(p.startsWith('/api/v1/catalogs/')&&m==='GET')return json({items:[]});
  unmatched.push(m+' '+p);await route.abort();
 });
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:width===1440?1000:844});
  for(const [path,type,code] of [['/login',null,200],['/account','owner',200],['/account/password','owner',200],['/',null,200],['/missing-k06',null,200],['/account',null,503],['/public/locations',null,200],['/account','practitioner',200]]){
   role=type;status=code;
   await page.goto(origin+path);
   await page.locator('h1').first().waitFor();
   if(type==='practitioner')await page.getByRole('button',{name:'Сохранить город',exact:true}).waitFor();
   await page.evaluate(()=>document.fonts.ready);
   const sample={width,path,type,code,h1:await style(page.locator('h1').first()),provider:await style(page.locator('.tt-react').first()),overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)};
   if(await page.locator('h1 + p').count())sample.description=await style(page.locator('h1 + p').first());
   if(type==='practitioner'){
    sample.cityButton=await style(page.getByRole('button',{name:'Сохранить город',exact:true}));
    const input=page.locator('input').first();await input.focus();sample.cityInput=await style(input);
   }
   if(path==='/public/locations'){const input=page.locator('input').first();await input.focus();sample.legacyInput=await style(input);}
   results.push(sample);
  }
 }
 const baselineText=await readFile(report,'utf8');
 const baseline=JSON.parse(baselineText.split('## Baseline computed')[1].split('\`\`\`json\n')[1].split('\n\`\`\`')[0]);
 for(let i=0;i<results.length;i++){
   const before=baseline[i],after=results[i];
   assert.equal(after.overflow,false);
   assert.deepEqual(after.provider,before.provider);
   if(['/', '/missing-k06','/public/locations'].includes(after.path)||after.code===503)assert.deepEqual(after,before);
   if(after.cityButton){assert.deepEqual(after.cityButton,before.cityButton);assert.deepEqual(after.cityInput,before.cityInput);}
   if(after.legacyInput)assert.deepEqual(after.legacyInput,before.legacyInput);
   if(after.path==='/login'||after.type){
    assert(!after.h1.family.includes('Onest'));
    assert.equal(after.h1.weight,'600');
    assert.equal(after.h1.size,after.path==='/login'?(after.width===390?'27px':'31px'):after.path==='/account'?(after.width===390?'27px':'37px'):'27px');
    assert.equal(after.description.line,after.path==='/login'?'22.4px':'24px');
   }
 }
 await page.setViewportSize({width:1440,height:1000});
 role=null;status=200;
 for(const [query,message] of [['',''],['?expired=1','Для продолжения войдите заново.'],['?changed=1','Пароль изменён. Войдите заново.']]){
  await page.goto(origin+'/login'+query);
  await page.locator('#login-email').waitFor();
  if(message)await page.getByText(message,{exact:true}).waitFor();
 }
 await page.locator('#login-email').fill('typography@example.test');
 await page.locator('#login-password').fill('FixturePassword12');
 const opener=page.getByRole('button',{name:'Выбрать другой способ входа',exact:true});
 await opener.click();await page.getByRole('dialog').waitFor();await page.keyboard.press('Escape');
 assert.equal(await page.getByRole('dialog').isVisible(),false);
 assert.equal(await page.locator('#login-email').inputValue(),'typography@example.test');
 assert.equal(await page.locator('#login-password').inputValue(),'FixturePassword12');
 const submit=page.locator('form button[type=submit]');
 await submit.focus();
 const buttonStyle=await submit.evaluate(e=>{const s=getComputedStyle(e);return {font:s.fontFamily,size:s.fontSize,weight:s.fontWeight,line:s.lineHeight,color:s.color,outline:s.outlineStyle};});
 assert(!buttonStyle.font.includes('Onest'));assert.equal(buttonStyle.size,'16px');assert.equal(buttonStyle.color,'rgb(255, 255, 255)');
 loginPending=true;await submit.click();
 await page.waitForFunction(()=>document.querySelector('form button[type=submit]')?.disabled);
 assert(await submit.isDisabled());assert(releaseLogin);releaseLogin();
 await page.getByRole('alert').last().waitFor();await page.waitForFunction(()=>!document.querySelector('form button[type=submit]')?.disabled);
 for(const [type,label,href] of [['owner','Мой холдинг','/account/holding'],['practitioner','Мой календарь','/account/calendar'],['admin','Управление аккаунтами','/admin/accounts']]){
  role=type;await page.goto(origin+'/account');await page.getByRole('heading',{name:'Мой аккаунт',exact:true}).waitFor();
  await page.getByText(account.email,{exact:true}).waitFor();
  assert.equal(await page.getByRole('link',{name:new RegExp(label)}).getAttribute('href'),href);
  assert.equal(await page.getByRole('link',{name:/Сменить пароль/}).getAttribute('href'),'/account/password');
 }
 role=null;status=503;await page.goto(origin+'/account');
 await page.getByRole('heading',{name:'Не удалось проверить сессию',exact:true}).waitFor();
 status=200;role='owner';await page.getByRole('button',{name:'Повторить',exact:true}).click();
 await page.getByRole('heading',{name:'Мой аккаунт',exact:true}).waitFor();
 status=403;await page.goto(origin+'/account');await page.getByRole('heading',{name:'Доступ запрещён',exact:true}).waitFor();
 role=null;status=200;await page.goto(origin+'/login');await page.locator('#login-email').waitFor();await page.evaluate(()=>document.fonts.ready);
 await page.screenshot({path:'.cache/plan0063/K06-typography.png',fullPage:true});
 assert.deepEqual(unmatched,[]);
 console.log('PASS preservation16 views, role links, chooser values, login pending/error, guard retry/blocked, core '+JSON.stringify(buttonStyle));
 await appendFile(report,'\n## '+phase+' computed\n\n```json\n'+JSON.stringify(results,null,2)+'\n```\n');
 console.log(JSON.stringify(results));
} finally {await browser.close();await server.close();}

```

## CityCorrection computed

```json
[
  {
    "width": 1440,
    "path": "/account",
    "type": "owner",
    "code": 200,
    "h1": {
      "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
      "size": "37px",
      "weight": "600",
      "line": "42.55px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "provider": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "overflow": false,
    "description": {
      "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
      "size": "16px",
      "weight": "400",
      "line": "24px",
      "outline": "none",
      "outlineWidth": "3px"
    }
  },
  {
    "width": 1440,
    "path": "/account",
    "type": "practitioner",
    "code": 200,
    "h1": {
      "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
      "size": "37px",
      "weight": "600",
      "line": "42.55px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "provider": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "overflow": false,
    "description": {
      "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
      "size": "16px",
      "weight": "400",
      "line": "24px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "cityButton": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "13px",
      "weight": "500",
      "line": "18px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "cityInput": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22px",
      "outline": "solid",
      "outlineWidth": "2px"
    }
  },
  {
    "width": 390,
    "path": "/account",
    "type": "owner",
    "code": 200,
    "h1": {
      "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
      "size": "27px",
      "weight": "600",
      "line": "31.05px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "provider": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "overflow": false,
    "description": {
      "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
      "size": "16px",
      "weight": "400",
      "line": "24px",
      "outline": "none",
      "outlineWidth": "3px"
    }
  },
  {
    "width": 390,
    "path": "/account",
    "type": "practitioner",
    "code": 200,
    "h1": {
      "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
      "size": "27px",
      "weight": "600",
      "line": "31.05px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "provider": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "overflow": false,
    "description": {
      "family": "-apple-system, BlinkMacSystemFont, \"Segoe UI\", Arial, sans-serif",
      "size": "16px",
      "weight": "400",
      "line": "24px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "cityButton": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "13px",
      "weight": "500",
      "line": "18px",
      "outline": "none",
      "outlineWidth": "3px"
    },
    "cityInput": {
      "family": "\"Onest Variable\", sans-serif",
      "size": "14px",
      "weight": "400",
      "line": "22px",
      "outline": "solid",
      "outlineWidth": "2px"
    }
  }
]
```

## Authorized city slot correction

Coordinator explicitly reopened only AccountPage.module.css after the failed comparison. Added `.page > section.card` legacy font shorthand identical to installed @taskstree/voice-ui-kit/styles.css provider declaration: weight-normal/fs-body/lh-body/font. This direct child is the existing city panel; own action cards are inside .cards. No broad descendants/global/core edits. This temporary slot preservation remains until city migration K15. Baseline expectations were not changed.

Scoped format via `make -C prog sh`, stdin `pnpm exec prettier --write apps/web/src/pages/account/AccountPage.module.css`: PASS. CityCorrection probe below: PASS4views (owner/practitioner at1440/390), city input/button exact baseline preserved; page h1/body selected. SOURCE_READY v2 sent; source frozen again.

Exact invocation uses preceding wrapper with `PROBE_PHASE=CityCorrection`:

```js
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { appendFile, readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
const require=createRequire(resolve('apps/web/package.json'));
const {createServer}=await import(require.resolve('vite'));
const report='memory/verification/0063-K06-typography.md';
const phase=process.env.PROBE_PHASE;
const server=await createServer({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),cacheDir:resolve('.cache/k06-typography-smoke'),logLevel:'silent',server:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch();
const results=[];
const unmatched=[];
const account={id:'01900000-0000-4000-8000-000000000001',type:'owner',status:'active',email:'typography@example.test'};
let role=null,status=200;
const style=async locator=>locator.evaluate(e=>{const s=getComputedStyle(e);return {family:s.fontFamily,size:s.fontSize,weight:s.fontWeight,line:s.lineHeight,outline:s.outlineStyle,outlineWidth:s.outlineWidth};});
try {
 await server.listen();
 const origin='http://127.0.0.1:'+server.httpServer.address().port;
 const page=await browser.newPage({serviceWorkers:'block'});
 page.setDefaultTimeout(6000);
 await page.route('**/api/v1/**',async route=>{
  const p=new URL(route.request().url()).pathname,m=route.request().method();
  const json=(data,code=200)=>route.fulfill({status:code,contentType:'application/json',body:JSON.stringify(data)});
  if(p==='/api/v1/auth/sessions/current'&&m==='GET')return status!==200?json({error:{code:'FIXTURE',message:'Fixture'}},status):role?json({...account,type:role}):json({},401);
  if(p==='/api/v1/practitioners/mine'&&m==='GET')return json({id:account.id,name:'Fixture practitioner',city:null});
  if(p==='/api/v1/public/locations'&&m==='GET')return json({items:[],total:0});
  if(p.startsWith('/api/v1/catalogs/')&&m==='GET')return json({items:[]});
  unmatched.push(m+' '+p);await route.abort();
 });
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:width===1440?1000:844});
  for(const [path,type,code] of [['/account','owner',200],['/account','practitioner',200]]){
   role=type;status=code;
   await page.goto(origin+path);
   await page.locator('h1').first().waitFor();
   if(type==='practitioner')await page.getByRole('button',{name:'Сохранить город',exact:true}).waitFor();
   await page.evaluate(()=>document.fonts.ready);
   const sample={width,path,type,code,h1:await style(page.locator('h1').first()),provider:await style(page.locator('.tt-react').first()),overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)};
   if(await page.locator('h1 + p').count())sample.description=await style(page.locator('h1 + p').first());
   if(type==='practitioner'){
    sample.cityButton=await style(page.getByRole('button',{name:'Сохранить город',exact:true}));
    const input=page.locator('input').first();await input.focus();sample.cityInput=await style(input);
   }
   if(path==='/public/locations'){const input=page.locator('input').first();await input.focus();sample.legacyInput=await style(input);}
   results.push(sample);
  }
 }
 const text=await readFile(report,'utf8');
 const baseline=JSON.parse(text.split('## Baseline computed')[1].split('\`\`\`json\n')[1].split('\n\`\`\`')[0]);
 for(const sample of results){
 const before=baseline.find(x=>x.width===sample.width&&x.path===sample.path&&x.type===sample.type);
 assert.equal(sample.overflow,false);assert(!sample.h1.family.includes('Onest'));
 assert.equal(sample.description.size,'16px');assert.equal(sample.description.line,'24px');
 if(sample.cityInput){assert.deepEqual(sample.cityInput,before.cityInput);assert.deepEqual(sample.cityButton,before.cityButton);}
 }
 assert.deepEqual(unmatched,[]);
 await appendFile(report,'\n## '+phase+' computed\n\n```json\n'+JSON.stringify(results,null,2)+'\n```\n');
 console.log(JSON.stringify(results));
} finally {await browser.close();await server.close();}

```

## FinalInteractions computed

```json
[]
```

## Final acceptance and history

GATE_READY v2 coordinator: webbuild PASS, .cache/plan0063/K06-style-v2-web.log; manifest474files digest637b1fcc93836aaa9f65bbb2816c82ef7e59ca3e7f2abf7c714865aee5acd373. Check and Storybook v1PASS retained: v2 only Account CSS legacy slot correction.

Final attempt2: all16 view preservation/typography comparisons PASS, including both city controls at both widths. Home/AuthRoute/NotFound/public locations and .tt-react provider compare exactly with pre-change computed samples; no horizontal document overflow at1440x1000 or390x844. Login query alerts and chooser-close field preservation also passed. Then smoke failed at mistaken expected submit16px; actual14px. This was a harness error: selected Button.module.css explicitly declares600 14px/1.5, not page body16. Product and regression expectations unchanged. Coordinator confirmed correction. Attempt3 ran only remaining interaction/PNG probes below; PASS, exit0. No three consecutive failures: third attempt passed. Full auth suite not run.

Attempt2 script equals attempt1 with keyboard Tab before submit.focus, explicit outline assertion, bounded wait for fixture release, and form-scoped error alert. These harness improvements do not change regression/page/legacy expectations. It failed before pending interaction. Attempt3 script below records exact final corrected expectation14/21/600. All scripts ran via make sh stdin, with API matching only /api/v1/**; unknown requests abort+assertion. Real API/DB writes0; login POST was fixture-only.

| Element | Before computed | After verified | Source |
|---|---|---|---|
| Login h1 desktop | Onest31/600/37.2px | selected31/600/37.2px | existing production adaptation + round4 auth31 |
| Login h1 narrow | Onest31/600/37.2px | selected27/600; source line1.2 | round4 max600 auth27 |
| Login description | Onest14/400/22.4px | selected14/400/22.4px | existing hint1.6, tokens small14 |
| Account h1 desktop | Onest37/600/22px | selected37/600/42.55px | tokens page37; kit h1 line1.15 |
| Account h1 narrow | Onest27/600/22px | selected27/600/31.05px | retained narrow27, kit h1 line1.15 |
| Account description | Onest14/400/22.4px | selected16/400/24px | kit body16/1.5 |
| Password h1 | Onest27/600/22px | selected27/600/31.05px | retained heading27; kit h1 line1.15 |
| Password description | Onest14/400/22.4px | selected16/400/24px | kit body16/1.5 |
| Independent provider | Onest14/400/22px | unchanged | installed legacy provider |
| Legacy city input | Onest14/400/22px, focus solid2px | unchanged after slot correction | installed legacy provider tokens |
| Legacy city button | Onest13/500/18px | unchanged | installed legacy button |
| Login submit, already core-corrected baseline | selected14/600/21px | selected14/600/21px, white label, solid focus | existing selected Button; K06-css owns cascade fix |

Selected family is -apple-system, BlinkMacSystemFont, Segoe UI, Arial, sans-serif; comparison normalizes quotes without asserting actual OS fallback glyph font. Account own card title source20/600/1.35, paragraphs source16/1.5; direct-child selectors isolate added line-height from legacy headings. Root base400/16/1.5 from ADR0057 kit base + tokens. Existing login description/home-link14 and account/password sizes/weights preserved. Baseline global/provider remains Onest; no global migration claim.

## Successful remaining inline smoke

Exact invocation: `ssh taskstree-local 'cd -- /home/vladimir/Documents/TakeRoom && make -C prog sh <<...'` with shell=/bin/sh login=false. Remote stdin structure:

```sh
make -C prog sh <<'SH'
PROBE_PHASE=FinalInteractions node --input-type=module <<'JS'
# full script below
JS
SH
```

```js
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { appendFile, readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
const require=createRequire(resolve('apps/web/package.json'));
const {createServer}=await import(require.resolve('vite'));
const report='memory/verification/0063-K06-typography.md';
const phase=process.env.PROBE_PHASE;
const server=await createServer({root:resolve('apps/web'),configFile:resolve('apps/web/vite.config.ts'),cacheDir:resolve('.cache/k06-typography-smoke'),logLevel:'silent',server:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch();
const results=[];
const unmatched=[];
const account={id:'01900000-0000-4000-8000-000000000001',type:'owner',status:'active',email:'typography@example.test'};
let role=null,status=200,loginPending=false,releaseLogin=null;
const style=async locator=>locator.evaluate(e=>{const s=getComputedStyle(e);return {family:s.fontFamily,size:s.fontSize,weight:s.fontWeight,line:s.lineHeight,outline:s.outlineStyle,outlineWidth:s.outlineWidth};});
try {
 await server.listen();
 const origin='http://127.0.0.1:'+server.httpServer.address().port;
 const page=await browser.newPage({serviceWorkers:'block'});
 page.setDefaultTimeout(6000);
 await page.route('**/api/v1/**',async route=>{
  const p=new URL(route.request().url()).pathname,m=route.request().method();
  const json=(data,code=200)=>route.fulfill({status:code,contentType:'application/json',body:JSON.stringify(data)});
  if(p==='/api/v1/auth/sessions/current'&&m==='GET')return status!==200?json({error:{code:'FIXTURE',message:'Fixture'}},status):role?json({...account,type:role}):json({},401);
  if(p==='/api/v1/auth/sessions'&&m==='POST'){
    if(loginPending)await new Promise(resolve=>{releaseLogin=resolve;});
    return json({error:{code:'INVALID_CREDENTIALS',message:'Fixture rejection'}},401);
  }
  if(p==='/api/v1/practitioners/mine'&&m==='GET')return json({id:account.id,name:'Fixture practitioner',city:null});
  if(p==='/api/v1/public/locations'&&m==='GET')return json({items:[],total:0});
  if(p.startsWith('/api/v1/catalogs/')&&m==='GET')return json({items:[]});
  unmatched.push(m+' '+p);await route.abort();
 });
 await page.setViewportSize({width:1440,height:1000});
 role=null;status=200;
 for(const [query,message] of [['',''],['?expired=1','Для продолжения войдите заново.'],['?changed=1','Пароль изменён. Войдите заново.']]){
  await page.goto(origin+'/login'+query);
  await page.locator('#login-email').waitFor();
  if(message)await page.getByText(message,{exact:true}).waitFor();
 }
 await page.locator('#login-email').fill('typography@example.test');
 await page.locator('#login-password').fill('FixturePassword12');
 const opener=page.getByRole('button',{name:'Выбрать другой способ входа',exact:true});
 await opener.click();await page.getByRole('dialog').waitFor();await page.keyboard.press('Escape');
 assert.equal(await page.getByRole('dialog').isVisible(),false);
 assert.equal(await page.locator('#login-email').inputValue(),'typography@example.test');
 assert.equal(await page.locator('#login-password').inputValue(),'FixturePassword12');
 const submit=page.locator('form button[type=submit]');
 await page.keyboard.press('Tab');await submit.focus();
 const buttonStyle=await submit.evaluate(e=>{const s=getComputedStyle(e);return {font:s.fontFamily,size:s.fontSize,weight:s.fontWeight,line:s.lineHeight,color:s.color,outline:s.outlineStyle};});
 assert(!buttonStyle.font.includes('Onest'));assert.equal(buttonStyle.size,'14px');assert.equal(buttonStyle.line,'21px');assert.equal(buttonStyle.weight,'600');assert.equal(buttonStyle.color,'rgb(255, 255, 255)');assert.equal(buttonStyle.outline,'solid');
 loginPending=true;await submit.click();
 await page.waitForFunction(()=>document.querySelector('form button[type=submit]')?.disabled);
 assert(await submit.isDisabled());for(let i=0;!releaseLogin&&i<60;i++)await page.waitForTimeout(50);assert(releaseLogin);releaseLogin();
 await page.locator('form').getByRole('alert').waitFor();await page.waitForFunction(()=>!document.querySelector('form button[type=submit]')?.disabled);
 for(const [type,label,href] of [['owner','Мой холдинг','/account/holding'],['practitioner','Мой календарь','/account/calendar'],['admin','Управление аккаунтами','/admin/accounts']]){
  role=type;await page.goto(origin+'/account');await page.getByRole('heading',{name:'Мой аккаунт',exact:true}).waitFor();
  await page.getByText(account.email,{exact:true}).waitFor();
  assert.equal(await page.locator('main').getByRole('link',{name:new RegExp(label)}).getAttribute('href'),href);
  assert.equal(await page.getByRole('link',{name:/Сменить пароль/}).getAttribute('href'),'/account/password');
 }
 role=null;status=503;await page.goto(origin+'/account');
 await page.getByRole('heading',{name:'Не удалось проверить сессию',exact:true}).waitFor();
 status=200;role='owner';await page.getByRole('button',{name:'Повторить',exact:true}).click();
 await page.getByRole('heading',{name:'Мой аккаунт',exact:true}).waitFor();
 status=403;await page.goto(origin+'/account');await page.getByRole('heading',{name:'Доступ запрещён',exact:true}).waitFor();
 role=null;status=200;await page.goto(origin+'/login');await page.locator('#login-email').waitFor();await page.evaluate(()=>document.fonts.ready);
 await page.screenshot({path:'.cache/plan0063/K06-typography.png',fullPage:true});
 assert.deepEqual(unmatched,[]);
 console.log('PASS remaining role links, chooser values, login pending/error, guard retry/blocked, core '+JSON.stringify(buttonStyle));
 await appendFile(report,'\n## '+phase+' computed\n\n```json\n'+JSON.stringify(results,null,2)+'\n```\n');
 console.log(JSON.stringify(results));
} finally {await browser.close();await server.close();}

```

Output: PASS remaining role links, chooser values, login pending/error, guard retry/blocked, core selected14/600/21px rgb(255,255,255) solid outline. Unmatched0. Screenshot .cache/plan0063/K06-typography.png saved1440x1000 and visually viewed via SSH base64 image transport (no file copy to CLI). Header, description, labels, full-width white-label submit, chooser and home link readable; no clipping/overlap. Narrow computed overflow checks are component checks, not postponed mobile-product acceptance.

Limitations: fixture session/account/profile/catalog only, no live authenticated API or writes, no real native-window focus claim. Existing auth hooks/contracts42source hashes unchanged. Home/NotFound prehash omission is explicitly recorded above; runtime baseline exact comparison passed. ReturnTo routing preserved by unchanged TSX/hooks; not independently re-exercised here. New page-base changes inherited page text intentionally; unmigrated city slot explicitly preserved until K15. Contacts/API/DB untouched. Shared core changes belong to other executor. No commit/push.

Final hygiene: scoped git diff --check PASS; make sh inline Node terminal-newline/trailing-whitespace validation PASS for both untracked text files; read-only42baseline +2late path hashes unchanged (44total). Screenshot visually reviewed.
