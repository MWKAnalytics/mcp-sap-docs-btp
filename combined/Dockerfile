FROM ghcr.io/mwkanalytics/mcp-sap-docs:semantic
COPY gw/server.js /gw/server.js
COPY start.sh /start.sh
ENV BACKEND_URL=http://127.0.0.1:3122
ENTRYPOINT []
CMD ["/bin/sh", "/start.sh"]
