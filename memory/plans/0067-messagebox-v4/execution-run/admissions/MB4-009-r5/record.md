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
