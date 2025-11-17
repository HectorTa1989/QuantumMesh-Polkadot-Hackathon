// apps/mobile/src/App.tsx

// Main React Native application component

import React, { useEffect } from ‘react’;

import {

  SafeAreaProvider,

  initialWindowMetrics,

} from ‘react-native-safe-area-context’;

import { NavigationContainer } from ‘@react-navigation/native’;

import { ApolloProvider } from ‘@apollo/client’;

import { WagmiConfig } from ‘wagmi’;

import { GestureHandlerRootView } from ‘react-native-gesture-handler’;

import SplashScreen from ‘react-native-splash-screen’;

import { enableScreens } from ‘react-native-screens’;

import messaging from ‘@react-native-firebase/messaging’;

import { apolloClient } from ‘./lib/apollo’;

import { wagmiConfig } from ‘./lib/wagmi’;

import { RootNavigator } from ‘./navigation/RootNavigator’;

import { AuthProvider } from ‘./providers/AuthProvider’;

import { QuantumProvider } from ‘./providers/QuantumProvider’;

import { NotificationProvider } from ‘./providers/NotificationProvider’;

import { ThemeProvider } from ‘./providers/ThemeProvider’;

import { BiometricAuth } from ‘./services/biometric’;

import { setupNotifications } from ‘./services/notifications’;

import { QuantumCrypto } from ‘./services/quantum-crypto’;

enableScreens();

export default function App() {

  useEffect(() => {

    // Initialize app

    initializeApp();

  }, []);

  const initializeApp = async () => {

    try {

      // Setup push notifications

      await setupNotifications();

      // Initialize quantum crypto

      await QuantumCrypto.initialize();

      // Request notification permissions

      await messaging().requestPermission();

      // Setup biometric authentication

      await BiometricAuth.setup();

      // Hide splash screen

      SplashScreen.hide();

    } catch (error) {

      console.error(’Failed to initialize app:’, error);

    }

  };

  return (

    <GestureHandlerRootView style={{ flex: 1 }}>

      <SafeAreaProvider initialMetrics={initialWindowMetrics}>

        <WagmiConfig config={wagmiConfig}>

          <ApolloProvider client={apolloClient}>

            <ThemeProvider>

              <AuthProvider>

                <QuantumProvider>

                  <NotificationProvider>

                    <NavigationContainer>

                      <RootNavigator />

                    </NavigationContainer>

                  </NotificationProvider>

                </QuantumProvider>

              </AuthProvider>

            </ThemeProvider>

          </ApolloProvider>

        </WagmiConfig>

      </SafeAreaProvider>

    </GestureHandlerRootView>

  );

}