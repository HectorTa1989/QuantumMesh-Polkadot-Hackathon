#!/bin/bash

# scripts/deploy-mobile.sh

# Deploy mobile apps to app stores

set -e

echo “🚀 Deploying QuantumMesh Mobile Apps...”

# Colors

GREEN=’\033[0;32m’

YELLOW=’\033[1;33m’

NC=’\033[0m’

# Check environment

if [ “$1” != “ios” ] && [ “$1” != “android” ] && [ “$1” != “both” ]; then

    echo “Usage: ./deploy-mobile.sh [ios|android|both]”

    exit 1

fi

# Build and deploy iOS

deploy_ios() {

    echo -e “${YELLOW}Building iOS app...${NC}”

    cd apps/mobile

    # Install dependencies

    npm ci

    cd ios && pod install && cd ..

    # Build release

    npx react-native build-ios --mode=Release

    # Upload to TestFlight

    xcrun altool --upload-app \

        --type ios \

        --file ios/build/QuantumMesh.ipa \

        --username $APPLE_USERNAME \

        --password $APPLE_APP_PASSWORD

    echo -e “${GREEN}✅ iOS app deployed to TestFlight${NC}”

    # Deploy OTA update via CodePush

    appcenter codepush release-react \

        -a quantummesh/ios \

        -d Production \

        --mandatory false \

        --target-binary-version “*”

}

# Build and deploy Android

deploy_android() {

    echo -e “${YELLOW}Building Android app...${NC}”

    cd apps/mobile

    # Clean and build

    cd android

    ./gradlew clean

    ./gradlew bundleRelease

    # Sign the bundle

    jarsigner -verbose \

        -sigalg SHA256withRSA \

        -digestalg SHA-256 \

        -keystore $ANDROID_KEYSTORE \

        -storepass $ANDROID_KEYSTORE_PASSWORD \

        app/build/outputs/bundle/release/app-release.aab \

        $ANDROID_KEY_ALIAS

    # Upload to Google Play

    fastlane supply \

        --aab app/build/outputs/bundle/release/app-release.aab \

        --track internal \

        --json_key $GOOGLE_PLAY_JSON_KEY

    cd ..

    echo -e “${GREEN}✅ Android app deployed to Google Play${NC}”

    # Deploy OTA update via CodePush

    appcenter codepush release-react \

        -a quantummesh/android \

        -d Production \

        --mandatory false \

        --target-binary-version “*”

}

# Deploy both platforms

if [ “$1” == “ios” ] || [ “$1” == “both” ]; then

    deploy_ios

fi

if [ “$1” == “android” ] || [ “$1” == “both” ]; then

    deploy_android

fi

echo -e “${GREEN}🎉 Mobile deployment complete!${NC}”

# Send deployment notification

curl -X POST $SLACK_WEBHOOK_URL \

    -H ‘Content-Type: application/json’ \

    -d ‘{

        “text”: “QuantumMesh Mobile Apps Deployed”,

        “attachments”: [{

            “color”: “good”,

            “fields”: [

                {”title”: “Platform”, “value”: “’$1’”, “short”: true},

                {”title”: “Version”, “value”: “’$(cat package.json | grep version | head -1 | awk -F: ‘{ print $2 }’ | sed ‘s/[”,]//g’)’”, “short”: true},

                {”title”: “Environment”, “value”: “Production”, “short”: true}

            ]

        }]

    }’