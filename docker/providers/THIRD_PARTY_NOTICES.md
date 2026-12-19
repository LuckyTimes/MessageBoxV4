# MessageBox provider runtime notices

The local development images target Linux x86-64. The accompanying input manifests identify each archive, module and source file by SHA-256. The connector baseline is MessageBox V3 commit `c5148946340d06c9549ea3a539daab723c88fad5`. These packaging decisions follow [D09](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-009-d09-local-development-done-20261203.json).

## Telegram

CPython 3.12.12 uses the Debian Bookworm slim image. Telethon 1.45.0 (MIT), PyTgCalls 3.0.0 (LGPL) and NTgCalls 3.0.7 provide the Telegram client and native calls. The NTgCalls wheel is built from commit `6cbf3c5404e00f72dcefb85c6b8fb856f7078557`. Its SHA-256 is `3942a1b0215a55e6d45436c561291be742661f28e1bc8f2d5494d9eab6b2866d`. The admitted worker source uses the corresponding version guard.

The wheel includes the upstream LGPLv3 license and third-party notices for its static build, including FFmpeg 9.0.2, GLib 2.90.1 and WebRTC m157.8103.4.1. See `ntgcalls-3.0.7.dist-info/licenses/` in Python site-packages. Additional package notices are in `/usr/share/doc/messagebox-telegram/packages`. The matching static libraries and verified source revisions are identified in the [D09 Telegram inputs](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-009-tg-max-public-inputs-20261202.json).

## MAX

The CPython runtime contains maxapi-python 2.4.1, maxion 0.2.1, aiortc 1.15.0 and PyAV 17.1.0. PyAV ships FFmpeg shared libraries and a CycloneDX component inventory. Its license texts and SBOM are in the installed distribution. The corresponding source archives and publisher's build recipe are identified in the [D09 media inputs](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-009-tg-max-public-inputs-20261202.json).

The SRTP extension is built from pylibsrtp 1.1.0 and libSRTP 2.8.2 (BSD-3-Clause) with OpenSSL 3.5.10 (Apache-2.0). The build uses the wrapper's upstream algorithm selection and links the libraries into the extension. Cryptography 51.0.0 uses its separately packaged OpenSSL 4.1.1. PyOpenSSL is 26.5.1. Installed Python distributions carry their package licenses. The original connector notices are in `/app/notices` and the compiled SRTP and OpenSSL texts are in `/usr/share/doc/messagebox-max`. Debian package copyright files are under `/usr/share/doc`.

## WhatsApp

Go 1.26.5 builds HyperMeow revision `90f9e4ec2c88ddc8dda3de40bf1344cf027cbf9a` (MPL-2.0) with the admitted local meowcaller fork based on `c48c3e2a243c672c942cbf0c941d14161720d540` (MIT). The MLOW tables match the three public assets in wacore 0.8.0, commit `f326af669b36263a23ecbf682ab64580098b1faa`. The public crate SHA-256 is `3b3e660440a7714e2756327775bf5bb74ba11d865c0f1a8cb26f7ebc99b573ad`. Its MIT license and the fork's provenance are included alongside the Go module and CA notices under `/usr/share/doc/messagebox-whatsapp`. [D09 MLOW provenance](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-009-public-mlow-core-inputs-20261202.json)

Release qualification and delivery of the matching source and license bundles for the actual distributed images belong to MB4-096 and MB4-099.
