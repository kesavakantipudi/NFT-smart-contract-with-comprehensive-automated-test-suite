FROM node:20-alpine

WORKDIR /app

# Install deps first for better cache
COPY package*.json ./
RUN npm install

# Copy project files
COPY . .

# Compile to fail fast if something is wrong
RUN npx hardhat compile

# Default command: run test suite
CMD ["npx", "hardhat", "test"]
