FROM ghcr.io/home-assistant/base:3.24

RUN apk add --no-cache python3 py3-yaml git

COPY app /app
COPY run.sh /run.sh
RUN sed -i 's/\r$//' /run.sh && chmod a+x /run.sh

CMD ["/run.sh"]
