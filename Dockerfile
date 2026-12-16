# Official Apify base image with Node.js 22 (global fetch included).
FROM apify/actor-node:22

COPY package*.json ./

# Install production dependencies only. The actor has a single runtime
# dependency (apify) and uses Node's built-in test runner for development.
RUN npm --quiet set progress=false \
    && npm install --omit=dev --omit=optional \
    && echo "Installed NPM packages:" \
    && (npm list --omit=dev --all || true) \
    && echo "Node.js version:" \
    && node --version

COPY . ./

CMD npm start --silent
