#!/bin/bash

# scripts/deploy.sh

# Automated deployment script for QuantumMesh

set -e

echo “🚀 Starting QuantumMesh deployment...”

# Colors for output

RED=’\033[0;31m’

GREEN=’\033[0;32m’

YELLOW=’\033[1;33m’

NC=’\033[0m’ # No Color

# Check environment

if [ “$1” != “production” ] && [ “$1” != “staging” ]; then

    echo -e “${RED}Error: Please specify environment (production or staging)${NC}”

    exit 1

fi

ENV=$1

echo -e “${YELLOW}Deploying to $ENV environment...${NC}”

# Load environment variables

if [ -f “.env.$ENV” ]; then

    export $(cat .env.$ENV | xargs)

fi

# Run tests

echo -e “${YELLOW}Running tests...${NC}”

npm test

cargo test --all

# Build applications

echo -e “${YELLOW}Building applications...${NC}”

npm run build

# Build Docker images

echo -e “${YELLOW}Building Docker images...${NC}”

docker build -t quantummesh/gateway:latest ./services/gateway

docker build -t quantummesh/p2p-node:latest ./services/p2p-node

docker build -t quantummesh/substrate:latest ./substrate

# Deploy to Fly.io

echo -e “${YELLOW}Deploying backend to Fly.io...${NC}”

cd services/gateway && flyctl deploy --remote-only

cd ../webrtc && flyctl deploy --remote-only --app quantummesh-webrtc

cd ../..

# Deploy to Netlify

echo -e “${YELLOW}Deploying frontend to Netlify...${NC}”

cd apps/web && netlify deploy --prod

cd ../..

# Update database migrations

echo -e “${YELLOW}Running database migrations...${NC}”

npm run db:migrate

# Verify deployment

echo -e “${YELLOW}Verifying deployment...${NC}”

curl -f https://quantummesh-api.fly.dev/health || exit 1

curl -f https://quantummesh.network || exit 1

# Send notification

if [ “$ENV” == “production” ]; then

    curl -X POST https://hooks.slack.com/services/YOUR/SLACK/WEBHOOK \

        -H ‘Content-Type: application/json’ \

        -d “{\”text\”:\”✅ QuantumMesh deployed to production successfully!\”}”

fi

echo -e “${GREEN}✅ Deployment complete!${NC}”

echo -e “Frontend: https://quantummesh.network”

echo -e “API: https://quantummesh-api.fly.dev”

echo -e “Docs: https://docs.quantummesh.network”