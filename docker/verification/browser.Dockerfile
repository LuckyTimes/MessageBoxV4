FROM node:26-trixie-slim@sha256:5adad64f9a1fca2d51972caa65983634c8a774eb300d72b20f7f2a0f60368072 AS node26
FROM mcr.microsoft.com/playwright:v1.64.1-noble@sha256:2f05f8a734509a7b3f26a912639488ee08f58a7b292d14d62271bcff9038768f
SHELL ["/bin/sh", "-c"]
COPY --from=node26 /usr/local/bin/node /opt/messagebox-node/bin/node
ENV MESSAGEBOX_NODE_BINARY=/opt/messagebox-node/bin/node \
    PATH=/opt/messagebox-node/bin:$PATH \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
    PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
RUN /opt/messagebox-node/bin/node -e 'if(process.version!=="v26.13.0"||process.platform!=="linux"||process.arch!=="x64")process.exit(1)' && ldd /opt/messagebox-node/bin/node
WORKDIR /workspace
ENTRYPOINT ["/bin/sh", "/workspace/docker/verification/messagebox-runners.sh"]
CMD ["image-probe"]
