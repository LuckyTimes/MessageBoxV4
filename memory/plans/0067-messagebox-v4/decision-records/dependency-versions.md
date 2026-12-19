# D09-r3 — evidence и границы допуска

- State: **review**; artifactReadyForDownstream=true for bounded015/016 after coordinator014 stage; all four finalized dependencies consumed. Task runtime acceptance remains pending016.
- Checked: 2026-11-09T16:40:02.496646+00:00; taskstree-local → vladimir-CompName; cwd /home/vladimir/Documents/MessageBoxV4+.
- [ADR](../../../decisions/0067-messagebox-dependency-versions.md) SHA-256 **21d8d1df98f067296de2cd15797e206f6ecd0a3cc6d94d24c456b1a817151cb5**.
- [Полный JSON evidence](../execution-run/results/MB4-009.json) содержит точные URL/time, engines/peers/exports/scripts/SRI, API paths/hashes, OCI manifests, advisories и failed probes.
- Source HEAD c5148946340d06c9549ea3a539daab723c88fad5 проверен read-only из target cwd. Оба Playbook отсутствуют. Install/build/test/runtime PASS не заявляется; shared status/registry/DAG и продуктовые файлы не менялись.

## 1. Input revision fence

| Dependency | Path relative prog | Consumed state | SHA-256 |
| --- | --- | --- | --- |
| MB4-001 ADR | memory/decisions/0067-messagebox-baseline.md | accepted | 9d54cec7259d3a5fe8a9ffe2ff0ebdc03095b80f8c746f00f568c7c91ef1e1a4 |
| MB4-001 record | memory/plans/0067-messagebox-v4/decision-records/baseline.md | accepted | 6c84c13098bd2af98606dd2b8a4257a5b3f6eb79f0531dcc05c1b44f10cc8fb9 |
| MB4-006 ADR | memory/decisions/0067-messagebox-sdk-distribution.md | accepted | 413a0167ca67add7b860366eb16532ab11a41a07bf36ab9b014c3dc4489125ce |
| MB4-006 record | memory/plans/0067-messagebox-v4/decision-records/sdk-distribution.md | accepted | 397692fc9ea15148174ad73a10e17016ce5bbab3bc5b6984512ffd397cee9ad7 |
| MB4-007 ADR | memory/decisions/0067-messagebox-transport.md | accepted | 938e58a5e558975ac5b3a6e69ef1cc2f225bca31340b651f034c81593ae3f553 |
| MB4-007 record | memory/plans/0067-messagebox-v4/decision-records/transport.md | accepted | 68fe2f79b07c4e008b08495bfe7827f53d6ab05293d65e7c0c00e9bbdd7d80c4 |
| MB4-008 ADR | memory/decisions/0067-messagebox-ui-foundation.md | accepted | e9a5f01abe396385216c1235f62dc779a23e539c147be9ced29ba03a9b58c412 |
| MB4-008 record | memory/plans/0067-messagebox-v4/decision-records/ui-foundation.md | accepted | 1865bd35f96822b2de4f9987a74dbbf3a2e60a3e9e096609c2f5a87606c21a56 |

D11-r3: preserve in-place, archive=[], no deleted TakeRoom app restoration. D05-r3: WSS/Centrifugo, multipart, authorized Range/HEAD, PCM1920B/60ms, queue≤5; no SSE/Socket.IO/WebRTC substitution. D06-r3: app-local UI/CSS Modules, no UI/Storybook dependencies; source theme palette/provenance visual gap067/080. D04-r2-accepted: browser ESM, bundled public schemas, portable declarations, no server SDK. Fresh-auth renewal over proof-bound HTTPS remains frame/backend behavior; it adds no library/package. Both exact final hashes matched the author handoff. Изменившиеся bytes требуют повторной сверки, hash не заменяет acceptance.

## 2. Declared → selected catalog

Все exact-version metadata проверены в official registry.npmjs.org 2026-11-09. Будущие manifests используют catalog:, а catalog — exact values. No actual consumer = no install. Metadata response hash и поля сохранены; скачивание/исполнение не смешаны.

| Component | Observed declaration | Exact selected | Consumer/timing | License metadata | Module type | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| pnpm | 12.16.1 | 12.16.1 | 015 tools image | MIT | module | SRI bytes/static API |
| typescript | ~6.0.3 | 6.0.3 | root tooling; Vitest explicit021 tests | Apache-2.0 | not_declared | SRI bytes/static API |
| eslint | ^10.13.0 | 10.13.0 | root tooling; Vitest explicit021 tests | MIT | commonjs | registry SRI; bytes gate016 |
| @eslint/js | ^10.0.1 | 10.0.1 | root tooling; Vitest explicit021 tests | MIT | not_declared | registry SRI; bytes gate016 |
| typescript-eslint | ^8.72.1 | 8.72.1 | root tooling; Vitest explicit021 tests | MIT | commonjs | SRI bytes/static API |
| eslint-plugin-react-hooks | ^7.1.1 | 7.1.1 | root tooling; Vitest explicit021 tests | MIT | not_declared | registry SRI; bytes gate016 |
| eslint-config-prettier | ^10.1.8 | 10.1.8 | root tooling; Vitest explicit021 tests | MIT | commonjs | registry SRI; bytes gate016 |
| globals | ^17.13.0 | 17.13.0 | root tooling; Vitest explicit021 tests | MIT | not_declared | registry SRI; bytes gate016 |
| prettier | ^3.9.10 | 3.9.10 | root tooling; Vitest explicit021 tests | MIT | commonjs | registry SRI; bytes gate016 |
| vitest | ^5.0.5 | 5.0.5 | root tooling; Vitest explicit021 tests | MIT | module | SRI bytes/static API |
| @types/node | ^26.6.6 | 26.6.6 | root tooling; Vitest explicit021 tests | MIT | not_declared | registry SRI; bytes gate016 |
| zod | ^4.6.7 | 4.6.7 | contracts/API/web; SDK087 | MIT | module | SRI bytes/static API |
| @nestjs/common | ^12.3.2 | 12.3.2 | apps/api017 | MIT | module | SRI bytes/static API |
| @nestjs/core | ^12.3.2 | 12.3.2 | apps/api017 | MIT | module | SRI bytes/static API |
| @nestjs/platform-express | ^12.3.2 | 12.3.2 | apps/api017 | MIT | module | SRI bytes/static API |
| @nestjs/cli | ^12.0.11 | 12.0.11 | apps/api017 | MIT | module | registry SRI; bytes gate016 |
| reflect-metadata | ^0.2.2 | 0.2.2 | apps/api017 | Apache-2.0 | commonjs | registry SRI; bytes gate016 |
| rxjs | ^7.8.2 | 7.8.2 | apps/api017 | Apache-2.0 | not_declared | registry SRI; bytes gate016 |
| drizzle-orm | ^0.45.4 | 0.45.4 | apps/api020; kit dev only | Apache-2.0 | module | SRI bytes/static API |
| drizzle-kit | ^0.31.11 | 0.31.10 | apps/api020; kit dev only | MIT | not_declared | SRI bytes/static API |
| pg | ^8.23.1 | 8.23.1 | apps/api020; kit dev only | MIT | not_declared | SRI bytes/static API |
| @types/pg | ^8.23.1 | 8.23.1 | apps/api020; kit dev only | MIT | not_declared | registry SRI; bytes gate016 |
| react | ^19.3.1 | 19.3.1 | apps/web018 | MIT | not_declared | SRI bytes/static API |
| react-dom | ^19.3.1 | 19.3.1 | apps/web018 | MIT | not_declared | SRI bytes/static API |
| @types/react | ^19.3.0 | 19.3.0 | apps/web018 | MIT | not_declared | registry SRI; bytes gate016 |
| @types/react-dom | ^19.3.0 | 19.3.0 | apps/web018 | MIT | not_declared | registry SRI; bytes gate016 |
| react-router | ^8.5.1 | 8.5.1 | apps/web018 | MIT | module | SRI bytes/static API |
| @tanstack/react-query | ^5.105.0 | 5.105.0 | apps/web018 | MIT | module | SRI bytes/static API |
| vite | ^8.3.5 | 8.3.5 | web018 build; SDK087 | MIT | module | SRI bytes/static API |
| @vitejs/plugin-react | ^6.1.2 | 6.1.2 | web018 build; SDK087 | MIT | module | SRI bytes/static API |
| centrifuge | new direct dependency for D05; V3 pin for centrifuge | 5.7.4 | 079 browser realtime; shared path gate; deferred | MIT | not_declared | SRI bytes/static API |
| ws | new direct dependency for D05; V3 pin for centrifuge | 8.21.0 | 064 call-media-adapter.ts; deferred | MIT | not_declared | SRI bytes/static API |
| @types/ws | new direct dependency for D05; V3 pin for centrifuge | 8.18.1 | 064 call-media-adapter.ts; deferred | MIT | not_declared | SRI bytes/static API |

Нет class-validator/class-transformer — используется Zod pipe. Drizzle optional peers для других DB, pg-native, React compiler/Babel, ws bufferutil/utf-8-validate не добавляются автоматически. Type absent означает проверку conditional exports/CJS interop на стадии actual build, не декларацию ESM.

### Compatibility matrix

| Связка | Published/static evidence | Remaining proof |
| --- | --- | --- |
| Node26.13/pnpm12.16.1/TS6.0.3/ESLint10.13/typescript-eslint8.72 | engines включают Node26; TS peer >=4.8.4 <6.1, ESLint^10; hooks7.1.1 допускает10 | actual package manager/config/lint/types016 |
| Nest12.3.2/RxJS7.8.2/reflect0.2.2 | aligned Nest^12 peers, RxJS^7.1, reflect^0.1.12 or^0.2; ESM. Controller/PipeTransform/NestFactory/StreamableFile/FileInterceptor/MulterOptions found | emitted NodeNext/decorators/imports, route/body/security017/058 |
| Zod4.6.7 | uuid/datetime/email declarations and conditional exports | real DTO parsing/errors/serialization019 |
| ORM0.45.4/pg8.23.1/PG18.6/kit0.31.10 | ORM pg>=8; pgSchema/NodePgDatabase/transaction; kit defineConfig/PostgresCredentials/dialect/schema/out, no restrictive ORM peer | generation/migration/rollback020, actual transaction/RLS |
| React19.3.1/Router8.5.1/Query5.105 | DOM peer^19.3.1; Router React>=19.2.7 Node>=22.22; Query React18/19; createRoot/createBrowserRouter/RouterProvider/QueryClient/useQuery | browser route/data/revoke018/079 |
| Vite8.3.5/plugin-react6.1.2/Vitest5.0.5 | plugin Vite^8; Vitest Vite6.4/7/8 Node>=26; LibraryOptions/formats and TS declaration/emitDeclarationOnly present | actual Node/browser/SDK builds; optional compiler absent |
| SDK087 | Vite ESM + explicit public browser interface + TS declarations can avoid a new d.ts bundler | extracted archive resolves all own types/runtime outside repo, no workspace imports/backend/private keys |
| Centrifuge5.7.4/Centrifugo6.9.6 | exact V3 pins; client newSubscription/connect/getToken; official HTTP publish docs | refresh/reconnect/revoke/replay/resync053/079; gateway084 |
| ws8.21/@types8.18.1 | WebSocketServer/handleUpgrade API retained, Node>=10; used types stable | binary frame/fragment/maxPayload/queue control, perMessageDeflate=false, Origin/ticket sanitization064 |

API member paths and sha256 are in JSON. Symbol presence is not behavior proof. Registry signature/provenance references recorded where supplied; publisher-signature cryptographic verification not_run. SRI equality verifies correspondence to fetched metadata only.

### Exact npm artifact SRI

| Package | Integrity | Official metadata |
| --- | --- | --- |
| pnpm@12.16.1 | sha512-CR0d7nknV1Zhsl2rPCrjHK/BxU1rce1qZgDPDByxBDSkR+rhQBXxsj4ua+3u1535SpMuIWTSgyKA3OP7MvZW0Q== | [pnpm](https://registry.npmjs.org/pnpm/12.16.1) |
| typescript@6.0.3 | sha512-y2TvuxSZPDyQakkFRPZHKFm+KKVqIisdg9/CZwm9ftvKXLP8NRWj38/ODjNbr43SsoXqNuAisEf1GdCxqWcdBw== | [typescript](https://registry.npmjs.org/typescript/6.0.3) |
| eslint@10.13.0 | sha512-UohDjD4zSzEwhf58M3O7vc/ycc8O1I7dNlhtD0WxE8Px8EHNJKtUwzBqrzeGhisRuv2ag4sAYswszCJRgKXYUg== | [eslint](https://registry.npmjs.org/eslint/10.13.0) |
| @eslint/js@10.0.1 | sha512-zeR9k5pd4gxjZ0abRoIaxdc7I3nDktoXZk2qOv9gCNWx3mVwEn32VRhyLaRsDiJjTs0xq/T8mfPtyuXu7GWBcA== | [@eslint/js](https://registry.npmjs.org/@eslint%2fjs/10.0.1) |
| typescript-eslint@8.72.1 | sha512-3Li9FfPmQp45nxEtFD1ZCrYFI3cYK5kpyNtmm1H7lMagm8u9sy6PTjy3ytwQZs7KNukOyKFHAZ6z6GjYFeaeXw== | [typescript-eslint](https://registry.npmjs.org/typescript-eslint/8.72.1) |
| eslint-plugin-react-hooks@7.1.1 | sha512-f2I7Gw6JbvCexzIInuSbZpfdQ44D7iqdWX01FKLvrPgqxoE7oMj8clOfto8U6vYiz4yd5oKu39rRSVOe1zRu0g== | [eslint-plugin-react-hooks](https://registry.npmjs.org/eslint-plugin-react-hooks/7.1.1) |
| eslint-config-prettier@10.1.8 | sha512-82GZUjRS0p/jganf6q1rEO25VSoHH0hKPCTrgillPjdI/3bgBhAE1QzHrHTizjpRvy6pGAvKjDJtk2pF9NDq8w== | [eslint-config-prettier](https://registry.npmjs.org/eslint-config-prettier/10.1.8) |
| globals@17.13.0 | sha512-RwMTC61u7hrG3ZJMkZQOK4JLJrKS8QtoTii63EmWvFXHqycY9FObBJQCbsLxSO8kjKhWE5kV1GC+Vb1g3RI0Zg== | [globals](https://registry.npmjs.org/globals/17.13.0) |
| prettier@3.9.10 | sha512-skGHTH1Yb9QvaTC4hWnRTzEYtCpApF0UMBPz+t/0ZPzP8ihefo/btKd+QA7pUE0fEwA1SbS/NmhyEcstdXOIdA== | [prettier](https://registry.npmjs.org/prettier/3.9.10) |
| vitest@5.0.5 | sha512-cPODOMF8YnkiiYtDdHo6n4wWmBrOBBbOIYH2d33M4l3CdNn72h+qMmO6uXffUN6A5AZFXNND/d+krS9mgkXRfg== | [vitest](https://registry.npmjs.org/vitest/5.0.5) |
| @types/node@26.6.6 | sha512-MzQj+8Kx3XI40OmUAE6Qoh58ZMNstNNMwn2nfd3qWsfe7nDNSqJNzes4njhz6AHwrSHOffSLwXU6yb474Q4aog== | [@types/node](https://registry.npmjs.org/@types%2fnode/26.6.6) |
| zod@4.6.7 | sha512-g8W2D2kU6a8untc053fX1uVBKzM7yqAxW/3zwk83+6RyF2+SKOuV+c0wBDhUwzV1PaGapmZH+rmcUzPf+3CGwg== | [zod](https://registry.npmjs.org/zod/4.6.7) |
| @nestjs/common@12.3.2 | sha512-XPNu75rXiDBuQ/EECiA0urFJ7bAycA1/xTrKnKct5vEF7A5FE0LyOem/EhRZI0Cq1xAGPDuTB89sFMqeSPWjzQ== | [@nestjs/common](https://registry.npmjs.org/@nestjs%2fcommon/12.3.2) |
| @nestjs/core@12.3.2 | sha512-lCDN5iC4BoG9k5Sk/tG2EF4VAtoZABFjN4e0nk9xKK3ytD4eSMc9ma1Y092t/navenlf3roTtCDUZ/RIHzYjCw== | [@nestjs/core](https://registry.npmjs.org/@nestjs%2fcore/12.3.2) |
| @nestjs/platform-express@12.3.2 | sha512-wbe1zd6xWLW8qI6t3RP3SqqQnp32pVAfXKqttcp/geL5ys6xw6c/HkASXLNvwlf7IzMLxnpqANtHHwcF4waqRA== | [@nestjs/platform-express](https://registry.npmjs.org/@nestjs%2fplatform-express/12.3.2) |
| @nestjs/cli@12.0.11 | sha512-ExNgbKfhwMNXCV6FbQQnQOcxuubkDPcpYXUh+jkFn5Xm+WkdP+wjYS0KqyZgFSfpY24mST6y50UOEHVsvQME1A== | [@nestjs/cli](https://registry.npmjs.org/@nestjs%2fcli/12.0.11) |
| reflect-metadata@0.2.2 | sha512-urBwgfrvVP/eAyXx4hluJivBKzuEbSQs9rKWCrCkbSxNv8mxPcUZKeuoF3Uy4mJl3Lwprp6yy5/39VWigZ4K6Q== | [reflect-metadata](https://registry.npmjs.org/reflect-metadata/0.2.2) |
| rxjs@7.8.2 | sha512-dhKf903U/PQZY6boNNtAGdWbG85WAbjT/1xYoZIC7FAY0yWapOBQVsVrDl58W86//e1VpMNBtRV4MaXfdMySFA== | [rxjs](https://registry.npmjs.org/rxjs/7.8.2) |
| drizzle-orm@0.45.4 | sha512-NiM1YZpJ2UxyeE67DpDDZ+Tsw4YLX3trSlkNT7Tm9eKoUNb1LvaAaQzXgYQsWs+AQ9TUmmwMmBOCXuqqxUWKKQ== | [drizzle-orm](https://registry.npmjs.org/drizzle-orm/0.45.4) |
| drizzle-kit@0.31.10 | sha512-7OZcmQUrdGI+DUNNsKBn1aW8qSoKuTH7d0mYgSP8bAzdFzKoovxEFnoGQp2dVs82EOJeYycqRtciopszwUf8bw== | [drizzle-kit](https://registry.npmjs.org/drizzle-kit/0.31.10) |
| pg@8.23.1 | sha512-aL96AHANtWjPLDOLqnhx+ngp9+UK7ETEU8VJrDCGvsSSi/mGLcWYsS6Herg7lmaBJe4uwrfqsa7gTEFaSizDoQ== | [pg](https://registry.npmjs.org/pg/8.23.1) |
| @types/pg@8.23.1 | sha512-fKVHpikPdg4GKks3JuLEhvwSyvwzF23hnabPy6DD8ljVbC7+6J5dQzdv4arV6jqq57djnMgs1HKBxX4P8aBI3A== | [@types/pg](https://registry.npmjs.org/@types%2fpg/8.23.1) |
| react@19.3.1 | sha512-QNhWdt7nrgVWWQG58QuGsAR3jv3Hbe4mb4vz7w2csnHavciZJgda1CPNaldF6eVxv90ud3jUXpKlHL69gO38yw== | [react](https://registry.npmjs.org/react/19.3.1) |
| react-dom@19.3.1 | sha512-Y0bARz53lhEC1NMCASs0/j+faB/zqt3R8hpvg1e8+61ZVJ4UL0UdC4cBbXfZMcIuhrfgeILTLe+ZeBCavQPtKQ== | [react-dom](https://registry.npmjs.org/react-dom/19.3.1) |
| @types/react@19.3.0 | sha512-N0rFCuH9YoxG9/m61l9MfpJKfmLOVU0em7ipIz6TRgSSkvReLB9vL85GB+yr8Bs5leqpvg96JSwF4ZS1s4viQg== | [@types/react](https://registry.npmjs.org/@types%2freact/19.3.0) |
| @types/react-dom@19.3.0 | sha512-ZI7bU42mZXXKHn/qNLEw2IrbiINU7X5+vfgdixBHkCNpYWXjKgfQ/P+uyGb5CjOLB9UcnTeg3rylQtV2hym44Q== | [@types/react-dom](https://registry.npmjs.org/@types%2freact-dom/19.3.0) |
| react-router@8.5.1 | sha512-5u1eQ46QjuXjNfEnLwzrnou1Bm5dquO3xjVYkkMYCudtkicD2AQHtx+fvXzPATtPJx8TW6DR1x1TDRqsfHyZBw== | [react-router](https://registry.npmjs.org/react-router/8.5.1) |
| @tanstack/react-query@5.105.0 | sha512-y+hMuDERvgg6ay1da0V1a6ZC0ZONt7dELxSFkqRZuwm7p1TTZs0MoXrPlBRflIpRoYjvzQVYxycnLImpFLhWrw== | [@tanstack/react-query](https://registry.npmjs.org/@tanstack%2freact-query/5.105.0) |
| vite@8.3.5 | sha512-z1YpjieJ9g0ebTmQpLBv/oq9E3F9EIlOe+7LahW8SrE3LTiG3udBRUXQOlYXP9b+IC2q2phHeVxj9xGlw34OEQ== | [vite](https://registry.npmjs.org/vite/8.3.5) |
| @vitejs/plugin-react@6.1.2 | sha512-fhJNGUdscQa4HkI0xFxwonWyhnVReCPDbXI7FH7jmzpnVCrFQI7PRrhWecO263610vOrs9tr2Y4xcf8uAdFxbw== | [@vitejs/plugin-react](https://registry.npmjs.org/@vitejs%2fplugin-react/6.1.2) |
| centrifuge@5.7.4 | sha512-PnkJSS5uDPcdIDK4kkrgVCiT7RT+4xUTVjO9FfUjrUpOdPNKXgjfY+6gdG+RQKGSRP7AxP4NxCuFk0Eb4sjrWw== | [centrifuge](https://registry.npmjs.org/centrifuge/5.7.4) |
| ws@8.21.0 | sha512-Vsp28b7DRcimFQvrqu2Wek3z1iYxDCWqHYB8Qsnk/S4RfaCQzPGPyBNuVjJV3cd6UiKtUtp6sNM77gWvzcCH+g== | [ws](https://registry.npmjs.org/ws/8.21.0) |
| @types/ws@8.18.1 | sha512-ThVF6DCVhA8kUGy+aazFQ4kXQ7E1Ty7A3ypFOe0IcJV8O/M511G99AW24irKrW56Wt44yG9+ij8FaqoBGkuBXg== | [@types/ws](https://registry.npmjs.org/@types%2fws/8.18.1) |

Bootstrap @pnpm/exe.linux-x64@12.16.1: MIT, SRI sha512-RK//8ZLcXGW8A2k8bQOXZDBN1Qu92zN4dYnG1bzj1zoQ1fkZ6jNzZ1AvXtsfGVma795CJtvoaF5bLXf4l/FIUw==. Metadata verified; executable bytes/entry inside tools image015 pending. No host installation.

## 3. Immutable images

Official Docker registry index/child manifests were fetched over HTTPS and body SHA-256 recomputed; linux/amd64 chosen. Config digests verified for original8 images, Centrifugo index/child separately. No image layers pulled/executed. Version env is metadata.

| Image/tag | Consumer | Version env | Index/manifest digest | linux/amd64 digest |
| --- | --- | --- | --- | --- |
| library/node:26-trixie-slim | 015 tools/build | ['NODE_VERSION=26.13.0'] | sha256:5adad64f9a1fca2d51972caa65983634c8a774eb300d72b20f7f2a0f60368072 | sha256:6f3406bb40734a2cbe3c78c3a5d9a467113b41b7a4c653a8d0534a276c67afdf |
| library/postgres:18-trixie | 015/020 DB | ['PG_MAJOR=18', 'PG_VERSION=18.6-1.pgdg13+2'] | sha256:e3d24f6906d0760bf4da0dae872415391ededefad23fd471c47dc53b0ddf3c42 | sha256:e923a22ac074261dd73970c57edf659475bf0497cb9456f17d98ed7cdd3ca913 |
| library/nginx:1.30-alpine | 018/084 ingress | ['NGINX_VERSION=1.30.6'] | sha256:583b7f2fce1cdb8da5ad5c39ebd3c33b98b87d493190e548bdee1fa8c619c311 | sha256:bb8f722b4be005fcd7827816a136ab779fd40185d85b5171be915cc7fc0575c7 |
| cloudflare/cloudflared:2026.10.6 | optional084; no activation | [] | sha256:004d843fa5fdc3103983fd580ee19fab4a8fa98add31f87249c1659e848c98e0 | sha256:50b3d325d454037038203047e5e0d8a5c759b470b7ed59b8df11d3aff85ce809 |
| verdaccio/verdaccio:6.11 | shared reference only | ['NODE_VERSION=24.22.1'] | sha256:82f4decaf1c9eff885bf7a1227335f78581ff715288d5f38898e67e28b3bfbdd | sha256:8fc9be34bc675ccc96f7c68c7999911fdac8019158a9f79239b68776507d8e5b |
| library/registry:3.1 | shared reference only | [] | sha256:38907510915c3f1604c7e83d6ab602ab3020d092f73bdaed8696773693ff768c | sha256:52b489ad8e6f40d1a676702e3ce398ec796ce38f08fbb786e1f324baa12d84b8 |
| library/python:3.12.12-slim-bookworm@sha256:593bd06efe90efa80dc4eee3948be7c0fde4134606dd40d8dd8dbcade98e669c | 102 TG/MAX | ['PYTHON_VERSION=3.12.12'] | sha256:593bd06efe90efa80dc4eee3948be7c0fde4134606dd40d8dd8dbcade98e669c | sha256:2986c55feb36e6cae00fa1fefb454283e4b33f35e75ff8bdd123b134130be301 |
| library/golang:1.26.5-bookworm@sha256:53eeac89074db483fdf0ab3be1df32bf6e47562263d2d0d6baa7f26acb4957dd | 102 WA build | ['GOLANG_VERSION=1.26.5'] | sha256:53eeac89074db483fdf0ab3be1df32bf6e47562263d2d0d6baa7f26acb4957dd | sha256:0d327c83532d3cdeeeebab56ce85962bf09cb89545355b10207c7771b0c3713f |
| centrifugo/centrifugo:v6.9.6@sha256:1e61f05cc5515c15198173b6a2f49c0df255a42d793b3c0563a96119c37213df | 053/084; deferred | [] | sha256:1e61f05cc5515c15198173b6a2f49c0df255a42d793b3c0563a96119c37213df | sha256:1e61f05cc5515c15198173b6a2f49c0df255a42d793b3c0563a96119c37213df |

Use repository:tag@index-digest plus explicit linux/amd64 or listed child digest; never mutable tag alone. Digest change stops affected admission. Image SBOM/OS advisories/license aggregate/native execution remain not_run015/102. Preserve upstream and per-package notices; one image label is not an aggregate license. Shared cache references do not authorize shared service startup/changes. cloudflared --allowed-mail and WSS/audio/upload proxy behavior have not been executed; no tunnel readiness/activation claim.

## 4. Provider preservation, ABI and provenance

Keep private account-scoped services/state behind versioned ports, ledger before side effects, unknown/by-key recovery, cursor commit before ACK, single native writer/session owner and fail-closed tunnel. No shared tenant state, client service secrets, blind resend or bot/business substitution.

| Provider artifact | Python requirement | Source locked file | SHA-256 matched in PyPI | Decision |
| --- | --- | --- | --- | --- |
| telethon==1.45.0 | >=3.5 | telethon-1.45.0-py3-none-any.whl | 339e24c83aedc9f12cbe389264627edc49779e4289c535aa90aafc4ce62f7972 | retain; ABI gate102 |
| aiohttp==3.13.2 | >=3.9 | aiohttp-3.13.2-cp312-cp312-manylinux2014_x86_64.manylinux_2_17_x86_64.manylinux_2_28_x86_64.whl | 4356474ad6333e41ccefd39eae869ba15a6c5299c9c01dfdcfdd5c107be4363e | reject TG; replace3.14.5 |
| qrcode==8.2 | <4.0,>=3.9 | qrcode-8.2-py3-none-any.whl | 16e64e0716c14960108e85d853062c9e8bba5ca8252c0b4d0231b9df4060ff4f | retain; ABI gate102 |
| py-tgcalls==3.0.0 | >=3.10 | py_tgcalls-3.0.0-py3-none-any.whl | c736066f3f79804f6f128231f4adad228e6aefb3418a473e0a52175c0a8baf49 | retain; ABI gate102 |
| ntgcalls==3.0.5 | >=3.10 | ntgcalls-3.0.5-cp312-cp312-manylinux_2_28_x86_64.whl | 587b1a518f4da2294e418b4e3a2357f203fd33f79e567cc332e8c544b78ea2f9 | retain; ABI gate102 |
| maxapi-python==2.4.1 | >=3.10 | maxapi_python-2.4.1-py3-none-any.whl | 49c996cebebdcd490b8fc1424c84faad3c33d0b75eff4bb86cf1de9d968d76ea | retain; ABI gate102 |
| maxion==0.2.1 | >=3.10 | maxion-0.2.1-py3-none-any.whl | 3439b370d5fb3b5121cb141960b110fd1027dd8808710cb580a31bf6529199de | retain; ABI gate102 |
| aiortc==1.15.0 | >=3.10 | aiortc-1.15.0-py3-none-any.whl | 4e1e54bff31a9c2cb654c7b7edc068085a7df53365e5df24a5cb24168e3f95f7 | retain; ABI gate102 |
| av==17.1.0 | >=3.10 | av-17.1.0-cp311-abi3-manylinux_2_28_x86_64.whl | f9a65d1f48b818323fb411e80358f89d77dec340b01d27c6b2dfbb9cbf4b779f | retain; ABI gate102 |

TG aiohttp3.14.5 candidate: cp312-manylinux2014/manylinux_2_17/manylinux_2_28-x86_64 wheel, sha25620f085697d7e911f1f73c43ed03fafbed1e7121797e2eb5428efa80398060584; published2026-10-11, Python>=3.9, matches MAX lock. PyTgCalls3.0 requires aiohttp>=3.9.3, NTgCalls>=3,<4 and optional Telethon>=1.24. These declarations fit; source auth/events/calls regression is102.

- Python CPython3.12.12/glibc bookworm. NTgCalls cp312/manylinux_2_28/x86_64, PyAV17.1 cp311-abi3/manylinux_2_28/x86_64 statically fit. ELF deps/CPU/native import/codec/audio behavior unverified; no musl/Alpine/ARM portability claim.
- MAX maxapi-python2.4.1, maxion0.2.1 upstream36bbcc4469eeb8e0472bc0861fabbd091325bab8; incoming integration and source-derived outgoing SDK2.8.13-beta.10 remain distinct. aiortc1.15 av>=14,<18 admits17.1. Preserve private _app.invoke/opcodes/upload, device UUID, uncertainty ledger and pre-exec isolation. No optional reverse-engineering/dev extras.
- WA Go1.26.5, source go1.25 floor, CGO_ENABLED=0 declared. HyperMeow v0.0.0-20260906031440-90f9e4ec2c88, full hash90f9e4ec2c88ddc8dda3de40bf1344cf027cbf9a; meowcaller upstreamc48c3e2a243c672c942cbf0c941d14161720d540 with local replace. Official Go proxy confirms identities. Preserve fork PROVENANCE/upstream-manifest and81 runtime files, private nodeHandlers/rawCallHookErr/reflection and MLOW embeds. Complete go mod verify/sumdb/build/race/native interoperability pending102; no vanilla/npm substitution.
- Licenses: Telethon/maxapi/maxion MIT; aiohttp Apache-2.0 AND MIT; qrcode BSD; aiortc/PyAV BSD-3-Clause. Source PyTgCalls and NTgCalls include LGPLv3 LICENSE, identical hash below; redistribution/relinking/source/notices obligations need102 review. HyperMeow MPL-2.0; adapted meowcaller MIT. Embedded MLOW/FFmpeg/WebRTC and OS aggregate obligations are not established by wrapper license. No legal/ToS approval claimed.
- Security scope: nine key PyPI packages examined, not complete provider/transitive/system graph. aiohttp3.13.2 returns72 advisory records including aliases, fixes through3.14.4;3.14.5 returns zero. Zero is not safety proof; no blanket not-applicable exemption. Old3.13.2 is source provenance, not V4 admission.

### Source file hashes

Relative to readonly /home/vladimir/Documents/MessageBox/worktrees/v3; source HEAD above. Documents/locks pinned here do not establish deployed/live identity.

| Source file | SHA-256 |
| --- | --- |
| solutions/telegram/requirements.lock | f937d7a9b6e3e869379debdb38bdbd65b542f459a91afe0900409be09ddd1ee9 |
| solutions/telegram/build-requirements.lock | 83f111e093bad00e18d8ee645a55359e4a3b9ea26a1b2d8b91776712a0db30fb |
| solutions/telegram/Dockerfile | f7115a72edcb567ad1b7b30c910e23b3ac476572f2f50faf2aba8cd948e4e462 |
| solutions/whatsapp/go.mod | e27a863521e93145eb6e14efae859aca33c862ed82396fda789d1ebf07f5d2f3 |
| solutions/whatsapp/go.sum | 00f88be964017cd57cf92de61f9eaa51a342342a36cc70de9521a47c2a8e4f5f |
| solutions/whatsapp/THIRD_PARTY_NOTICES.md | 236210db072cbea0ea2e46ea0b44243def62809049f764b7f16af65e8068982c |
| solutions/whatsapp/third_party/meowcaller/PROVENANCE.md | 0f44d5e0f9e2f69ae177994efe505bda11ce60a51b8b75a9dc90c9bffdfddc91 |
| solutions/whatsapp/third_party/meowcaller/upstream-manifest.json | 2b7dc04c0b54e7abe06a9e3f9c3787b8194a2440e72c33ca31bf11dd06cc89b8 |
| solutions/whatsapp/Dockerfile | 79e5ea54eb789bc15565e2183c6c43e9654d6ced6bb202c45264aac9402bab8f |
| solutions/max/requirements.in | f1d5ed4a3017335f37fbaafbe6953aa2046ae51a2fb588f4c1ecce1a6a52d2b3 |
| solutions/max/requirements.lock | 3ee8f6fc94cd6e3bf6b7452d7adcbdf3c6cd9e8eba2aba3b18366a86688e8f89 |
| solutions/max/Dockerfile | a943b88051fb33531fc0081a142dbe008a361d029d44feb47eb58e4b955ab700 |
| solutions/max/THIRD_PARTY_NOTICES.txt | 96e5512368003bf559489b4718589fa48a76e694838e9a01cc3cb8f856c58e1e |
| package.json | 0160b78c245633745138a3612868548c13d8a941096b0fe9ee0ce3ada8cfd88b |
| compose.yaml | 897e92a2fe3259ed7c4e9af5857efc496a35f251a634deb0639e1f7cbefc7edf |
| packages/telegram/py-tgcalls-3.0.0/py_tgcalls-3.0.0.dist-info/licenses/LICENSE | e3a994d82e644b03a792a930f574002658412f62407f5fee083f2555c5f23118 |
| packages/telegram/ntgcalls-3.0.5/ntgcalls-3.0.5.dist-info/licenses/LICENSE | e3a994d82e644b03a792a930f574002658412f62407f5fee083f2555c5f23118 |

## 5. Security, lifecycle scripts, release age

Official npm bulk endpoint queried final exact candidates including kit0.31.10/ws8.21, native pnpm, Nest Express/Multer and three replacement override versions. Final response empty object; timestamp/hash/input in JSON. **Not a complete resolved-lock audit.** Transitives, optional/native/images/provider closure remain gates016/102.

| Identity | Fresh evidence | Disposition |
| --- | --- | --- |
| ws8.18.3 | GHSA-58qx-3vcg-4xpx moderate<8.20.1; GHSA-96hv-2xvq-fx4p high DoS<8.21 | rejected; select8.21 only at named call-media consumer |
| kit0.31.11 | metadata exists; first SRI fail; second bounded read limit | excluded, no third retry; authorized verified raw0.31.10 |
| kit0.31.12 | exact endpoint404 | not selected, no latest fallback |
| core-utils→esbuild0.18.20 | GHSA-67mh-4wv8-2f99<=0.24.2 | actual affected edge→0.25.0; wrapper transform/transformSync checks016; not global Vite override |
| inherited glob<=14.0.1 | GHSA-3g3m-2fjr-6pw4 | actual exact edge→14.0.2 if necessary after caller checks |
| inherited minimatch>=7,<11.0.1 | GHSA-g3hv-75wg-m249 | actual exact edge→11.0.1; dev-only crossing recorded; no blanket override |
| TG aiohttp3.13.2 | PyPI advisories and undiscarded HTTP exposure | patch3.14.5 plus102 regression before runtime |
| vendor/Storybook/sharp/maps/calendar | no approved current consumer; vendor absent | no restore/install merely because lock mentions it |

Official pnpm settings docs contain allowBuilds/strictDepBuilds/minimumReleaseAge/catalogMode, install docs frozen-lockfile; exact URLs/hash in JSON. Full packument collection was aborted; exact-version endpoint lacks publication timestamps. Thus **release-age validation not_run**, not inferred from today's date or Last-Modified.016 enforces1440 across resolved graph, no exclusions/bypass.

Root allowBuilds remains empty. pnpm12.16.1 package/install.js sha256f176986d8aad7d17c3328178928b9ba72d30b1a1c9edc94d2a279a51d8d6da6e was read from matched archive: Linux links/copies installed platform binary; Windows relink out of platform. Permit only exact bootstrap in tools image015 with pinned version/binary/registry verification. No get-pnpm setup/user profile/host install. Transitive esbuild/native script allowlist requires exact version/hash/purpose review; denied scripts do not prove usable tools.

## 6. Importer/override reconciliation for016

| Item | Provenance | Future action |
| --- | --- | --- |
| lock first document | pnpm12 manager/native packages | let real pnpm parser/generator retain required format; two docs not automatically invalid; never hand-select/delete a YAML document |
| root importer |10 declared dev deps; old lock also maplibre/playwright/zod | keep declared exact tooling; omit extra root entries without manifest consumer; package manager resolves reachability |
| apps/api absent/tracked-deleted | old TakeRoom Nest/pg/Drizzle/sharp/contracts | only new MessageBox manifest after014 collision decision; no restore. Nest/DB/contracts/Zod for017/020, no sharp without actual media consumer |
| apps/web absent/tracked-deleted | React stack plus kit/luxon/maps/calendar/DayPilot/Storybook/types | new018 foundation; omit unsupported TakeRoom extras/vendor |
| contracts | existing schemas/dist/package-local artifacts | preserve owner delta/exports; selected Zod/TS, new MessageBox namespace019; old artifacts neither proof nor cleanup targets |
| SDK | future D04 package | final006 + named087/coordinator creation; no empty placeholder or d.ts dependency; existing packages/* glob sufficient |
| realtime client | D05/V3 centrifuge5.7.4 | consumer079 needs assigned shared adapter scope before install; no foundation unused dependency |
| call media | future064 call-media-adapter.ts | ws8.21/types8.18.1 only on actual consumer implementation; no Socket.IO/Nest WS plugin |
| three historical override families | old lock, current workspace no overrides | recompute affected graph; exact used edge only, chosen fixed versions and caller tests; drop absent edges; no global esbuild downgrade |
| native locks/fork | V3 pip/go/runtime provenance | separate102 hash-locked patch/build/ABI/notices; no npm importer for provider Python/Go |

Future016 package-manager generation/frozen install only through Docker/approved Make. Preserve dirty files; no hand-edited lock, restore/clean/reset. Existing Bash recipe, missing app or unsafe secret-dependent/shared-resource config stops runner until015 fixes its named scope.017/018 apps must be genuinely newly implemented, not old Git blobs.

## 7. Evidence stages and acceptance

| Gate | Evidence here | Remaining owner/proof |
| --- | --- | --- |
| exact inputs | accepted001/006/007/008 exact hashes | exact D09-r2 review; dependency preparation gate closed |
| artifact/API metadata | selected SRI/peers/static APIs, OCI9, advisory response | any drift invalidates relevant selection; publisher signatures/SBOM not claimed |
| limited foundation admission | supervisor accepted artifactReadyForDownstream sequencing | coordinator014 prerequisite and explicit stage edges; bounded015/016 only, no full-stack PASS or full-stack PASS |
| safe tools/images | not_run |015 POSIX Make/Compose, Node/pnpm native entry and isolated image execution |
| dependency closure | not_run |016 generated lock/frozen reinstall/release age/scripts/full audit/license/strict check/build with actual commands |
| DB generation | not_run |020 kit0.31.10 + ORM0.45.4/PG18 fixture generation/migration/rollback |
| transport/UI/SDK | not_run |053/058/064/079/084 real WSS/multipart/Range/PCM/revoke;087 clean extracted consumers;021 concrete harness |
| native | not_run |102 wheel/Go/ELF/private-hook/codec/notices/security gates |
| live/publication/cutover | not_authorized by D09 | separate authorized safe account/provider and operational acceptance |

No Make targets executed. D09 has no verified install/frozen/ABI target;015/016/021/102 define exact commands/fixtures in their scope. Existing check/build/test names do not establish runner readiness. No empty-suite PASS.

## 8. Decision/attempt record

- Selector: delegated executor MB4-009; final task runtime acceptance pending016; r2 exact bytes submitted for review, no invented direct owner signature.
- Reviewable revision: D09-r3, ADR hash above; changed versions require new revision/review.
- Requested model/effort gpt-6-astra/ultra; actual attestation unavailable.
- Original3 unsuccessful operations retained: full-packument abort; kit0.31.11 SRI fail; kit0.31.11 bounded timeout.
- Supervisor explicitly authorized one new candidate0.31.10 check, not retry/reset. HTTP200, Accept-Encoding identity, no Content-Encoding, raw gzip1f8b,1,638,315B, exact SRI/SHA1 match; SHA256dbfcac9baf43a591b2652b43f46b12d8fb21b80ba4c8103b919dd29d15d0270d.
- 0.31.12 lookup404 is negative availability evidence. Two JS command-string construction errors happened before execution; no project change/runtime test.
- Current task status review; artifactReadyForDownstream=true; actual lock/tooling pending016; no next task/subagent. Documentation checks and preservation evidence are separate.

## 9. TARGET-008 coverage

Catalog/runtime declarations → exact candidates/publication/peer/API/SRI; mutable tags → immutable image/platform identities; mixed lock/importers/overrides → explicit future reconciliation. This is decision preparation, not completed frozen install/lock generation or full verified stack.

Positive: sources and exact identities reviewable. Negative: vulnerable ws/aiohttp, unverified kit artifact, missing patch/vendor/stale imports gated/rejected. Regression: no strictness/scripts/policy relaxation, owner-dirty or historical rules overwrite. Content/hashes of untracked outputs checked; empty Git diff alone never proves acceptance.

## 10. D09-r2 dependency and stage reconciliation

- Final D04-r2-accepted read, supplied ADR/record SHA-256 matched; D11/D05/D06 hashes unchanged. New HTTPS renewal semantics do not require a server SDK, browser secret helper or new package.
- Supervisor accepted limited artifact stage and safe0.31.10 alternative on2026-11-09. artifactReadyForDownstream=true is scoped to015/016 after coordinator014 foundation milestone. Coordinator records stage edges, not this task.
- D09 remains review/testing until016 proves the actual resolved lock, executable tools, script/age policy, audit and relevant strict checks. Registry metadata/static types never count as that runtime evidence.
- Actual runtime/native/provider/schema/SDK/operational gates in section7 remain unchanged. Final artifact bytes/hashes are sent to supervisor; reading them before creation is not claimed.
- Prior r1 bytes/checks/input hashes retained in JSON revisionHistory. No new package/script/image version in this revision.

## 11. Explicit supervisor selection acceptance — D09-r3

Supervisor /root reviewed D09-r1 ADR and concrete pin/metadata evidence and accepted A/B exactly as documented. Review baseline ADR SHA2563e0d86086924688e2a014ffe9e59b5fa9bab656d6a63647d362a7664a37fdb57; matrix SHAb02b9934e7fc4fb65ba9d37eb1bee1d8a8709178b7d09861d98eb287cb7c66c5. The continuation explicitly requires artifactReadyForDownstream for015/016, no full009 acceptance until actual016 lock/tooling, no more rejected-candidate downloads. No transport message ID was supplied and none is invented.

All three final D04 hashes are independently matched: ADR413a0167ca67add7b860366eb16532ab11a41a07bf36ab9b014c3dc4489125ce, record397692fc9ea15148174ad73a10e17016ce5bbab3bc5b6984512ffd397cee9ad7, report7f6ef535277d1aaa5245762729939205f476feddf633682158202ec0d85508e5. Report status accepted_delegated_technical/completed_with_limitations, runtime unverified. Vite8.3.5 LibraryOptions/formats and TS6.0.3 declaration/emitDeclarationOnly support the selected build approach;087 still must prove portable root-only ESM/types archive with no workspace imports. HTTPS two-proof renewal requires no new package or credential helper.

r3 changes acceptance bookkeeping and final-input evidence only. Exact pins/images/scripts policy and all runtime/security/native limits are unchanged. Prior r1/r2 full documents/checks remain in revisionHistory. Current artifact stage accepted; current task review/testing, taskComplete=false, runtimeAccepted=false. Same009 will return after016 evidence for final verification handoff.

## 12. D09-r4 — additive test-tool proposal, supervisor review pending

This section is the current additive proposal; sections1–11 remain the accepted historical r3 core record. The r3 ADR hash in the header belongs to the [immutable core ADR](../execution-run/admissions/MB4-009-r3/adr.md), not the subsequently appended current document. Core snapshot admission SHA256 394f6f2c37aeb3cbc53dfacb9f2ceb6f3aee868a33916a8a870eefa54edf0d09 was rechecked; all four snapshot files and selected core candidates are unchanged.

### 12.1 Exact direct/transitive artifacts

Official npm exact-version endpoints and their raw public tarballs were checked on2026-11-09 from taskstree-local. HTTP200, Accept-Encoding identity, absent Content-Encoding, gzip magic1f8b, bounded bytes and SHA512 SRI plus SHA1 equality were required before tar members were read. No package code executed. Metadata signatures/provenance fields were collected, not cryptographically attested.

| Package | Exact version | Node engine | Package license | Raw bytes | Raw artifact SHA256 |
| --- | --- | --- | --- | --- | --- |
| jsdom | 27.0.1 | >=20 | MIT | 364784 | 8552cc0fad25e4f7d51182b6ae208d68d00d2a380c322324efafa3d4d09f1c67 |
| @playwright/test | 1.64.1 | >=20 | Apache-2.0 | 8748 | 9bc8fb4bf5c8f395c1c6b6999e5480607a5aaaead17e9fe6e58181002b4086e3 |
| playwright | 1.64.1 | >=20 | Apache-2.0 | 905535 | 36ba838d2d55c44fafcff89f919b5d7bc829209318076578ee2bc7cb5687fd57 |
| playwright-core | 1.64.1 | >=20 | Apache-2.0 | 3172161 | 3af03703c967c95037454f2283f709d53ce804a4776d4219d319f5bbcc2a0185 |

| Package | Matched official SRI |
| --- | --- |
| jsdom | sha512-SNSQteBL1IlV2zqhwwolaG9CwhIhTvVHWg3kTss/cLE7H/X4644mtPQqYvCfsSrGQWt9hSZcgOXX8bOZaMN+kA== |
| @playwright/test | sha512-IaYGml/nSOiZWROfPtuIL7neuu9qDOZ3TNvNljUIrhDMxiGTgPjzj/g9p9RxpS2tSepPDRY+UwAaEeiKtUvIAg== |
| playwright | sha512-HCrVhHr5QQuwYoswEUGTb7gGp522yflbv/ST8nF4sFWGuLjQCt17Q/EubpGGSNKYn1tsTCPZxqHhHCfVURu7UA== |
| playwright-core | sha512-BC4s8y6SEVA6Q1rSxZTto8hI1KUI3xXlHGZgvGqP4IqPdI/a6FX9H29IDNz7vKo9l21b6LfYosScPL6M3xxyDQ== |

Primary sources: [jsdom27.0.1](https://registry.npmjs.org/jsdom/27.0.1), [@playwright/test1.64.1](https://registry.npmjs.org/@playwright%2ftest/1.64.1), [playwright1.64.1](https://registry.npmjs.org/playwright/1.64.1), [playwright-core1.64.1](https://registry.npmjs.org/playwright-core/1.64.1). Exact timestamps, metadata SHA256, SHA1, license/NOTICE member hashes, exports, optional peers, dependency ranges and static member hashes are retained under test_tools_admission in the [result](../execution-run/results/MB4-009.json).

Direct web devDependencies: jsdom27.0.1 and @playwright/test1.64.1 via exact catalog entries. playwright/core1.64.1 are exact transitive dependencies. jsdom optional canvas^3 is omitted; no direct JSDOM typed imports require @types/jsdom. Vitest5.0.5 optional jsdom* peer and Node^22.12 || ^24 || >=26, existing React19.3.1 act/createRoot and DOM TS libs are the selected integration. Full resolved engine/type/build compatibility remains runtime pending.

**Required scoped override:** jsdom@27.0.1>ws →8.21.0. The parent edge ^8.18.3 was observed in matched npm metadata/package; it includes versions rejected for GHSA-58qx-3vcg-4xpx/GHSA-96hv-2xvq-fx4p. Version8.21.0 satisfies the edge and already has core static artifact/advisory evidence. This is not a global ws override or a production call-media install.021/serialized manifest owner must prove the actual resolved edge and generated-lock frozen install; no lock hand editing.

Official npm bulk response for these four candidates returned {}. It excludes their unenumerated transitive graph, image OS/browser dependencies and supply-chain signature attestation. minimumReleaseAge1440, catalogMode=strict, no blanket lifecycle scripts, full graph audit and license review remain effective; no release-age exclusion is authorized.

### 12.2 Exact image and browser revisions

| Identity | Value |
| --- | --- |
| Image reference | mcr.microsoft.com/playwright:v1.64.1-noble@sha256:2f05f8a734509a7b3f26a912639488ee08f58a7b292d14d62271bcff9038768f |
| Platform | linux/amd64 |
| Platform manifest | sha256:ee15712262f017b8157421b212b12099146645f44b1bc5c0514cbbe6a229b1d0 |
| Config | sha256:a0d7b2b49ffa0e99787a00b7ec2af46eca58020082713f002ca9f0f1cfd1a017 |
| Created |2026-11-01T17:56:25.121997414Z |
| Browser path | PLAYWRIGHT_BROWSERS_PATH=/ms-playwright |
| Default command | /bin/bash — must explicitly override, never execute default |
| Node evidence | versioned source Dockerfile ARG NODE_VERSION=24; actual binary NOT RUN |
| Browser manifest SHA256 | 2cfd419f71ac6475d81e1301fa86c34cf2a2a6bae2a0da4b5a2b18310216b6bf |

| browsers.json entry | Revision for Linux | Declared browser version |
| --- | --- | --- |
| chromium | 1248 | 156.0.8078.4 |
| chromium-headless-shell | 1248 | 156.0.8078.4 |
| firefox | 1555 | 157.0 |
| webkit | 2370 | 27.2 |
| ffmpeg | 1013 | not declared |

Source: [MCR manifest](https://mcr.microsoft.com/v2/playwright/manifests/v1.64.1-noble), matched playwright-core archive package/browsers.json, [versioned Dockerfile](https://raw.githubusercontent.com/microsoft/playwright/v1.64.1/utils/docker/Dockerfile.noble) SHA2563eddc644bd1e8fccf0b6ac00829dac333540e20e454e41cf30e06f7247e99419. Only manifest/config identities were fetched; zero layers. Browser table describes the npm artifact's expected binaries. Physical image correspondence, executable startup and browser.version() remain021 evidence, not already verified facts.

The image's Ubuntu24.04 label is not its Node version. Source Node24 conflicts with assuming a ready Node26 harness, despite package engine>=20 accepting either. Keep accepted core Node26.13.0.021 must propose an explicitly scoped execution arrangement and verify actual Node/ABI/browser tooling; no unreviewed copied binary, silent runtime downgrade or default Bash. Image includes browser/system dependencies and requires separate matching npm dependencies per [official docs](https://playwright.dev/docs/docker). Use local generated-lock packages; no dynamic npx/install/download fallback. Browser/system licenses/SBOM are broader than Apache-2.0 npm wrapper licensing.

### 12.3 Named handoff, attempts and runtime gates

| Consumer | Named path relative prog | Required behavior |
| --- | --- | --- |
|021 DOM environment | apps/web/vitest.config.ts; apps/web/test/fixtures/session.ts | jsdom environment, existing React act/createRoot; actual providers/router fixture assertions for018/067 |
|021 browser config/fixtures | apps/web/playwright.config.ts; apps/web/test/browser/messagebox-fixtures.ts | @playwright/test imports, nonempty synthetic Chromium smoke; no production/LAN default |
|021 execution dispatcher | docker/verification/messagebox-runners.sh; serialized Makefile | explicit POSIX command, approved container Node/browser versions, project-local reports/temp/mounts, preserve exit/signal/timeout |
| Coordinator manifest lease | apps/web/package.json; pnpm-workspace.yaml; pnpm-lock.yaml | two exact devDependencies, scoped jsdom ws override, package-manager-generated lock/frozen proof;021 currently has no write lease here |
| Coordinator image/topology lease | exact path to be assigned if needed | Node26 execution arrangement and fixed image admission; no invented new Dockerfile/Compose scope |
| Downstream018/067/D04 | their approved behavior/browser scope | bundled Chromium smoke does not prove Firefox/WebKit/stable Safari, third-party-cookie behavior or UI acceptance |

Existing Vitest5.0.5 direct metadata peer is jsdom*. [Official CLI](https://vitest.dev/guide/cli.html) supports list --json[=file] and run --reporter=json --outputFile=path. list ignores reporters and is static by default since5; --no-static-parse opts into runtime collection. Thus static discovery, runtime collection and executed assertions are three different results.021 verifies actual pinned CLI behavior and reports; it must not infer execution from JSON inventory. Playwright package/lib/program.js exposes --list/--reporter/--project; @playwright/test index.d.ts/index.mjs forwards playwright/test, cli.js forwards playwright/lib/program and reporter.d.ts forwards playwright/types/testReporter. --list --reporter=json remains an unexecuted harness choice requiring021 verification.

Attempt1 @playwright/test1.64.1 tarball failed SSL handshake timeout. Supervisor /root explicitly allowed one repeat only. Attempt2 bounded45s/8MiB/socket15s succeeded: HTTP200, rawgzip8,748B, no Content-Encoding, matchingSRI/SHA1; SHA2569bc8fb4bf5c8f395c1c6b6999e5480607a5aaaead17e9fe6e58181002b4086e3. All other new candidates used one admission each. Original3 core unsuccessful operations and2 pre-execution command-construction errors remain unchanged. Rejected0.31.11 was not accessed.

Current additive status: proposed_static_admission_pending_supervisor; test-tool artifactReadyForDownstream=false until exact review. Core snapshot stays admitted to015/016; full009 taskComplete=false/runtimeAccepted=false. No installation, dependency manifests, generated lock, Make/Docker configuration, tests or services were changed by009. All checks here are document/static-artifact checks; resolved-lock/tooling016, browser021 and component gates remain pending.

## 13. D09-r5 — identity legacy-password dependency proposal

State: proposed_static_admission_pending_supervisor; additive artifactReadyForDownstream=false. r3 foundation and r4 test-tool admissions remain accepted through their unchanged immutable records. r4 admission SHA256 a4b70dcc0dd27337b44572335a1518f99c6271f8d3e59fbbbc380f061b10674c; existing13 r4 checks and all prior unsuccessful operations are retained in history.

| Item | Exact evidence / disposition |
| --- | --- |
| Package | bcryptjs3.0.3, API production dependency only |
| Exact registry | https://registry.npmjs.org/bcryptjs/3.0.3 |
| Tarball | https://registry.npmjs.org/bcryptjs/-/bcryptjs-3.0.3.tgz |
| Raw representation | HTTP200, Accept-Encoding identity, no Content-Encoding, gzip1f8b,32,384bytes |
| SHA512 SRI | sha512-GlF5wPWnSa/X5LKM1o0wz0suXIINz1iHRLvTS+sLyi7XPbe5ycmYI3DlZqVGZZtDgl4DmasFg7gOB3JYbphV5g== |
| SHA1 | 4b93d6a398c48bfc9f32ee65d301174a8a8ea56f |
| Raw SHA256 | 419a1c3122155f61c46eda54e851ba238272f8bd3859005a91b891020b0efc2c |
| Dependencies / peers / optional deps | none declared |
| Engines | undeclared; runtime Node26 import/TS6 compile pending |
| Lifecycle | no preinstall/install/postinstall/prepare; publisher build/test scripts are not executed |
| License | BSD-3-Clause; LICENSE SHA256095017ef78d2c818465eea7d71ebed918eb415aee9d38d36ce0b1240ae5781ee; declaration MIT origin attribution retained |
| index.js SHA256 | e2f9a84ca97cf0330da7af00f4b93dd4672f391c912306f7047d244cc19e0a5b |
| index.d.ts SHA256 | b887a4575db46263f82d7bde681bdc14526e4a2618a1172fef4206c467752d8f |
| types.d.ts SHA256 | 07fcc9be98e12bd2f0f71a501a9bfbe2e53d38c50e8a5e84223fdd05bd8749c5 |
| Actual API | named root ESM compare(password:string,hash:string):Promise<boolean>; no callback needed |
| Legacy prefixes | source line1058 accepts a/b/y; consumer admits only full valid $2a$/$2b$/$2y$ hashes |
| Cost semantics | library4..31; PHP8.5 default12; application cap/concurrency/latency still require explicit025/026 gate |
| Advisory | exact bcryptjs3.0.3 npm bulk response {},2026-11-09; not full auth security audit |
| Installation | only future025 named serialized catalog/apps-api manifest/generated lock lease; not016 foundation or009 |
| Runtime | no package execution, PHP/Node command, install, benchmark, DB/live auth or migration |

The [versioned upstream source](https://raw.githubusercontent.com/dcodeIO/bcrypt.js/v3.0.3/index.js) SHA256 matches the tar member. compare lines246–290 exposes Promise success/rejection and uses stored salt; async scheduling lines985–1024 chunks work on the JS event loop. getRounds merely parses a field; it is not full syntax/cost validation. No native binding, worker-thread or AbortSignal guarantee is provided by the selected API. No compareSync/hashing/random-fallback API is selected for request handling.

The025 report passwordReferencePreparation was read and its SHA256/evidence captured under identity_password_admission.upstream025 in the result. It supplied candidate integrity/member hashes but not retained exact-version declarations/raw HTTP representation/advisory evidence;009 therefore used its single authorized bounded tar retrieval:45s overall,4MiB raw maximum,15s socket timeout. It succeeded once. The exact-version registry metadata SHA256 matches025's candidate metadata; no latest lookup or version fallback was used by009. No failed core candidate was retried.

### 13.1 Consumer and review boundaries

| Named consumer / owner | Scope |
| --- | --- |
|025 password-codec.adapter.ts | apps/api/src/modules/identity/infrastructure/password-codec.adapter.ts imports compare; one legacy-verification branch, no automatic login rehash |
|025 application port | apps/api/src/modules/identity/application/password-codec.ts owns separately reviewed shared create/verify/change contract |
|026 | consumes public identity API/codec contract; no duplicate verifier or infrastructure deep import |
| Future025 serialized install | apps/api/package.json runtime dependency, pnpm-workspace.yaml exact catalog bcryptjs3.0.3, package-manager-generated pnpm-lock.yaml |
|009 current writes | two decision documents and result only; no scope amendment or manifest edits |

Node builtin crypto remains the selected basis for new versioned scrypt hashes under025's separately reviewed format/parameter policy. This dependency adds only legacy bcrypt verification. No nativebcrypt/Argon/@types/random fallback/download fallback/browser SDK package is admitted. Raw package scripts are recorded so omission of install lifecycle scripts cannot be misread as an empty scripts object.

### 13.2 Explicit unverified gates

- Actual Node26.13.0 ESM import, TS6.0.3 strict compile and generated-lock frozen install with release-age1440, exact metadata/integrity, notices and current advisory checks.
- Full60-character bcrypt format, correct alphabet and supported prefix plus bounded cost validation before expensive compare.025 withdrew4..16 after review and now proposes4..12 initially; this still needs runtime acceptance. Greater costs need explicit approved inventory/benchmark/migration handling, without silently relabeling an unsupported credential as a validated wrong password.
- Bounded KDF work/concurrency and measured event-loop behavior. Await/Promise timeout alone cannot cancel the library's ongoing CPU computation. Exact code and tests belong025/026; no new worker package selected.
- Synthetic PHP8.5-generated reference hashes for correct/incorrect passwords, costs10/12 and supported prefixes; Unicode/UTF8 and71/72/73byte boundaries, split multibyte, long passwords, NUL/surrogate and invalid-prefix/alphabet/cost cases. No live credentials are required or read.
- Original password input goes unchanged to legacy compare; do not prehash, trim, normalize or substring by UTF16 characters. Creation min12UTF8bytes and legacy-login compatibility are distinct.
- Long legacy input verifies only first72UTF8bytes.025 selected no automatic rehash on login, so a supplied suffix is never silently converted into a newly authenticated full password. Only an explicitly authorized password change sets a full new versioned scrypt credential, with credential/auth revision invalidation.025/026 must test this and concurrent reset/revoke fences.
- Generic external auth errors remain consistent; safe internal unsupported-format/cost reason without secret/hash logging. Full historical DB algorithm/cost inventory has not occurred; absence of explicit Argon calls in bounded V3 source is not proof no such imported credential exists.

Primary PHP references were fetched independently: [password_hash](https://www.php.net/manual/en/function.password-hash.php) SHA256de7189399f6973d396a18e5caba282c2e8c766b48262b0c24405794b36a5e589 and [password_verify](https://www.php.net/manual/en/function.password-verify.php) SHA2563892d7602b833a52d452b1ad9d5a1eab79976f7f575d37aa4b77f8170cab482e. They support present bcrypt default/cost12/72byte semantics, not an assertion that every legacy row is bcrypt or that JavaScript comparison is runtime-equivalent. Full excerpts/hashes and timestamps are in identity_password_admission. Signature authenticity, constant-time behavior and all runtime gates remain unverified.


## 14. Native voice candidate review — D09-native-voice-20261116

**Exact metadata reviewed; runtime admission REJECTED for user media.** Additive2026-11-16 scoped review for060; r3/r4/r5/WA admissions and holds preserved. Full009 NOT_DONE. No installation/native execution or product/Make/Docker/manifests/lock/shared-status edits.

Candidate: Debian trixie linux/amd64 standard ffmpeg/ffprobe **7:7.1.5-0+deb13u1**, libopus0 **1.5.2-2**. Same-version main/security FFmpeg package hashes match.

| Package | Debian version | .deb SHA256 |
| --- | --- | --- |
| ffmpeg | 7:7.1.5-0+deb13u1 | 8669bc77e55393c14e0dd257ba9a916007cb6da0e1074c9b5e1d53812024f2af |
| libavcodec61 | 7:7.1.5-0+deb13u1 | 6c07da16b276827973463bdd22607721df1c2877641c753d2418cf6bf49a0f2e |
| libavdevice61 | 7:7.1.5-0+deb13u1 | 90a1b5e3256960a9297b9767b230da0ea29281acf9532cc08b0de785c3b901fe |
| libavfilter10 | 7:7.1.5-0+deb13u1 | 55015c70802ac95c8e14d7cba5f6051c649bd8d2dd4971312b754378edff5867 |
| libavformat61 | 7:7.1.5-0+deb13u1 | 4b580060cebbd33a25589ba71074e3106caf2826bcdb82cf8936b52960f34fb2 |
| libavutil59 | 7:7.1.5-0+deb13u1 | bb5fe4ea1eef338c8346bf67cc728dac20b94451ad31db391d03d1f2b3fa37c1 |
| libpostproc58 | 7:7.1.5-0+deb13u1 | 4a19b79dac4353419018509568f554df3ce937d2283c859f6454c3fe543135b6 |
| libswresample5 | 7:7.1.5-0+deb13u1 | abe0f2f6a27db64a0d2d344e333880be997b2ec5431fc187a100078075680d94 |
| libswscale8 | 7:7.1.5-0+deb13u1 | cf43cf4fe02a02cd36b25a86a2fcdeeaca9cc22bb1c81239302514db701d4e6d |
| libopus0 | 1.5.2-2 | 794056db33d71b2ac4bd8b5a4eb23b627bcb8a49d123c33b6e841a996253a067 |

Extracted ffmpeg SHA256 **e8a8d46f5225f3062cec7c07fb145d58ae73c603cb740dcd5bad34bfb54e455a**; ffprobe **cefc5f81c0b18429cdbf8fa5a89e1e9c759235e10f93f9b329ff1b2fdff26f46**; libopus.so.0.10.1 **621e97f23655dbf2727873b7717e3b65ae8c734f84a0848f88c21edb95202357**. Full member/ELF identities: binary-identities.json. Files retained as inert evidence, not installed runtime paths.

### Provenance and ABI
Acquired2026-11-16UTC via taskstree-local on vladimir-CompName, project root /home/vladimir/Documents/MessageBoxV4+. [Main InRelease](https://deb.debian.org/debian/dists/trixie/InRelease), [security InRelease](https://security.debian.org/debian-security/dists/trixie-security/InRelease) and main amd64 Packages/source Sources indexes retained. gpgv verifies all signatures using official [Debian archive keys](https://ftp-master.debian.org/keys/); compressed-index SHA256/size matches signed fields. Ten binary and seven source descriptor/archive/signature-file hashes match index fields. HTTPS publisher keys bootstrap trust; independent offline key authentication not claimed. Main13.7 dated2026-09-12 has no Valid-Until; security dated2026-11-15 expires2026-11-22. Mutable URLs are not immutable pins.

FFmpeg orig SHA256 de668509caf9e35e3cd162473441fdb29538c6d96ed080292b3cf9e6fc5d558f; Debian delta a1be51d8a10744952fe94fa318bf71bbc8074bed0951382c079ab7ef227f74ef. Opus orig65c1d2f78b9f2fb20082c38cbe47c951ad5839345876e46941612ee87f9a7ce1; delta03408f5bbd128564b513ff884b1ddcb3b3ce6ddf0bb0ebe6c4bf46b522b5e78b. Descriptors, Debian patches, available upstream signature bytes and notices retained. Upstream tar signature verification and reproducible-build comparison NOT_RUN.

ELF64x86-64, loader /lib64/ld-linux-x86-64.so.2. Inspected set references GLIBC symbols through2.38. ffmpeg/ffprobe match libavcodec61/libavformat61/libavutil59 family; libavcodec NEEDED includes libopus.so.0. Binary build configuration and Debian rules contain --enable-libopus, --enable-gpl, --enable-shared. libavformat has Ogg/Matroska-WebM/MOV-MP4 markers; libopus has encoder markers. These establish static configuration, NOT actual encode/probe capability. Remaining OS dependencies unpinned/uninspected;10packages are not a complete rootfs. No OCI image built; no bookworm/musl/ARM/browser-image ABI assumption.

### Licence and security limits
Exact Debian FFmpeg copyright: “the resulting binaries are licensed under GPL v2+.” Standard build is not blanket LGPL. Full available copyright/GPL/LGPL texts retained; opus includes per-file BSD3/BSD2 and bundled patent-licence references. Complete transitive distribution notices/corresponding-source/offer and codec rights remain open. WA GPL3/MPL2/MLOW/seed-origin and provider release/live holds unchanged.

Fresh [FFmpeg tracker](https://security-tracker.debian.org/tracker/source-package/ffmpeg) snapshot: **538resolved/111open/1undetermined** for trixie. [Opus tracker](https://security-tracker.debian.org/tracker/source-package/opus): **2resolved**, no open/undetermined records in that source-package snapshot. This is not a complete OS audit or exploit reproduction. [CVE-2026-125224](https://security-tracker.debian.org/tracker/CVE-2026-125224) concerns crafted Ogg/Matroska Vorbis extradata CPU exhaustion during probing; [CVE-2026-107678](https://security-tracker.debian.org/tracker/CVE-2026-107678) concerns crafted MP4 pssh stack/CPU exhaustion. Both open for candidate and relevant input families; no blanket unreachable waiver. Oversized AAC remux125225also retained for precise byte-limit/reachability analysis.

[Official download page](https://ffmpeg.org/download.html) lists9.0.2 and7.1.5 among current branches; first two tracker entries describe affected versions through9.0.2. A tag bump is not remediation.125224tracker links upstream fix90f5e61a1da2dcc0050169af8ca593530f26071b, but patch/application/build equivalence not verified. Candidate **not admitted for untrusted/user-media execution**; no security exception granted. Network denial/deadline/allow-lists do not prove parser fixes.

### Consumer gates and supersession
[Scoped admission](../../../../.cache/messagebox-v4/MB4-009/orca-continuation/native-voice-20261116/admission.json) and [precise consumer handoff](../../../../.cache/messagebox-v4/MB4-009/orca-continuation/native-voice-20261116/consumer-handoff.md) ready for remediation planning only.009retains exact fixed-source/per-CVE admission;015/102supply native-runtime-build-manifest/runtime-identity with full image/closure/ABI/licence/security evidence;021supplies approved POSIX Make/Docker native voice harness and real codec+encode/probe results;060owns V3 two shared flock slots/common30sdeadline/private-file/recovery and workflow. Requested future artifact names are proposals. No task/DAG changes or downstream dispatch.

Only lack of an identified candidate in060narrative is superseded: exact candidate/ABI/source/licence/security evidence now exists, but native admission remains rejected. Historical D09 bytes and immutable admissions unchanged; old016pending statements are historical and not recertified by this voice-only review. Full009/native/provider completion remains pending real evidence.

Evidence directory: prog/.cache/messagebox-v4/MB4-009/orca-continuation/native-voice-20261116/. acquisition.json records URLs/dates/hashes; security-assessment.json retains all trixie records; binary/source archives, readelf logs and notice members retained. Failures preserved: absent host keyring; incomplete12/13multi-signature keysets;35MB tracker size bound exceeded, followed by successful90,174,260-byte acquisition under120MBbound. Original009failures and all-task extra-attempt authorization retained.


## 15. Native voice remediation review — revision 2, 2026-11-16

State: **source remediation metadata ready for015/102 planning; runtime NOT admitted**. Revision1 Debian rejection/report/admission and all prior stage holds remain immutable. This revision examines alternatives beyond Debian; it does not claim a safe unrestricted runtime or full009 completion. [New source manifest](../../../../.cache/messagebox-v4/MB4-009/orca-continuation/native-voice-remediation-r2-20261116/source-remediation-manifest-r2.json), [admission r2](../../../../.cache/messagebox-v4/MB4-009/orca-continuation/native-voice-remediation-r2-20261116/admission-r2.json), [consumer handoff](../../../../.cache/messagebox-v4/MB4-009/orca-continuation/native-voice-remediation-r2-20261116/consumer-handoff-r2.md).

### Exact alternatives, authenticity and source comparison

| Alternative | Identity and evidence | Disposition |
| --- | --- | --- |
| Debian7.1.5 standard runtime | Revision1 signed package/source identity and rejection unchanged | Not admitted; original evidence preserved |
| Official upstream9.0.2 | ffmpeg-9.0.2.tar.xz SHA2568c3850283eb25fa026482078a04051e0be17347b09ef81a0849bec15a96e002e | Detached signature verified by gpgv, but critical vulnerable source patterns remain |
| Current release/9.0 | Exact commit d838f9f9aeb0e09b4d068e2af20a46a12640696f, archive hash in source-identities-r2.json | Same critical source patterns; moving branch is not a fix |
|9.0.2 plus exact official master fixes | Four commits for Vorbis and MP4 series plus AAC commit named below | Backport route has concrete conflicts; not accepted as an automatic recipe |
| Preferred source investigation candidate | master cc36bf4f5bb67652ce97ed834ae4eeb32a2a0de4; archive SHA256e17ed6449984659af085bc0a06c95532f5fb14dc60003cb8706ad5669e712771 | Examined fixes present in source; proposed minimal CLI profile, complete applicability/build/runtime gates still open |

[Official release directory](https://ffmpeg.org/releases/) and [download page](https://ffmpeg.org/download.html) still list9.0.2 as latest numeric release in the acquired evidence. Both source archives and detached9.0.2 signature were acquired on taskstree-local under this project. gpgv returned GOODSIG+VALIDSIG, fingerprint **FCF986EA15E6E293A5644F10B4322F04D67658D8**, against the [official release key](https://ffmpeg.org/ffmpeg-devel.asc). Key trust bootstraps from publisher HTTPS; no independent offline authentication claimed. Source archive signature proves authenticity of9.0.2 bytes, not security fitness.

Master identity comes from [official smart-HTTP refs](https://git.ffmpeg.org/ffmpeg.git/info/refs?service=git-upload-pack), [canonical commit API](https://code.ffmpeg.org/api/v1/repos/FFmpeg/FFmpeg/git/commits/cc36bf4f5bb67652ce97ed834ae4eeb32a2a0de4) and immutable-identifier archive URL. Commit API explicitly reports unsigned; no signed-master assertion. SHA256 pins acquired archive bytes; independent Git object/ancestry reconstruction was not performed. Archive/member hashes, request dates/headers/URLs and API responses are retained; no build or upstream code execution.

### Specific relevant remediation and backport limits

| CVE | Exact upstream remediation | Static evidence and remaining gate |
| --- | --- | --- |
|2026-125224, Ogg/Matroska Vorbis probing | [90f5e61a1da2dcc0050169af8ca593530f26071b](https://code.ffmpeg.org/FFmpeg/FFmpeg/commit/90f5e61a1da2dcc0050169af8ca593530f26071b); PR25694 merged2026-11-05 | Master uses extradata_parsed and fixes repeated extradata parsing;9.0.2/release9head use valid_extradata. Exact patch applies to9.0.2 evidence copy with fuzz0. No malformed-input regression executed |
|2026-107678, MP4 pssh stack/CPU exhaustion | [PR24593](https://code.ffmpeg.org/FFmpeg/FFmpeg/pulls/24593), merged2026-10-19:969c7eb091989a664cb7bf66a1f02051cc46cb52, d1434518fbd03789e3e5dc0657a7a9f1123ce074,71403a21b02a92b925e26e609e9bd3e48df451cf | Master has iterative free plus append API/linear MOV accumulation. Signed release retains recursive free/reparse. Stack-only first patch is insufficient for quadraticCPU. First patch fuzz0 applies; second fails exactly doc/APIchanges and libavutil/version.h hunks. Core C/header/test hunks check, but whole series not applied/compiled or accepted |
|2026-125225, oversized AAC ADTS filtering | [3b1cbb5e0f66b85d15f1d3527436520b3f4711ec](https://code.ffmpeg.org/FFmpeg/FFmpeg/commit/3b1cbb5e0f66b85d15f1d3527436520b3f4711ec) | Full official patch postimage present in pinned master, absent in9.0.2. Exact input bound/filter/remux reachability and regression still required |

Patch byte hashes and source member hashes are in the source manifest/acquisition and source-identities files. Applying a patch to an inert evidence copy is not compiling/testing product code. No adapted patch was authored; upstream author/provenance retained.

### Complete unresolved-case inventory and precise outstanding issues

[Per-CVE applicability JSON](../../../../.cache/messagebox-v4/MB4-009/orca-continuation/native-voice-remediation-r2-20261116/per-CVE-applicability-r2-final.json) and [full112-row inventory](../../../../.cache/messagebox-v4/MB4-009/orca-continuation/native-voice-remediation-r2-20261116/per-CVE-inventory-r2.md) map all111open+1undetermined revision1 Debian cases to the freshly acquired primary [Debian tracker source](https://salsa.debian.org/security-tracker-team/security-tracker/-/raw/master/data/CVE/list).163distinct commit references examined;161returned matching patch headers. These include introduced references as well as fixes.130master/71release textual postimage matches count references, not fixed CVEs or security PASS.31master nonexact postimages can reflect later edits and need semantic inspection; they are not31proven vulnerabilities.

The inventory records source files, description, primary fix/reference IDs and proposed-profile applicability. OTHER_COMPONENT is a hypothesis for future exclusion proof, never a not-affected verdict. General shared/parser paths need review even when output is Opus; input probes execute before ordinary workflow rejection. No postimage match is an exploit reproduction or permission to execute user media.

Concrete outstanding cases:
- [CVE-2026-120210 / IMF PR25341](https://code.ffmpeg.org/FFmpeg/FFmpeg/pulls/25341) remains **open, unmerged**, proposal head374ffedd7e0912c44e0179c4063141cedd1bafe8. Exact proposal patch acquired; no claim master contains this fix. Prove IMF absent/unreachable in the actual minimal build or separately review fixed source and regression.
- CVE-2025-52290 remains undetermined in primary Debian source with no exact fix mapped. Proposed omission of H264 needs actual build/parser reachability evidence, not a label.
- CVE-2026-125235 primary reference is39hex b99973b2bbecee0b7e1e57035b95498b42f54a6 and returns404. RelatedPR25682lists40hex9b99973b2bbecee0b7e1e57035b95498b42f54a6 also cited by125204/125218; do not silently correct the235mapping. Exact WebP patch semantics or actual exclusion proof required.
- Introduced reference50617fce073ca3e360388b38a83341e37db92b80 in120244returned a different3abde... patch header; rejected as an exact identity match. The separately named fixecd5dfc308a164757e7f25b1afefd8db21b43cf9 is preserved. This introduction-reference defect is not evidence that the fixed issue remains in master.

Thus no unrestricted safe runtime is demonstrated. There is concrete fixed-source metadata for the examined voice-relevant issues plus a complete primary-reference review inventory, rather than another missing-runtime-only statement.

###015/102 build, ABI and licence handoff

Preferred investigation pairs exact pinned master with verified Opus1.5.2 source SHA25665c1d2f78b9f2fb20082c38cbe47c951ad5839345876e46941612ee87f9a7ce1 from revision1. Propose a dedicated minimal CLI normalizer: deny autodetection/network; explicitly enumerate required audio demuxers/decoders/parsers, libopus encoder/Ogg muxer, resampling and file/pipe. Omit unrelated IMF/video/image/hardware/external libraries only after checking exact V3c514894... allowed inputs and060parity. This is a proposed profile, not validated configure flags or permission to narrow requirements. Required paths intersecting unresolved cases need reviewed fixes, not omission.

Master headers declare libavcodec63/libavformat63/libavutil61.21.100; Debian7r1families61/61/59 cannot be mixed into that source build. Actual source-build glibc/CPU/ELF floor is unmeasured; r1GLIBC2.38is not its floor. Separate CLI process does not prove provider-linked PyAV/Go/Python ABI.015/102must pin compiler/binutils/base image/source tree/patches/config, build complete dependency closure, record final image digest and executable hashes/capabilities plus per-CVE semantic/exclusion/regression evidence. Future requested native-runtime-build-manifest-r2/native-runtime-identity artifacts are proposals, not existing outputs or new Make targets.

Exact upstream LICENSE.md/COPYING files retained. Default LGPL2.1+ depends on actual configuration/closure; GPL/version3/nonfree features and external libraries alter obligations. No such features selected by this metadata review; final licence audit still required. Opus per-file BSD notices/IPR references and all previous provider/GPL3/MPL2/MLOW/seed-origin/codec-rights/release/live/cutover holds persist.

021still owns an approved native voice POSIX Make/Docker capability/fixture entrypoint;060owns real adapter/workflow, shared2flock slots/common30sdeadline/private-file/cancellation/recovery and Send-ledger proof. All native build/runtime/codec-regression checks NOT_RUN. Source metadata ready for015/102planning; runtimeAdmission=false, readyFor060Execution=false, full009 NOT_DONE. No downstream launch or task/DAG/shared-status changes.

## D09 native readmission — 2026-11-16

Technical decision by the MB4-009 executor under current scoped dispatch and approved execution brief: **exact candidate admitted for bounded internal synthetic development**. This does not assert an owner signature or coordinator acceptance of the new bytes. Existing approvals, original report/failure history and provider/release restrictions are preserved.

Candidate linux/amd64 `sha256:24ada2c84965d447a1ab88617dbc04e0a182f060b7f3bdb3b0d0d93b3cfe2888`; ffmpeg `3872041df30df0eecc180ebc3d7987fb90e1f1debb8b617d141a4e211cfb9541`; ffprobe `58ed365da38129fe05d0e4a657f4e74620647875b34eb2aab43fcc1e779e726e`. Reviewed exact configure-only patch `c3b7cf8270c13afcad037b34e71987f780796b49bbba2b47d1a94b4682f26bdf` removes video filter selection/registration; six audio registrations remain. Shared video symbols/metadata parsing remain explicitly present.

[Consumption metadata](../../../../.cache/messagebox-v4/MB4-009/native-readmission-20261116/admission.json), [security/source/profile/licence decision](../../../../.cache/messagebox-v4/MB4-009/native-readmission-20261116/security-decision.md) SHA256 `f83e6631fd36c064c2d9bbe745cfdf6c80c5d5118689d98ac662bb424d5b499e`, [112 per-CVE decisions](../../../../.cache/messagebox-v4/MB4-009/native-readmission-20261116/per-CVE-decision.json) SHA256 `53c4194ddd0187447820de2945a3e3d4888c2f6b5e3bed39c613da26ab89c25f`. Seven fixed-source applicability decisions,104 exact component exclusions and one referenced-tool exclusion with30999 description conflict; no all112-fixed or behavioral PASS claim. Source checks cover MP3 included template, FLAC reverse-scoring/prev invariant, Vorbis one-init flag, HDR bit placement, IAMF allocation guard, empty-string replacement and iterative MOV pssh free/append. Compiler/header/object absence alone grants no exclusion.

`runtimeAdmission=false; devOnlyAdmission=true; readyFor060BoundedDevelopment=true; readyFor060Execution=false; fullTaskDone=false`. The false060 execution flag retains full/general task readiness; the affirmative development grant is independently specified. No060 workflow started. Use only approved Make/Docker, exact digest/binaries, controlled finite synthetic fixtures, fixed C locale/environment, non-root/read-only/network-none/cap-drop/no-new-privileges and bounded resource/time/output/private-mount/kill-remove-reap guards from admission.json. No user/customer/provider media, arbitrary argv/environment, writable host libraries or external distribution.

The master archive remains unsigned; its hash binds bytes, not an upstream signature or independent Git Merkle/ancestry proof. All11239 source regular files match the pinned archive. Minimal ten-file runtime libc/libm/loader/copyright now byte-match signed-index Debian libc6 2.41-12+deb13u4; exact corresponding source archives are acquired and archive-signature/checksum verified. Developer-dsc signature was unavailable and is not claimed. LGPL/Opus/glibc notices and conservative IJG companion are retained; release/source-relink/patent approval remains separate.

V3 source permits containers without a finite codec whitelist. Its snapshot apt ffmpeg declaration is not a runtime inventory; candidate23 decoders and six fixtures do not establish full parity. General libc security is not universally cleared: current no-dsa cases and four429-blocked advisory requests remain explicit. [Concrete owner handoff](../../../../.cache/messagebox-v4/MB4-009/native-readmission-20261116/handoff.json) covers baseline codecs, two generated scalar header exports, libc general admission,30999 mapping, proportionate wider regressions and060 lifecycle. Existing core/WA, PHP/tunnel/MAX/GPL3/MPL2/MLOW/seed/live/release holds unchanged.

Input reports independently SHA256 verified:009r2 `5eb09af7dd7f4ff15f63c7d93a91dc3617d7e9f5f84f1559254a5c9a861b2da2`;102r2 `9edc0ad0d3af1fed1f8ca61bf6e5ffc0553edc704e35ff65ba2c0c461f142587`;021r2 `01fedae98cb60c77e34d189cdd44e409784e57a10e9d3730a1cd6b6aa3ee9bb2`. All345+487+1198 evidence entries matched.021171 native processes/122 assertions consumed without rerun; parser CLI remains unavailable(exit8), not PASS. [Final report](../../../../.cache/messagebox-v4/MB4-009/native-readmission-20261116/report.json) and [report checksum](../../../../.cache/messagebox-v4/MB4-009/native-readmission-20261116/report.sha256) record actual changed bytes and limitations.

### Native evidence matrix for this decision

| Gate | Outcome | Exact evidence / limit |
|---|---|---|
| Source/profile/patch | ACCEPTED for bounded development | configure-review.json; source-archive-verification.json; static-semantic-checks.json; no algorithm source delta |
|112 FFmpeg CVE cases |112 dispositions, no blanket runtime approval | per-CVE-decision.json; fixed-source/excluded/tool-conflict decisions separated |
| Native behavioural evidence | Retained021 PASS with limits |175 invocations/171 fresh processes;122 assertions;6fixtures/12normalizations/6repeats; guard negatives124/127/137/125; no parser CLI inventory |
| libc/loader provenance | PASS exact binary/source binding | libc-binary-provenance.json; glibc-source-verification.json; failed direct developer-signature attempt preserved |
| Licence/notices | Internal development only | compiled-source-license-headers.json; native-notice-companion.md; source archives; release/relink/patents held |
| Complete compiler source export | PARTIAL |9257 source occurrence matches+11generated/Opus reconciliations; avconfig.h/ffversion.h recorded hashes without exported bytes |
| V3 full codec parity | UNVERIFIED | v3-VoiceNormalizer.php and v3-Dockerfile.txt prove no finite codec list;102 baseline inventory handoff |
| Current libc security/general media | HOLD | glibc-open-case-review.json and primary blocks; no-dsa != not-affected; sourceware429 retained |
|060 own task | NOT_RUN here | handoff.json; dependency development grant only |
| Shared registry/status/product code | UNCHANGED | only two append-only D09 documents and new owncache outputs |

## D09 separate native interoperability profile — 2026-11-16

Scoped decision maker: MB4-009 executor under this dispatch/approved execution brief; coordinator acceptance of these bytes pending, no new owner signature claimed. **boundedBuildAdmission=true** for a NEW separate linux/amd64 scratch candidate; bounded future synthetic diagnostics only after exact static preflight. Current combined candidate does not exist: devOnlyAdmission=false, generalRuntimeAdmission=false, fullTaskDone=false, readyFor060Execution=false. Original exact scratch devOnlyAdmission and noImageCopyIntoUnreviewedTools remain unchanged.

Use exact native scratch24ada2... and Node base5adad6...;17 pinned regular files plus named notices. Node26.13.0 SHA0adde40d... and existing flock SHA231d0d... need no new package/FFI/Chelper. Shared libc/libm/loader bytes match native exactly. Omit pnpm/buildtools/shell/setpriv/timeout; timeoutGPL3 and pdeathsig alone do not satisfy cleanup. Added Node/GCC surface received separate scoped review, not automatic inheritance of104 FFmpeg exclusions. D05-r3 T8/D13-r2 port+infrastructure composition permits initial direct-child adapter/harness; no new public service/protocol selected.060 owns any later private process binding.

102 may construct the exact new candidate and finite synthetic diagnostics under [machine-readable grant](../../../../.cache/messagebox-v4/MB4-009/native-interoperability-profile-20261116/admission.json) and [file pins](../../../../.cache/messagebox-v4/MB4-009/native-interoperability-profile-20261116/candidate-file-pins.json), with full closure/digest/mode preflight, nonroot/network-none/read-only/capdrop/cgroup bounds, fixedenv/argv, privatefinitepaths, absolute30s including kill/reap/cleanup and no Docker socket/hostexec/realinput. Final helper/runtime review remains pending; no circular demand for general admission before candidate construction. Two directory-owned flock slots must span the entire logical preparation across workers/crash; current instance counter/start abstraction is not proof.

Closed generated-header export gap: avconfig975611.../ffversion029e83... match previous compiler hashes from same97d397... diagnostic image, never started or rebuilt. Signed V3snapshot20261001 pins FFmpeg7:5.1.9-0+deb12u1; source Debian standard recipe enablesGPL. [Reference recipe](../../../../.cache/messagebox-v4/MB4-009/native-interoperability-profile-20261116/v3-baseline-recipe.json) pins9 FFmpeg binaries/source/index;102 still owes full transitive solverlock and real allowed-container/audio-codec intersection. V3 has no finite codecwhitelist;23 selecteddecoders do not prove parity.

[Primary security/API review](../../../../.cache/messagebox-v4/MB4-009/native-interoperability-profile-20261116/decision.md) narrows loader0022/0023 to forbidden privileged preconditions and0024 to Power8 (candidateamd64); other libc/GCC general callpaths remain open, no-dsa is not fixed.0027/0028 primaryrequests429 retained.30999 CNA description remains inconsistent with explicit upstream zmqsend memleak fix; no universalbprint clearance. [Owners and required proofs](../../../../.cache/messagebox-v4/MB4-009/native-interoperability-profile-20261116/handoff.json):102 packaging,060 real job/slot/deadline/cancel/reap/private-media adapter,021 independent lifecycle evidence,009 final exactclosure/security/codec review. Prior core/WA approvals and PHP/tunnel/MAX/GPL3/MPL2/MLOW/provider/live/release holds preserved; no sharedstatus/task/DAG/product files changed or nexttask started.

## MB4-009 — expanded native codec BUILD-only profile — 2026-11-16
- Separate additive decision: `prog/.cache/messagebox-v4/MB4-009/native-codec-expansion-profile-20261116/admission.json`; exact configure/source/input pins: `proposed-build-profile.json`. Technical decision by dispatched009 executor; coordinator acceptance/owner signature not claimed.
- Allow future separately dispatched102 cache-only build of same master cc36bf4/e17ed644… + exact audio-only configure patch c3b7cf82… and static Opus1.5.2. Add72builtin decoders/11parsers (95requested decoder implementations/17parsers total);96new/select nodes reviewed. No new external codec libraries. avc is on2avc audio, IAC shares IMC, XMA parser registers XMA2 only.
- Inspect124Ctranslation units/339conservative source+include files, all archive-bound. 121LGPL headers+WebRTCBSD3ilbc+2MITNellymoser; preserve full notices and LGPL corresponding source/build/relink materials. No GPL reference copying/product waiver; patents/distribution remain separate.
- All112priorCVE cases reassessed:100proposed-disabled targets require new generated-config/object/header confirmation;6unchanged source fixes reused;5active/shared fixes revalidated from complete upstream posthunks+callpath invariants (125072/125073/125103/125203/66039). No inherited104exclusions/no generic malformed-filePASS/no112behavioral rerun demand.30999 description-vs-reference conflict remains open.
- Minimal build remediation: explicit disable-hardcoded-tables, removing need for tablegen execution; remove old ffmpeg version/buildconf and ldd execution from future recipe. Same configure-only patch; no media-algorithm change needed for five reviewed fixes. Actual generated config/ELF/ABI/source/header/notice closure reviewed AFTERbuild BEFOREtarget execution; no finalimage-before-build circular gate.
- boundedBuildAdmission=true; diagnosticExecutionAdmission/runtime/userMedia/release/fullTaskDone=false. Old exactimage/no-copy grants and consumed diagnostic/reference claims immutable. Node/flock/loader/libc/libm/support bytes inherited exactly; only rebuilt ffmpeg/ffprobe can change. Unknown new dependencies STOPfor009review.
- Preserve95UNVERIFIED IDs/483pairs as individually owned machine-readable obligations in remaining-source-obligations.json;190global registered IDs are not allowed-container proof. No finite whitelist or unsupported-by-design exception; no runtime/codec parity claim.
- Remaining libc/GCC/no-dsa/source-relink/patent/CNA holds retained.102build/staticproof;021targeted source/codec verification;060actual two shared whole-job flockslots, one30s including cleanup, cancellation/crash/reap and bounded provider inputs. No new service architecture selected.
- This stage performs static metadata/source review only:0build/0native/0helper/0media/0reference execution. Existing source/reference/attempt history preserved. Full009 remains NOT_DONE. STOP after this stage.


## MB4-009 — separate finite bin2c build-helper decision — 2026-11-16

- Scoped technical decision by dispatched009 executor; no owner signature/coordinator acceptance of these bytes claimed. SEPARATE conditional grant; all old D09 grants, generated-helper prohibition for other utilities and attempts remain intact.
- helperBuildAdmission=true and helperExecutionAdmission=true ONLY for exact bin2c source da86e3e… (2283bytes), archive cc36bf4/e17ed644…, exact gcc compile/link argv in configured dryrun. Only graph.html→graph.html.c/graph_html and graph.css.min→graph.css.c/graph_css. Source/Makefile/assets/CLI resource callers12files archive-exact;118pins and2historical document prefixes verified.
- Full control flow reviewed: argc4 excludes arbitrary basename/name paths; one-byte read buffer, unsigned count bounded2153/6655, constant formats/literal symbols. TerminalNUL yields array2154/6656 with len2153/6655. C text13016/40026bytes,total53042. Exact CSS sed/tr pipeline hash c0301a… independently checked as metadata preview only.
- Source ignores output fprintf/fclose errors:102 MUST validate complete generated grammar/tokens against pinned input, length/NUL/file size and record C SHA256 BEFORE resource-object compilation. Exit0 insufficient. No replacement emitter, source/algorithm patch or product Make/Docker/lock changes.
- Exact prepared image1fa9fd… may be reused after static input/toolchain/deb/config provenance checks inside bounded nonroot/networknone/readOnly/capDrop/noNewPrivileges Make/Docker job. Historical initial BuildKit preparation lacked explicit CPU/memory caps; no retroactive conformance or repeated unbounded preparation. Future effective cgroup/storage/log/deadline bounds mandatory.
-102 owns postcompile/preexec gate: newly built binary hash; full including-system-header closure (MMD excludes system headers), compiler/startfile/library provenance and static ELF/loader/NEEDED/symbol/mode checks. Binary hash cannot precede compilation. Exact PASS permits TWO commands without renewed009 approval; missing proof/drift STOP009/coordinator. Only NEW102cache recipe/guard implements whitelist; old scripts immutable.
- Complete MIT-style helper notice31dd51… retained; it does not relicense resource bytes. Preserve FFmpeg LGPL asset/resman/caller/source/build/relink and prior notices. Arrays link into ffmpeg CLI, not ffprobe resource list; resource compression stays0. HTML remote logo/JS URLs remain inert; no fetch/render/serve/browser/print_graphs-output/new dependency grant.
- Machine-readable exact argv/pins/env/mounts/resource/buffer/deadline/preexec/postgeneration conditions: prog/.cache/messagebox-v4/MB4-009/build-helper-bin2c-profile-20261116/admission.json SHA256 2bd880c5bb75c52ca80479a42a827e8d2a66eb0894fb29abcf1ec1d3c35dfe7d. Source rationale/receipts/handoff/manifest alongside.
- NativeTargetExecutionAdmission/diagnosticExecutionAdmission/runtimeAdmission/generalRuntimeAdmission/userMediaAdmission/releaseAdmission/fullTaskDone/taskDone/codecParity=false. This009 stage:0build/0helper/0target/0media/0reference executions. Existing95decoder/17parser config,112CVE/object/ABI/notices gate remains before first target execution.95unknown IDs/483pairs/libcGCC/CNA30999/source-relink/patent/provider holds retained; no repeat accepted unchanged112/reference/native/browser tests required.
- Owners:102 bounded build/helper/output/static candidate receipts;009/coordinator target postbuild review;021 later codec/lifecycle;060 actual whole-job slots/deadline/cancel/reap. Registry/dashboard/queue/status/task/DAG untouched. Ready handoff; STOP without next task/delegation.

## Самопроверка остатка MB4-009 — 2026-11-26

**D09 остаётся открыт.** Сверены доступные локальные доказательства по TARGET-008 и текущему lockfile. Боевые проверки отложены. Проверенный контекст: `taskstree-local` → `vladimir-CompName`, cwd `/home/vladimir/Documents/MessageBoxV4+/prog`, HEAD `5d2f32ef0ca42d7582840528a91cba08a749be0f`. Playbook v3.1 отсутствует в `prog` и родительском каталоге.

### Допуски и сохранённые доказательства

- MB4-001/006/007/008 имеют статус `done`. Все восемь ADR/record входов совпали с хешами из §1. Совпали SHA-256 [допуска D09-r3](../execution-run/admissions/MB4-009-r3/admission.json) и три закреплённых им снимка. Начальные части действующих ADR и этой матрицы совпадают с принятыми снимками. Действуют зафиксированные границы foundation для MB4-015/016.
- [MB4-015](../execution-run/results/MB4-015.json) подтвердил Node 26.13.0 и pnpm 12.16.1. [MB4-016](../execution-run/results/MB4-016-resume.json) подтвердил два frozen install на lock SHA-256 `da43c9a892cc56e89d74df6e8bf726dc43456438e5ee7d369f018c49265428fb`. Сохранённый [прогон D09 после добавления инструментов для MB4-021/025](../../../../.cache/messagebox-v4/MB4-009/continuation-20261111/runtime-1/runtime-result.json) также содержит два успешных frozen install и npm audit для lock SHA-256 `8cfaf7db374337887f5cec9608998bcce749cf78fe9ae611d5a4cb19eaa22a21`. Текущий hash `0514ee296ef34c897750e4dd950916c5ee8afd5eaa27c2b3f749cacd4ce0f7cf` отличается от обоих. Текущий tools Dockerfile побайтно совпал с редакцией из MB4-015. Текущий локальный образ в этой сессии не запускался. Заявленные в ней и в Compose Node, PostgreSQL и cloudflared digest совпали с таблицей §3.
- **Расхождение последнего evidence.** Для [сводки MB4-009 от 25 ноября](../execution-run/results/MB4-009-php-v3-qa044-offline-20261125.json) `tasks.json` содержит SHA-256 `5d006f91b6ad9c22c85d5a2de6cf00b8b6621febe446337e4d2a4d91b254aa2e`. Обнаружен `5c441eb7008d937a8163bde591067fb0caf6545f800166f0d2b331fc0d44ab2e`. Причина расхождения не установлена. Каноническую привязку требуется пересверить координатору. Внутренняя сверка [handoff](../../../../.cache/messagebox-v4/MB4-009/php-v3-qa044-offline-20261125/handoff.json) дала SHA-256 `dda87be9843d6a7dfd89c71159e155652dba737d206a93653136c4b0d1982973` и совпадение всех 175 файлов его контрольного списка. В обоих сохранённых журналах `unread-b/c` совпали 62 утверждения, их порядок, маркер завершения и хеш stdout `8c83a83de353bec48fc9093db8d1f8f408ad55251b4f41a57b4c9886239a5b90`. Сохранённые коды PHP, runner и cleanup равны нулю, stderr пуст, записи об изоляции совпадают с ожидаемыми. Это проверка имеющихся журналов. Новый PHP/PostgreSQL прогон не выполнялся. [MB4-021](../execution-run/results/MB4-021-qa044-read-limit-20261126.json) отдельно зафиксировал два сравнения лимита пакета по 4 PASS и открытые сценарии.

### Текущий catalog, lock и npm evidence

**Структура и правила — PASS в статической проверке.** Оба YAML-документа формата 9.0 разбираются. Первый фиксирует менеджер pnpm 12.16.1 и 15 package/snapshot записей. Во втором четыре importers совпали с зависимостями соответствующих манифестов во всех трёх категориях. Совпали все 32 позиции catalog, три scoped overrides и 532 package/snapshot записи по количеству. У всех 547 положений есть SHA-512 integrity. Исторические DayPilot/vendor `file:`, Storybook и maplibre отсутствуют. Сохраняются `catalogMode: strict`, `minimumReleaseAge: 1440` и три явных запрета lifecycle scripts esbuild. В API обнаружены два точных прямых pin вне catalog, перечисленных ниже. Допуск для них и единый способ объявления версий остаются открытыми.

**Публичные npm advisory — 0 совпадений в полученном ответе.** 2026-11-26 в 16:24:51 UTC bulk endpoint ответил HTTP 200 и `{}` на 547 точных пар для 472 имён из обоих документов, включая platform optional packages. SHA-256 запроса `9f292fc65f19fd532453118ffb10cbe5c9a224a27aba83ec606abef551d01844`, SHA-256 ответа `44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a`. В запросе передавались публичные имена и версии. Этот результат относится к ответу реестра за указанную дату и к указанному lock. [Метод npm Bulk Advisory](https://docs.npmjs.com/cli/v11/commands/npm-audit#bulk-advisory-endpoint).

Прямые зависимости `apps/api` вне catalog проверены 2026-11-26 по exact metadata, датам публикации и оригинальным архивам. SHA-512 скачанных архивов совпали с registry и lock. В обоих архивах проверены MIT LICENSE и отсутствие preinstall/install/postinstall. Возраст каждой версии превышает 1440 минут. Архивы читались в памяти без извлечения на диск и исполнения содержимого.

| Пакет и назначение | Дата публикации UTC, API и engines | SHA-256 архива / LICENSE / API |
|---|---|---|
| `body-parser@2.4.0` — `json` и `urlencoded` в обработчиках контактов, `json` в исходящих командах | 2026-10-22 11:39:38.614; экспорты видны в `index.js`, типы в приложении локальные; Node >=18, peers не заявлены. [npm](https://registry.npmjs.org/body-parser/2.4.0) | `3f6e22dc9710a8bd5942fee8dfbd4632b54980cc2f33854f1ec1e314b17b2357` / `23d466b1b134b415b66fa50c6526b4cf3e7b9258554da88d3abb371721e7ce68` / `4d33d19d4ce36726988a1fa508f4d6f15254cc52fe95b777b30f49d97d825668` |
| `iconv-lite@0.7.3` — декодирование тела запроса в обработчике контактов | 2026-07-03 17:53:11.119; `decode` и `encodingExists` в `lib/index.d.ts`; Node >=0.10.0, peers не заявлены. [npm](https://registry.npmjs.org/iconv-lite/0.7.3) | `40789b7733e230a0439e07075fe2f37819f4a47ee7115fe17188451fab8e3941` / `ac779f7314c74f232ef847ea86e714abe25cf6eeb5cc97b69451b74e2af6492d` / `b24be37c56832d0352878a52ac589ac26cd461e174d6e6d67a38a0da795c8f30` |

### Открытые критерии и передача координатору

- **Текущий lock и runtime.** Нужны подтверждение допуска двух прямых зависимостей либо согласованная правка catalog владельцем дельты и повторяемый frozen install по текущему hash с проверкой реально применённых правил release-age и scripts. Остаются профильные strict lint/typecheck/build и исполняемые API-проверки на утверждённой редакции. Аудит всего resolved license/notice closure, включая прежние пробелы busboy/streamsearch, и image OS/security closure открыты. Старые допуски платформ, пакетов и образов применяются по их закреплённым ревизиям.
- **PHP, native и выпуск.** Исторический [PHP oracle r7](../execution-run/admissions/MB4-009-php-r7/admission.json) разрешал только синтетические email/bcrypt inputs. В локальном PHP/PostgreSQL evidence сохранены девять совпадений диапазонов для восьми CVE в шести Composer-пакетах. Для выпуска остаются проверка применимости и решение по этим совпадениям, полная OS/PHP/Composer provenance и licence/security closure. Для native остаются полный lock/build, ABI, private hooks, codec coverage, notices и release decision по TG/WA/MAX; допуски на bounded build/diagnostics сохраняют собственные условия. Сквозной native voice требует точного согласованного комплекта worker/image/FFmpeg/Zod и профильного исполнения у MB4-060/102/021.
- **Сравнения и боевые сценарии.** Канонический хеш сводки от 25 ноября ждёт сверки координатора. Оставшиеся дифференциальные сценарии QA-044 и synthetic tunnel runner ведут профильные карточки. Боевые аккаунты и подключения, миграция клиентских данных и cutover отложены владельцем.

### Самопроверка изменений

`python3` и PyYAML через SSH проверили SHA-256 входов, неизменность принятых снимков, оба документа lock и согласованность importers, catalog и overrides. Python `urllib`, `hashlib` и `tarfile` проверили официальный npm metadata/advisories и содержимое двух архивов. Хеш lock до и после сетевых чтений совпал. Docker, package manager, build и тесты в этой сессии не запускались. Разрешённая дельта — этот раздел decision record.


## Допуск владельца A и этап catalog / frozen install — 2026-11-26

**Этап закрыт. D09 остаётся открыт.** [Допуск владельца от 2026-11-26 16:47 UTC](../execution-run/continuation-20261115-sequential/owner-unblock-20261126.json) ограничен переносом двух точных pin и frozen install. Версии `body-parser@2.4.0` и `iconv-lite@0.7.3` перенесены в общий catalog, а в `apps/api/package.json` используются ссылки `catalog:`. pnpm 12.16.1 сгенерировал в lockfile только соответствующие записи каталога и изменения двух specifier. Оба YAML-документа, четыре importer, 547 разрешённых пакетов и их integrity остались согласованными. Предыдущее evidence npm advisory относится к тому же набору пар имя/версия и сохраняет дату исходного запроса.

Два последовательных запуска `make SHELL=/bin/sh NPM_REGISTRY=https://registry.npmjs.org/ mb4-lock-verify` завершились с кодом 0. SHA-256 lock `17bc2ca8c04a177e99b3af89cccd697fac942572501f1e661870e1e3c9d4c88e` и хеши остальных входов остались неизменными в обоих запусках. Проверены установленные версии, три запрета lifecycle scripts для esbuild и квитанция pnpm для текущего lock с порогом release-age 1440 минут. Прогоны использовали существующий workspace и кэш. Сохранилась настройка pnpm по умолчанию для пакетов без времени публикации. [Отчёт самопроверки и журналы](../execution-run/results/MB4-009-catalog-frozen-20261126.json).

Открыты профильные strict lint/typecheck/build и исполняемые API-проверки, resolved license/notice closure, image OS/security closure, PHP/Composer provenance и применимость advisory, native lock/build/ABI/codec/notices и условия выпуска. У координатора остаётся сверка канонического хеша PHP evidence от 25 ноября. Оставшиеся QA-044, synthetic tunnel runner и сквозной native voice остаются в профильных карточках. Боевые подключения, миграция клиентских данных и cutover отложены.


## Локальная сверка выпуска — 2026-11-28

**Локальный этап MB4-009 выполнен. D09 и выпускной допуск открыты.** Сверены SHA-512 и возраст на момент прежнего frozen install для всех 547 npm-пар. У трёх esbuild explicit deny, у необязательного Darwin fsevents нет разрешения, для pnpm сохранён отдельный подтверждённый bootstrap. Сверены 13 OCI-пинов linux/amd64, пересчитаны хеши OCI-объектов и сняты 17 инвентарей пакетов ОС. Комплект атрибуции HumanFS, Drizzle Kit и natural-compare уточнён первичными источниками. Выпускные пробелы и перечень проверяемых результатов приведены в отчёте. [Отчёт](../../../../.cache/messagebox-v4/MB4-009/release-evidence-20261128/report.md) · [Матрица](../../../../.cache/messagebox-v4/MB4-009/release-evidence-20261128/release-index.json)

- **Точные артефакты продукта.** У имеющихся API/Web verification образов разные digest с ранее проверенными MB4-017/018. Холодная установка, прежние проверки API и PostgreSQL остаются привязаны к своим точным входам. Выпуск ждёт OCI-артефакты API/Web с исходным манифестом и полным перечнем модулей браузерных чанков. [Связь с проверками](../../../../.cache/messagebox-v4/MB4-009/release-evidence-20261128/release-index.json)
- **ОС и PostgreSQL.** Для `18.6-1.pgdg13+2` архив PGDG и официальный хеш исходников связали пакет с пересборкой 18.6 без изменения исходников. В 18.7 опубликованы исправления 52 записей, включая CVE-2026-120154 по RLS. Применимость, решение по выбранному пакету и полный комплект уведомлений ОС и браузеров открыты. [PGDG и PostgreSQL](../../../../.cache/messagebox-v4/MB4-009/release-evidence-20261128/postgres-security.json) · [Debian и Alpine](../../../../.cache/messagebox-v4/MB4-009/release-evidence-20261128/os-security.json)
- **PHP.** Сверены четыре Debian и 26 Composer-архивов, их связь с V3 QA-044 и сохранёнными лицензиями. Девять попаданий диапазонов advisory требуют оценки применимости к выпуску. [Происхождение](../../../../.cache/messagebox-v4/MB4-009/release-evidence-20261128/ecosystems.json)
- **Native.** Подтверждены входы проб импортов Telegram и MAX и статической сборки WhatsApp. MB4-102 выпускает provider OCI с точными lock/ABI/codec/hook квитанциями и полными сторонними notices, включая MLOW и вложенные multimedia-библиотеки. FFmpeg build/dev evidence сохраняет свои ограничения. Боевые подключения и проверки у владельца. [Материалы native и handoff](../../../../.cache/messagebox-v4/MB4-009/release-evidence-20261128/report.md#что-требуется-от-mb4-102)

## MB4-104 · Локальные OCI и остаток D09, 2026-11-30

**Локальная воспроизводимость TARGET-008 подтверждена. Полный D09 — BLOCKED.** Официальный результат MB4-104 связан с proof `5e1b399804b110acc68f43d78702a4c97797f565bcdc5dc9258f3db7b4579b55`. Сверены 1197 ссылок proof и 1082 файла исходного allowlist. [Результат MB4-104](../execution-run/results/MB4-104-reproducible-local-api-web-oci-proof-published-20261130.json) · [Сверка MB4-009](../../../../.cache/messagebox-v4/MB4-009/owner-tree-after-local-oci-104-20261130/verification.json)

| Критерий | Наблюдение и оставшийся вход |
| --- | --- |
| §3/§6/§7 · OCI и воспроизводимость | Два совпавших tar каждого профиля. API `sha256:acdb3234fed55711d90b4493611aa6491cc59f9ace5bec5b39a869c6af6cff38`, Web `sha256:fb9d4e524ad77b5da8c40c795649e4d308e559d4c87c01e6e4325c56576a8866`. Привязаны исходники, index/config/layers/diff IDs, SBOM и Web chunk. В обеих сборках frozen supply-chain 532, 433 reused, 0 downloads. Независимо проверен возраст и SRI 547/547 на каждый прогон. [OCI, хеши, исходы](../../../../.cache/messagebox-v4/MB4-104/offline-deploy/handoff.md) |
| §5 · Notices | В API закрыто происхождение текстов для шести исключений SBOM. Web имеет семь npm identities, два сгенерированных модуля с notices Vite/Rolldown и встроенный Onest OFL. Совокупный комплект для выбранной поставки, включая ОС, vendor и распространяемые инструменты, ещё нужен. [Привязка текстов](../../../../.cache/messagebox-v4/MB4-009/owner-tree-after-local-oci-104-20261130/verification.json) |
| §5 · Advisories | Exact PGDG `18.6-1.pgdg13+2` связан с исходниками 18.6. Подтверждение исправления CVE-2026-120154 для этого пина требуется у владельца образа. MB4-009 и владельцы образов завершают оценку применимости и vendor patches. [Сверка PostgreSQL](../../../../.cache/messagebox-v4/MB4-009/release-evidence-20261128/postgres-security.json) · [ОС](../../../../.cache/messagebox-v4/MB4-009/release-evidence-20261128/os-security.json) |
| §7/§8 · Выпуск и runtime | API syntax 758 JS. Web smoke ожидает среду с `api:3000`. MB4-017/018/021 и владелец выпуска связывают профильные проверки с выбранными OCI. Native остаётся в пределах ранее принятых MAX/WA и исторических Telegram/Voice. Для D09 ещё нужны первичные материалы по источникам и условиям поставки либо решение владельца о границах допуска. Выпускная упаковка и runtime принадлежат последующей MB4-102. Боевые проверки у владельца. [Полный перечень критериев и входов](../../../../.cache/messagebox-v4/MB4-009/owner-tree-after-local-oci-104-20261130/report.md) |


## MB4-009 — точный локальный smoke и статические доказательства, 2026-11-30

**Локальный smoke API/Web — PASS, 9/9. Полная D09 — BLOCKED.** Точные манифесты OCI из MB4-104 вошли в один прогон со штатными командами запуска. [Топология, образы, HTTP и коды](../../../../.cache/messagebox-v4/MB4-009/owner-tree-local-oci-runtime-acceptance-20261130/mb4009-oci-f07c3fa4f2a9/runtime.json)

| Область | Результат для точных локальных входов |
| --- | --- |
| API/Web | API readiness — 200 с synthetic PostgreSQL и 503 при недоступности базы. Nginx отдаёт байты HTML из OCI и проксирует GET readiness с тем же результатом. Исторические продуктовые проверки сохраняют исходные границы. |
| PostgreSQL | `18.6-1.pgdg13+2`, 52 upstream записи с исправлением 18.7. Для RLS CVE-2026-120154 backport не подтверждён. Состав и роли точного выпуска остаются входом для решения. |
| ОС | Debian API и PG дают 18 и 36 записей до исправления и 101 и 157 открытых или неопределённых. Alpine Web даёт 36 CVE ниже числового порога исправления. Для десяти Nginx CVE требуемый протокол или директива отсутствуют в точном HTTP-конфиге. |
| npm | 0 совпадений для 547 точных пар lockfile и 119 уникальных пар приложения. Из 144 пар базового слоя API зафиксировано 19 совпадений для шести пакетов npm CLI. Сфера штатного runtime и выпускных операций рассмотрена раздельно. |
| Notices | Восемь первичных текстов семи APK origins связаны с точным Web. Общий комплект, остатки Alpine/vendor, SDK, browser/build и незакрытые native notices сохраняются как выпускные входы. |

[Точные digest, остаток и владельцы](../../../../.cache/messagebox-v4/MB4-009/owner-tree-local-oci-runtime-acceptance-20261130/report.md)


## Дополнение от 2026-11-30 — состав-кандидат и выпускные условия

**Выбор состава принят по делегированному поручению владельца. Полный D09 — BLOCKED.** Профиль Core для внутренней поставки `linux/amd64`. Штатный HTTP/1.1 Web 8080, приватные API и БД. [Основание и точные границы](../../../../.cache/messagebox-v4/MB4-009/owner-authorized-release-composition-20261130/report.md)

| Компонент | Manifest `linux/amd64` | Provenance, профиль и disposition |
| --- | --- | --- |
| API baseline | `sha256:acdb3234fed55711d90b4493611aa6491cc59f9ace5bec5b39a869c6af6cff38` | MB4-104: две совпавшие сборки. Exact smoke API readiness 200 и 503. Node `26.13.0` задерживает продвижение. Подтверждённый base-кандидат `26.13.1-trixie-slim` `sha256:73c2e404ecdc6a8a8d7febe36ac62fab221fb61627659334a8855a2c198da7a0`. Новая сборка/профильная проверка NOT RUN. Debian и 19 совпадений для шести пакетов поставляемого npm CLI требуют отдельного disposition. |
| Web baseline | `sha256:fb9d4e524ad77b5da8c40c795649e4d308e559d4c87c01e6e4325c56576a8866` | MB4-104: две совпавшие сборки. Exact smoke HTML и проксированный readiness 200/503. Для десяти Nginx advisory условия отсутствуют в точном HTTP-конфиге. Остаток Alpine/vendor, notices и продуктовая приёмка блокируют продвижение. |
| PostgreSQL 18.6 | `sha256:e923a22ac074261dd73970c57edf659475bf0497cb9456f17d98ed7cdd3ca913` | Exact `18.6-1.pgdg13+2` только для сохранённого synthetic smoke. Выпуск REJECTED. Подтверждённого backport нет. CVE-2026-120154 по RLS и CVE-2026-116322 до аутентификации входят в 52 исправления 18.7. |
| PostgreSQL 18.7 | `sha256:32f5fdbf4d27ebe0d4552313126a593400f40b21bff207e43617b2305838bce3` | Выбран к квалификации `18.7-1.pgdg13+5`. Official index `sha256:64c8b0d31e4ab6ea665e8426ea406a94bf52de3c05b3a4a8bf713704eefa9328`. Подтверждены OCI/attestation digest, ревизия рецепта, подпись PGDG, хеш источника 18.7, server/client/JIT и отдельный `libpq5 19.0-2.pgdg13+1`. Узкий smoke PASS, 9/9 HTTP, штатный SQL под ролью без BYPASSRLS и точный libpq5 подтверждены. Нужны более широкие API/SQL, RLS, migrations/backup/restore, disposition Debian/PGDG/libpq и notices. |

- Build/dev, тесты, Ubuntu/Chromium, кэши и PHP/Composer остаются в прежних профилях. Зафиксирован исходный lock `d33a6a8b081326e55a421e93d3b38874405c1501829e3ca33a213bdbf595ac69`. В обоих offline build по 532 проверки pnpm, 547 совпадений SRI/возраста и 0 загрузок. npm bulk для 547 lock-пар и 119 runtime-пар — 0 записей в полученном ответе. Условия strict catalog, release-age и lifecycle сохраняются.
- Выпускные роли включают единый комплект notices для поставляемых байтов, включая OS/vendor, PGDG и пофайловые исключения. Сохранены ограничения для `@humanfs/types`, `drizzle-kit` и `natural-compare` при распространении артефактов с ними. Native поставка исключена из профиля Core. Для полного D09 остаются NTgCalls и вложенные notices, MAX wheel/codec provenance, WhatsApp MLOW и Voice ABI/source/relink. Внешние D03/D05 и Nginx B не получили допуска в этом решении.
- Ответственные за следующие входы: MB4-017/018/021 и владельцы образов — exact runtime/OS/notice evidence, владелец PostgreSQL — 18.7 и libpq, MB4-009 — применение критериев D09, владельцы компонентов — первичный native provenance, MB4-084 и владелец выпуска — ingress. MB4-102 ждёт полного D09. Боевые проверки у владельца.

[ADR](../../../decisions/0067-messagebox-dependency-versions.md#дополнение-от-2026-11-30--выбор-состава-кандидата-mb4-009) · [Проверки первичных данных и архива](../../../../.cache/messagebox-v4/MB4-009/owner-authorized-release-composition-20261130/static-review.json) · [Хеши итоговой редакции](../../../../.cache/messagebox-v4/MB4-009/owner-authorized-release-composition-20261130/publication.json)

## Дополнение от 2026-11-30 — приём API OCI из MB4-105

**Полный D09 — BLOCKED.** Принят локальный синтетический профиль Core на точном API из MB4-105. Сверены официальный DONE MB4-105, все шесть прямых и четыре дополнительные транзитивные квитанции, опубликованный diff и exact OCI. В двух стадиях API используется выбранный amd64 digest базы Node 26.13.1, а workspace допускает 26.13.0 и 26.13.1. Сохранены прежние frozen lock и evidence MB4-104. [Официальный итог MB4-105](../execution-run/results/MB4-105-node-26-13-1-api-oci-pinned-verified-20261130.json) · [Отчёт MB4-009 и журнал сверки](../../../../.cache/messagebox-v4/MB4-009/owner-tree-after-node-105-20261130/report.md)

| Область | Датированное доказательство и остаток |
| --- | --- |
| Точные OCI и smoke | API manifest `sha256:269309a47f0f288e47d4082a6c02bdd23519909ae96dc18157fd842f2f33bca7`, archive SHA-256 `5eca28d06c370c795eeccf632fdf1999f289a0972651675511feebeb32f6b488`. Base amd64 `sha256:73c2e404ecdc6a8a8d7febe36ac62fab221fb61627659334a8855a2c198da7a0`. Exact Web `sha256:fb9d4e524ad77b5da8c40c795649e4d308e559d4c87c01e6e4325c56576a8866` и PG 18.7 `sha256:32f5fdbf4d27ebe0d4552313126a593400f40b21bff207e43617b2305838bce3`. На exact наборе MB4-105 подтвердил UID 1000, штатный запуск, 9/9 HTTP и PG под непривилегированной fixture-ролью. [Проверка OCI, build и исходные журналы](../../../../.cache/messagebox-v4/MB4-105/report.md) |
| Node core | 15 уникальных CVE из release 26.13.1 закрыты исправленной версией на точном API. Встроенный в Node Undici 8.12.4 по неизменяемому тегу и отдельно проверенному npm-запросу дал 0 совпадений. Приёмка ограничена выбранными API байтами, перечнем бюллетеня и подтверждённым HTTP-профилем. [Node.js security release](https://nodejs.org/en/blog/vulnerability/november-2026-security-releases) · [Release 26.13.1](https://nodejs.org/en/blog/release/v26.13.1) |
| Глобальный npm CLI | 11.20.0, 144 неизменившихся package manifests. На шести пакетах 19 записей диапазонов, 6 high, 12 moderate, 1 low. У `glob@13.0.6` обновились ID и диапазон той же GHSA, версия остаётся затронутой. Штатный API запускает Node напрямую. Владелец API-образа, MB4-017 и MB4-009 закрывают применимость CLI по эксплуатационным путям либо подтверждают выбранный владельцем новый образ с обновлённым или отсутствующим CLI. [npm CLI](https://registry.npmjs.org/npm/11.20.0) · [Точные пути и диапазоны](../../../../.cache/messagebox-v4/MB4-009/owner-tree-after-node-105-20261130/verification.json) |
| Debian API и PostgreSQL | Сверены 80 пакетов API и 148 пакетов PG, включая шесть отдельных PGDG. В API 14 записей glibc и две zlib перешли выше либо на порог исправления. В обоих точных OCI ниже порога `libzstd` CVE-2026-124851 и `shadow` CVE-2026-135901. API остаётся с 102 открытыми/неопределёнными строками и 14 источниками без записей tracker, PG с 156 и 32 соответственно. Новая открытая строка API — `pam` CVE-2026-137898. Владельцы образов, PG и MB4-009 закрывают применимость и подтверждают backports или exact обновлённые байты по согласованному составу. [Debian Security Tracker](https://security-tracker.debian.org/tracker/) · [Инвентари и результаты](../../../../.cache/messagebox-v4/MB4-009/owner-tree-after-node-105-20261130/verification.json) |
| Остаток Core | Для точных OCI остаются Alpine/vendor по Web и отдельно PGDG/libpq5 19.0-2.pgdg13+1, комплект notices установленной поставки и профильные проверки совместимости. Владелец PG и MB4-020/021 фиксируют миграции, tenant FORCE RLS, пути клиента, backup/restore, JIT/contrib. MB4-017/018/021 связывают исполняемые профильные проверки API и Web с выбранными OCI. Владельцы артефактов и выпуска собирают notices. [Критерии и ссылки](../../../../.cache/messagebox-v4/MB4-009/owner-tree-after-node-105-20261130/report.md#незакрытые-критерии-и-владельцы) |
| Native | Первичные NTgCalls wheel и вложенные notices, MAX codecs/wheels, три WhatsApp MLOW payload и Voice ABI/codec/relink принадлежат владельцам компонентов и поставщикам. MB4-009 оценивает происхождение и условия поставки. MB4-102 получает допуск на упаковку после полного DONE D09. [Входы native](../../../../.cache/messagebox-v4/MB4-009/owner-tree-after-node-105-20261130/report.md#незакрытые-критерии-и-владельцы) |

Выпускной допуск остаётся закрытым. Боевые проверки и выпуск у владельца. [ADR](../../../decisions/0067-messagebox-dependency-versions.md#дополнение-от-2026-11-30--api-oci-из-mb4-105)

## Дополнение от 2026-11-30 — сверка границ MB4-009

**Полный MB4-009 — BLOCKED.** TARGET-008 закрыт документально по exact catalog/runtime, immutable image identities и reconciliation importers/overrides. Прежний gate 015/016 подтверждён существующими frozen install, strict check и сборками. Точные API MB4-105/Web MB4-104/PostgreSQL 18.7 имеют узкую подтверждённую совместимость, включая 9/9 HTTP и обычную SQL-сессию на пустом кластере. [Исходное Done when и результат сверки](../../../../.cache/messagebox-v4/MB4-009/owner-d09-status-source-of-truth-20261130/report.md)

| Исходный критерий | Что требуется для D09 | Владелец входа |
| --- | --- | --- |
| Строки 96–97. Security outcome | Оценка для поставляемого npm CLI по эксплуатации API, Debian/Alpine/vendor и отдельного PGDG libpq5 из `postgresql-19` и PGDG common. Для применимых находок нужны проверенная граница профиля, disposition или обоснованный исправленный пин. Версии Node core и PostgreSQL server уже имеют датированные результаты. | Владельцы образов, MB4-017 и владелец PG. MB4-009 фиксирует итог. |
| Строка 96. License/notices | Привязка компонентных notices и условий к exact Core, включая OS/vendor, PGDG, npm CLI, фактический Web bundle и Onest. На Web присутствуют njs и модули из base. Сохранён вывод по штатному конфигу без их загрузки. Пакеты `@humanfs/types`, `drizzle-kit` и `natural-compare` отсутствуют в exact Core по слоям и Web chunks. | Владельцы артефактов предоставляют атрибуцию, MB4-009 сверяет. Комплект распространения собирает владелец выпуска. |
| Строки 96–97, 100. Native selection | Для TG — принятая цепочка происхождения точного NTgCalls wheel и вложенные notices. Для MAX — источники, конфигурация и тексты для `av.libs`, `pylibsrtp`, `cryptography`. ISC dnspython уже подтверждён. Для WA — происхождение, условия и соответствующие исходники трёх MLOW payload, включая атрибуцию GPLv3/MPL-2.0. Статические ABI/platform и принятые исторические прогоны сохранены. | Поставщики и владельцы компонентов дают первичные входы, MB4-009 оценивает и фиксирует решение. |

MB4-102 принимает решение D09 на входе и владеет фактической упаковкой, импортом, ELF/ABI, hooks, codec и изоляцией. Для профильной приёмки Core и выпуска остаются соответствующие API/Web/PG сценарии, FORCE RLS, миграции, backup/restore и применимые клиентские/PGDG сценарии. Отдельные Voice runtime/relink, внешние D03/D05 и Nginx B сохраняют свои условия допуска. Боевые проверки и выпуск у владельца. [Точное содержимое слоёв и хеши](../../../../.cache/messagebox-v4/MB4-009/owner-d09-status-source-of-truth-20261130/verification.json) · [ADR](../../../decisions/0067-messagebox-dependency-versions.md#дополнение-от-2026-11-30--сверка-границ-mb4-009)

## 2026-11-30 — MB4-009, уведомления Core и происхождение нативных пакетов

Из точных Core OCI извлечены уведомления, включая 228 Debian/PGDG copyright, Nginx njs COPYRIGHT и Onest OFL. Зафиксированы 53 Alpine APKBUILD и тексты семи npm-пакетов Web. Для NTgCalls 3.0.5 найдены первичные исходники релиза и уведомления из точного wheel. Три MAX wheel сверены с PyPI. Подтверждены FFmpeg 8.1.1, рецепт libSRTP 2.7.0 и OpenSSL 4.0.3 в PyCA. Все три WhatsApp MLOW seed совпали с точным коммитом meowcaller.

Открыты исходные критерии 96–97 и 100. Остаются итог по advisories Debian/npm CLI/Alpine/PGDG и полнота notices Core, соответствие точной сборки NTgCalls и отдельных MAX ELF исходникам и условиям поставки, а также первичные входы и условия распространения MLOW. MB4-009 BLOCKED. MB4-102 ждёт полного D09. [Отчёт и точные хеши](../../../../.cache/messagebox-v4/MB4-009/owner-primary-provenance-20261130/report.md)

## 2026-12-01 — MB4-009, пины и проверка локального Core

**MB4-009 BLOCKED, D09 открыт.** Кандидат Core linux/amd64 прошёл 11/11 синтетических HTTP-проверок API, Web и БД. PostgreSQL прошёл синтетические FORCE RLS, LLVM JIT и логическое восстановление. Подтверждены подписанные Debian и PGDG pins, четыре файла исправлений API/БД и точная libpq5. В API распределяемые слои очищены от глобального npm/npx. Web использует официальный Nginx 1.30.8 Alpine slim. Принятые слои приложений MB4-105 и MB4-104 сохранены побайтно.

- API manifest `sha256:74c7f0ba969412bbce2ac2ac569221ba11e408de93e354d535e6198d9beb5b09`. Node 26.13.1 базовый manifest `sha256:73c2e404ecdc6a8a8d7febe36ac62fab221fb61627659334a8855a2c198da7a0`.
- Web manifest `sha256:35c8adc6def2dd957c150aec3aefd6a8412fd0d0c3d5a12afa538f2e2610f259`. Nginx 1.30.8 Alpine slim базовый manifest `sha256:2ffee964b2052318d42de4243ea2a4eca5d2260049f872a95f115987e80cc81e`.
- PostgreSQL manifest `sha256:daac1dcceae348005d2883c77fd8e636657620ea7ea14c15bacf85a104e8d6e7`. PostgreSQL 18.7 базовый manifest `sha256:32f5fdbf4d27ebe0d4552313126a593400f40b21bff207e43617b2305838bce3`.

Открыты строки 96–97 по применимости оставшихся системных записей и комплектности атрибуции Alpine. Строка 100 остаётся открытой по первичным данным NTgCalls, условиям поставки и security выбранных MAX wheels и происхождению MLOW в WhatsApp. Эти optional-профили не входят в Core. Полный DONE MB4-009 остаётся входом MB4-102. Выпуск и реальные подключения оставлены владельцу. [Отчёт и точные пины](../../../../.cache/messagebox-v4/MB4-009/core-security-readiness-20261201/report.md) · [JSON результата](../execution-run/results/MB4-009-core-security-readiness-native-provenance-20261201.json)

## Дополнение 2026-12-01 — источники четырёх компонентов Alpine

Для точного Web OCI Nginx 1.30.8 подтверждены release-файлы Alpine 3.24.4, 18 уникальных ключей из recipe, 14 файлов исходного набора baselayout и 118 сертификатов из точной версии Mozilla NSS. Итоговые `passwd` и `group` содержат единственное добавление системной записи Nginx к оригинальным Alpine-файлам. MPL-2.0 получена у Mozilla, тексты GPL-2.0-only и MIT сверены по SPDX v3.26.0. Для условий поставки нужна отдельная сверка атрибуции MIT и комплектации notices. Критерии 96–97 и 100 остаются открыты. [Квитанция источников](../execution-run/results/MB4-009-alpine-source-attribution-20261201.json).

## Дополнение 2026-12-01 — привязка Core Web notices к OCI

| Проверка | Результат и остаток |
|---|---|
| Источники и упаковка | Подтверждены 21 APK из 14 origins. Из OCI сохранены 11 скриптов `alpine-baselayout`, `busybox` и `nginx` с метками контрольной суммы APK и SHA-256. Они дополняют 138 входов `sha512sums`. Остаётся привязка к первичному packaging source для выпуска. |
| Компонентные notices | Получены точный `intl/COPYING.LIB` (LGPL 2.1), заголовки `envsubst` и утилит musl, MPL-2.0 с точным Mozilla `certdata.txt`, Onest OFL, Nginx COPYRIGHT и семь текстов пакетов Web chunks. MIT-атрибуция `c_rehash.c` установлена, сам `c_rehash` отсутствует в точном OCI по пути установки. Для `alpine-release` и `alpine-keys` требуется подтверждение правообладателя. |
| Приёмка D09 | Строки 96–97 ещё требуют полного комплекта поставки и disposition системных advisories. Строка 100 остаётся открытой по статическим build/relink входам TG, bundled MAX media и первичному MLOW либо принятой замене. |

[Квитанция с manifest, preimage и хешами архива](../execution-run/results/MB4-009-core-web-notices-and-apk-scripts-20261201.json)

## Дополнение 2026-12-02 — исходники APK-скриптов точного Core Web

| Компонент | Проверка |
| --- | --- |
| `alpine-baselayout 3.7.2-r1` | 4/4, aports `60a7585bbab2fa0f762504eb617dbca90216e31f`. Совпали APKBUILD, Git blob каждого скрипта и фактические байты в OCI. `post-upgrade` имеет режим Git `120000` и указывает на `post-install`. |
| `busybox 1.37.0-r31` | 3/3, aports `c3ef5d10e6ef6528852c51f0564963e2f8c1be19`. Совпали APKBUILD, два установочных скрипта и `trigger`. |
| `nginx 1.30.8-r1` | 4/4, `pkg-oss 1.30.8-1`, официальный подписанный APK и точный Web OCI. Проверены RSA256, SHA-512 ключа из официального Dockerfile, подписанный SHA-256 data и Q1 control из OCI. Три копии `COPYRIGHT` совпали. |
| Выпускные входы | Полный `pkg-oss 1.30.8-1` по пину Dockerfile остаётся открытым, curl 28. По строкам 96–97 также нужны MIT-атрибуция `alpine-release` и `alpine-keys`, полный комплект notices и disposition Debian/Alpine/PGDG/libpq. Строка 100 остаётся открытой по первичным входам TG, MAX и MLOW. |

[Квитанция с исходниками, прогонами и хешами D09](../execution-run/results/MB4-009-core-web-apk-packaging-provenance-20261202.json)

## Дополнение 2026-12-02 — сверка D05 и точного Core Web

**Полный MB4-009 BLOCKED по строкам 96–97 и 100.** Все шесть прямых квитанций DONE и восемь входных хешей D11/D04/D05/D06 совпали. [Новая квитанция](../execution-run/results/MB4-009-d09-completion-audit-20261202.json) · [Отчёт, ограничения и владельцы](../../../../.cache/messagebox-v4/MB4-009/d09-completion-audit-20261202/report.md)

| Участок | Доказательство и условие продолжения |
| --- | --- |
| Текущий lock | `3df484c65a14aec2384e36fe1531d4b7cbac10245d3a27bfb13bbfeab74dc733`, +19 строк к принятому `d33a6a8b081326e55a421e93d3b38874405c1501829e3ca33a213bdbf595ac69`. Прямой runtime `ws@8.21.0` и dev `@types/ws@8.18.1` соответствуют локальному допуску D05. SRI, MIT, age, lifecycle и потребитель сверены. Strict catalog и deny entries сохранены. [Допуск MB4-064](../execution-run/d05-websocket-local-dependency-20261201.md) · [Хеши и diff](../../../../.cache/messagebox-v4/MB4-009/d09-completion-audit-20261202/ws-review.json) |
| Новый high и вариант B | npm подтвердил `GHSA-37g9-w4hg-h9qr`, high, `>=8.0.0 <8.23.0`. Опубликованный ingress вызывает `WebSocketServer.handleUpgrade` с automatic PONG по умолчанию. `8.23.0` с SRI `sha512-wCkmX8QMOrKjgO8HW2WyDbTSGeqkocxgDzS9iR79rEAexty6/2qzilx3Ag8Tqf9ykop3irLKle0MtVn5qjVnoQ==` прошёл сверку исходного кода и потребляемого API, отдельный bulk вернул пустой объект. Нужны разрешение владельца на точный pin, владеющий MB4-064 synthetic rerun, frozen lock, проверка сборки и отдельное решение для dev override jsdom. [Registry](https://registry.npmjs.org/ws/8.23.0) |
| Точный Web | `sha256:35c8adc6def2dd957c150aec3aefd6a8412fd0d0c3d5a12afa538f2e2610f259`. Signed APK и OCI совпали по 5/5 и 41/41 недиректориям Alpine и 15/17 Nginx. Конфиг и HTML в слое приложения. Подтверждён выбор signed APK для x86_64. MIT указана в подписанных `.PKGINFO` и APKBUILD. Полный текст атрибуции отсутствует в двух точных APK и Git-каталогах происхождения. Оценены 18/18 прежних special records Alpine. [Подписи и файлы](../../../../.cache/messagebox-v4/MB4-009/d09-completion-audit-20261202/apk-payloads.json) · [Advisories и первичные источники](../../../../.cache/messagebox-v4/MB4-009/d09-completion-audit-20261202/provenance.json) |
| Критерии выпуска | Владельцы образов и PostgreSQL закрывают остаток Debian/Alpine/vendor/PGDG, включая отдельный `libpq5 19.0-2.pgdg13+1`. Владелец выпуска привязывает полный комплект notices и условия распространения к выбранным байтам. Владелец Web предоставляет первичную MIT-атрибуцию и соответствующие исходники упаковки Nginx при выпуске. |
| Native, строка 100 | TG требует exact static assets, соответствующие исходники, build/relink и notices. MAX требует источники и конфигурацию bundled media ELF с disposition встроенных OpenSSL/libSRTP. WA требует разрешённые corresponding source MLOW `674e85164b35ca19115dfebcf605708d15951ee7` и условия для трёх payload либо принятую совместимую замену. Владельцы native артефактов или поставщики предоставляют входы, MB4-009 фиксирует выбор, MB4-102 владеет последующей упаковкой и runtime. |

Боевые проверки остаются владельцу.

## Дополнение 2026-12-02 — исправление пина ws и границы проверок

По указанию владельца `ws@8.23.0` применён в catalog для API и в точечном dev override `jsdom@27.0.1>ws`. Диапазон jsdom `^8.18.3` допускает эту версию. Предыдущий `ws@8.21.0` устранён из lockfile. SRI совпал с проверенным кандидатом для `GHSA-37g9-w4hg-h9qr`. pnpm 12.16.1 сгенерировал lockfile с SHA-256 `76ef45e2d650f0fbf0141393db8b98f50bb327669699f8d11f6b4f2b9fbdfdcf`. Frozen-проверка по пяти workspace manifests прошла. В дельте также есть метка deprecation для уже закреплённого `tldts-core@7.4.20`, которую pnpm добавил при генерации. [Дельта lockfile](../../../../.cache/messagebox-v4/MB4-009/ws-pin-20261202.U7K6459O/lock.diff) · [Генерация](../../../../.cache/messagebox-v4/MB4-009/ws-pin-20261202.U7K6459O/lock-only-generate.log) · [Frozen-проверка](../../../../.cache/messagebox-v4/MB4-009/ws-pin-20261202.U7K6459O/lock-frozen.log)

| Этап | Ответственность |
| --- | --- |
| MB4-009 (D09) | Точные версии и артефакты, происхождение, статическая совместимость, применимость advisories и условия использования. Пин `ws` исправлен. Открыты строки 96–97 по системным зависимостям и лицензионным уведомлениям. По строке 100 нужны первичные данные сборки и атрибуции Telegram/MAX и доступные соответствующие исходники WhatsApp MLOW либо принятая совместимая замена. |
| MB4-064 | Сборка API по новому lockfile и профильная синтетическая проверка Call Media для `ws@8.23.0`. |
| MB4-017/018/020/021 и владельцы выпуска | Профильная проверка API/Web/PostgreSQL на готовых образах и комплект уведомлений для поставки. |
| MB4-102 | Фактическая упаковка провайдеров, проверка ABI, hooks, кодеков, изоляции и runtime после утверждения D09. |

Сборки и прогоны продукта относятся к принимающим этапам. **MB4-009 остаётся BLOCKED** по первичным данным и оценкам, указанным выше.

## Дополнение 2026-12-02 — публичные входы WhatsApp MLOW и остаток D09

По поручению владельца для V4 выбран публичный архив `wacore 0.8.0` из crates.io, commit `f326af669b36263a23ecbf682ab64580098b1faa`, SHA-256 `3b3e660440a7714e2756327775bf5bb74ba11d865c0f1a8cb26f7ebc99b573ad`. Все три члена архива `cc_seed.bin`, `lsf_seed.bin` и `pitch_seed.bin` побайтно совпали с входами `go:embed` трёх файлов принятого Go-адаптера. Закрыт блокер доступности этих входов. Воспроизводимая подготовка для упаковки извлекает точные члены проверенного архива. Upstream объявляет MIT. Текст лицензии сохранён из точного коммита. Исходные JSON-дампы C-референса upstream исключает из Git. Условия выпуска объединённого WhatsApp-бинарника и остальные его уведомления остаются в выпускном профиле. [Сверка MLOW](../../../../.cache/messagebox-v4/MB4-009/d09-source-inputs-20261202.T42IbuB1/wa-public-mlow-inputs.json)

| Критерий | Результат и остаток |
| --- | --- |
| 96–97, уведомления Core | Собран воспроизводимый архив из 263 проверенных файлов и индекса, привязанный к трём точным локальным OCI. Включено уведомление `ws@8.23.0` для workspace. Для `alpine-release` и `alpine-keys` оба точных APKBUILD подтверждают MIT. Нужен авторитетный текст атрибуции. Архив содержит перечень открытых выпускных входов. [Комплект Core](../../../../.cache/messagebox-v4/MB4-009/d09-source-inputs-20261202.T42IbuB1/core-notices-draft.tar.gz) |
| 96–97, security Core | Свежий Debian tracker даёт 103 открытых или неопределённых записей для API и 157 для PostgreSQL в точных вариантах. Новый OpenSSL advisory требует оценки обоих профилей. Для Web проверены пять подписанных APK с исправлениями BusyBox `1.37.0-r32` и OpenSSL `3.5.10-r0`. Их SHA-256 и подписи получены из Alpine 3.24. Включение в новый OCI и профильная проверка принадлежат принимающему этапу. [Снимок замечаний](../../../../.cache/messagebox-v4/MB4-009/d09-source-inputs-20261202.T42IbuB1/core-security-refresh.json) · [Подписанные APK](../../../../.cache/messagebox-v4/MB4-009/d09-source-inputs-20261202.T42IbuB1/core-web-apk-candidates.json) |
| 100, MAX | Проверены SHA-256 трёх PyPI sdist и точных wheels PyAV, pylibsrtp и cryptography. Совпали пять файлов лицензий. Открыты входы и security disposition фактических bundled media/crypto ELF. [Тексты MAX](../../../../.cache/messagebox-v4/MB4-009/d09-source-inputs-20261202.T42IbuB1/max-wheel-source-license-match.json) |
| 100, Telegram | Первичные GitHub-запросы точных static release inputs FFmpeg, GLib и WebRTC завершились сетевым тайм-аутом. Привязка этих входов, условий relink и notices к выбранному NTgCalls wheel остаётся открытой. |

**MB4-009 остаётся BLOCKED** по оставшимся пунктам таблицы. D09 подтверждает идентичность входов. Сборка и runtime-приёмка выполняются в профильных карточках. [Квитанция и хеши](../execution-run/results/MB4-009-public-mlow-core-inputs-20261202.json)

## Дополнение 2026-12-02 — входы Telegram и MAX для V4

| Участок | Проверенные материалы |
| --- | --- |
| Telegram, NTgCalls 3.0.7 | Получены FFmpeg 9.0.2, GLib 2.90.1 и WebRTC m157.8103.4.1 для linux/amd64. SHA-256 трёх архивов совпали с хешами релизов. В архивах сверены 15 статических библиотек и сопроводительные файлы. Существующие wheel и sdist NTgCalls повторно совпали с PyPI. WebRTC архив из тега `m157.8103.4.1` содержит `WEBRTC_BUILD_VERSION=157.8103.4.0` и фиксирует точный upstream commit `95554e4a0c5c343fdc989387d9d0ce18e2a2294b`. Входы упаковки идентифицируются по архиву и SHA-256. [Архивы и хеши Telegram](../../../../.cache/messagebox-v4/MB4-009/tg-max-public-inputs-20261202.9Dp4aKp9/telegram-static-inputs.json) |
| MAX, криптография | Получены wheel и sdist `cryptography 51.0.0` и `pyOpenSSL 26.5.1`. Метаданные pyOpenSSL допускают указанный cryptography. В ELF нового wheel подтверждён OpenSSL 4.1.1, исходный архив OpenSSL сверён с SHA-256 релиза. [Кандидаты MAX](../../../../.cache/messagebox-v4/MB4-009/tg-max-public-inputs-20261202.9Dp4aKp9/max-static-handoff.json) |
| MAX, SRTP | Wheel `pylibsrtp 1.1.0` содержит OpenSSL 3.5.9. Скачаны исходники `pylibsrtp 1.1.0`, `libSRTP 2.8.2` и `OpenSSL 3.5.10` для сборки исправленного варианта. SHA-512 OpenSSL совпал с точным APKBUILD Alpine. Для libSRTP сверены commit архива, LICENSE и CMakeLists.txt по публикации upstream. [Нативные исходники MAX](../../../../.cache/messagebox-v4/MB4-009/tg-max-public-inputs-20261202.9Dp4aKp9/max-native-source-verified.json) |
| MAX, PyAV | Получен FFmpeg 8.1.1 с подтверждённой OpenPGP-подписью. PyAV 17.1.0 использует рецепт `pyav-ffmpeg 8.1.1-2` из commit `b84838a003b1626152ef530750d5c3e0022c3db9`. Сверены восемь файлов рецепта и CI с upstream. Все 32 ELF из точного wheel связаны с 16 архивами компонентов по SHA-256 рецепта и тремя точными SRPM AlmaLinux по SBOM и заголовкам пакетов. Для каждого входа сохранены хеш и лицензия или путь к её тексту. Готовый промежуточный tarball manylinux отсутствует среди опубликованных assets. Сохранены точный wheel, рецепты и исходные входы для этапа упаковки. [32 ELF и 19 архивов исходников](../../../../.cache/messagebox-v4/MB4-009/tg-max-public-inputs-20261202.9Dp4aKp9/pyav-source-coverage.json) |

Блокеры доступности материалов Telegram и MAX сняты. Сборка, выпускные уведомления и проверка обоих runtime принадлежат принимающему этапу MB4-102. D09 остаётся открыт по системным замечаниям и атрибуции Core. [Квитанция](../execution-run/results/MB4-009-tg-max-public-inputs-20261202.json)

## Дополнение 2026-12-02 — системные advisories и атрибуция Core

| Участок | Проверка и состояние |
| --- | --- |
| Debian API и PostgreSQL | Сопоставлены 103 и 157 записей с пакетными списками из точных OCI и статическим графом ELF штатного запуска. У 82 записей API и 68 PostgreSQL отсутствует пересечение с проверенным графом. В этом графе к объектам затронутых пакетов относятся 21 запись API и 89 PostgreSQL. Связь с пакетом даёт приоритет предметной оценке применимости. [Поимённая матрица](../../../../.cache/messagebox-v4/MB4-009/core-final-inputs.nOi3tnA5/core-system-reachability.json) |
| CVE-2026-120666 | Проверены шесть вызовов AES в точном OCI API, каждый использует AES-GCM. В pgcrypto PostgreSQL 18.7 таблица AES содержит CBC, CFB и ECB. Проверенные источники TLS сервера и libpq 19 не используют AES-SIV. Зафиксирован результат для перечисленных путей штатного профиля. [Пути вызова](../../../../.cache/messagebox-v4/MB4-009/core-final-inputs.nOi3tnA5/core-openssl-aes-siv-scope.json) |
| Исправленные пины | Для Web сохранены пять подписанных Alpine APK BusyBox 1.37.0-r32 и OpenSSL 3.5.10-r0, плюс исходный архив OpenSSL 3.5.10. Node 26.13.1 и опубликованный 26.14.0 включают OpenSSL 3.5.9. Проверенный Debian tracker ещё показывает OpenSSL в стабильной ветке уязвимым для CVE-2026-120666. Подготовленные артефакты Web относятся к сборке принимающего этапа. [Подписанные APK](../../../../.cache/messagebox-v4/MB4-009/d09-source-inputs-20261202.T42IbuB1/core-web-apk-candidates.json) · [Выпуски поставщиков](../../../../.cache/messagebox-v4/MB4-009/core-final-inputs.nOi3tnA5/vendor-release-checks.json) |
| Уведомления Core | Повторено подтверждение MIT для alpine-release 3.24.4-r0 и alpine-keys 2.6-r0 по официальным x86_64 страницам и точным ревизиям. Оба пакета указывают сопровождающего Natanael Copa. Источники не содержат отдельного подтверждения правообладателя для данных ревизий. Добавлен BSD-текст nginx/pkg-oss 1.30.8-1 из точного тега. Для выбранного x86_64 официальный рецепт использует подписанный APK. Полный pkg-oss относится к ветке сборки исходников. [Воспроизводимое дополнение](../../../../.cache/messagebox-v4/MB4-009/core-final-inputs.nOi3tnA5/core-license-provenance-supplement.tar.gz) |

**MB4-009 остаётся BLOCKED.** Для полного решения Core сохраняются итоговая оценка оставшихся системных замечаний по точным OCI и подтверждение атрибуции двух Alpine пакетов для поставки. Сборки принадлежат принимающим этапам. [Квитанция](../execution-run/results/MB4-009-core-system-scope-notices-20261202.json)


## Приёмка D09 для разработки · 3 декабря 2026

**MB4-009 DONE.** Для локального профиля V4 подтверждены точные версии, происхождение и неизменяемые входы. Перепроверены 126 ссылок квитанций Core, Telegram, MAX и WhatsApp. Frozen lockfile совпал с используемым в PROG, прошёл make check. [Итоговая квитанция](../execution-run/results/MB4-009-d09-local-development-done-20261203.json)

| Критерий | Результат |
| --- | --- |
| Core | Зафиксированы точные Node 26.13.1, Nginx 1.30.8 Alpine slim и PostgreSQL 18.7 для linux/amd64, состояние системных замечаний и подписанные входы исправлений Web. |
| npm | ws 8.23.0 в API catalog и jsdom override. Сверена воспроизводимая генерация pnpm lockfile и frozen-проверка. |
| Провайдеры | Подтверждены статические материалы Telegram, источники и медиа-кандидаты MAX, публичный идентичный вход WhatsApp MLOW. |
| Передача | MB4-102 и MB4-110 выполняют сборки и проверку поведения. MB4-096 и MB4-099 ведут оценку системных advisories точного выпускного кандидата и атрибуцию Alpine. |

Утверждение относится к выбору для разработки. Открытые замечания по выпуску сохранены в квитанции и матрице.
