# Range server: accounts, each person's Range data, and the Range app. No dependencies beyond Node.
FROM node:22-slim

WORKDIR /app
COPY server/package.json server/
COPY server/src server/src
# the built app (python3 build/build.py writes site/)
COPY site site

ENV NODE_ENV=production PORT=8080 RANGE_DB=/data/range.db RANGE_SITE=/app/site
RUN mkdir -p /data && chown node /data
VOLUME /data
USER node
EXPOSE 8080
CMD ["node", "--disable-warning=ExperimentalWarning", "server/src/index.js"]
