FROM accepted
ARG SOURCE_DATE_EPOCH=0
COPY --chown=0:0 --chmod=0644 service.py outbound_delivery.py /app/

