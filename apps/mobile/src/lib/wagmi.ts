// apps/mobile/src/lib/wagmi.ts

// Web3 configuration for React Native

import ‘@walletconnect/react-native-compat’;

import { 

  createConfig, 

  configureChains,

  createClient,

} from ‘wagmi’;

import { 

  mainnet, 

  polygon, 

  arbitrum, 

  optimism,

  avalanche,

  bsc,

} from ‘wagmi/chains’;

import { WalletConnectConnector } from ‘@wagmi/core/connectors/walletConnect’;

import { InjectedConnector } from ‘@wagmi/core/connectors/injected’;

import { publicProvider } from ‘wagmi/providers/public’;

import { alchemyProvider } from ‘wagmi/providers/alchemy’;

import AsyncStorage from ‘@react-native-async-storage/async-storage’;

// Configure chains

const { chains, publicClient, webSocketPublicClient } = configureChains(

  [mainnet, polygon, arbitrum, optimism, avalanche, bsc],

  [

    alchemyProvider({ apiKey: process.env.ALCHEMY_API_KEY! }),

    publicProvider(),

  ]

);

// WalletConnect configuration

const walletConnectConnector = new WalletConnectConnector({

  chains,

  options: {

    projectId: process.env.WALLETCONNECT_PROJECT_ID!,

    metadata: {

      name: ‘QuantumMesh’,

      description: ‘Quantum-Resistant Communication’,

      url: ‘https://quantummesh.network’,

      icons: [’https://quantummesh.network/icon.png’],

    },

    storage: {

      getItem: async (key) => {

        const value = await AsyncStorage.getItem(key);

        return value ? JSON.parse(value) : undefined;

      },

      setItem: async (key, value) => {

        await AsyncStorage.setItem(key, JSON.stringify(value));

      },

      removeItem: async (key) => {

        await AsyncStorage.removeItem(key);

      },

    },

  },

});

// Create wagmi config

export const wagmiConfig = createConfig({

  autoConnect: true,

  connectors: [

    walletConnectConnector,

    new InjectedConnector({

      chains,

      options: {

        name: ‘QuantumMesh Wallet’,

      },

    }),

  ],

  publicClient,

  webSocketPublicClient,

});