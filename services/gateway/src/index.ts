// services/gateway/src/index.ts

// GraphQL API Gateway with Apollo Server

import { ApolloServer } from ‘@apollo/server’;

import { expressMiddleware } from ‘@apollo/server/express4’;

import { ApolloServerPluginDrainHttpServer } from ‘@apollo/server/plugin/drainHttpServer’;

import express from ‘express’;

import http from ‘http’;

import cors from ‘cors’;

import bodyParser from ‘body-parser’;

import { WebSocketServer } from ‘ws’;

import { useServer } from ‘graphql-ws/lib/use/ws’;

import { makeExecutableSchema } from ‘@graphql-tools/schema’;

import { PubSub } from ‘graphql-subscriptions’;

import { RateLimiterRedis } from ‘rate-limiter-flexible’;

import Redis from ‘ioredis’;

import jwt from ‘jsonwebtoken’;

import { v4 as uuidv4 } from ‘uuid’;

import { ethers } from ‘ethers’;

const redis = new Redis({

  host: process.env.REDIS_HOST || ‘localhost’,

  port: parseInt(process.env.REDIS_PORT || ‘6379’),

});

const pubsub = new PubSub();

// Rate limiter

const rateLimiter = new RateLimiterRedis({

  storeClient: redis,

  keyPrefix: ‘ratelimit’,

  points: 100,

  duration: 60,

});

// Type definitions

const typeDefs = `#graphql

  scalar DateTime

  scalar JSON

  type User {

    id: ID!

    address: String!

    publicKey: String!

    username: String

    avatar: String

    createdAt: DateTime!

    lastSeen: DateTime

    isPremium: Boolean!

  }

  type Message {

    id: ID!

    sender: User!

    recipient: User

    content: String!

    encrypted: Boolean!

    timestamp: DateTime!

    signature: String!

    status: MessageStatus!

    reactions: [Reaction!]

    threadId: String

  }

  type Channel {

    id: ID!

    name: String!

    description: String

    members: [User!]!

    admins: [User!]!

    isPublic: Boolean!

    isQuantumSecure: Boolean!

    createdAt: DateTime!

  }

  type Reaction {

    emoji: String!

    user: User!

    timestamp: DateTime!

  }

  enum MessageStatus {

    PENDING

    SENT

    DELIVERED

    READ

    FAILED

  }

  type Call {

    id: ID!

    participants: [User!]!

    type: CallType!

    startTime: DateTime!

    endTime: DateTime

    isQuantumSecure: Boolean!

  }

  enum CallType {

    VOICE

    VIDEO

    SCREEN_SHARE

  }

  type File {

    id: ID!

    name: String!

    size: Int!

    mimeType: String!

    ipfsHash: String!

    encryptionKey: String

    uploader: User!

    uploadedAt: DateTime!

  }

  type PeerNode {

    id: ID!

    peerId: String!

    address: String!

    status: NodeStatus!

    reputation: Int!

    stakedAmount: String!

    earnings: String!

  }

  enum NodeStatus {

    ONLINE

    OFFLINE

    SYNCING

  }

  type Subscription {

    messageReceived(channelId: ID): Message!

    userStatusChanged(userId: ID!): User!

    callStarted(userId: ID!): Call!

    nodeStatusChanged: PeerNode!

  }

  type Query {

    # User queries

    me: User

    user(id: ID!): User

    userByAddress(address: String!): User

    searchUsers(query: String!): [User!]!

    # Message queries

    messages(channelId: ID, userId: ID, limit: Int = 50, offset: Int = 0): [Message!]!

    message(id: ID!): Message

    # Channel queries

    channels(userId: ID): [Channel!]!

    channel(id: ID!): Channel

    publicChannels: [Channel!]!

    # File queries

    files(userId: ID, limit: Int = 20): [File!]!

    file(id: ID!): File

    # Network queries

    networkStatus: NetworkStatus!

    peerNodes: [PeerNode!]!

    nodeMetrics(nodeId: ID!): NodeMetrics!

  }

  type Mutation {

    # Auth mutations

    authenticate(address: String!, signature: String!): AuthPayload!

    refreshToken(token: String!): AuthPayload!

    # User mutations

    updateProfile(username: String, avatar: String): User!

    updatePublicKey(publicKey: String!): User!

    # Message mutations

    sendMessage(input: SendMessageInput!): Message!

    editMessage(id: ID!, content: String!): Message!

    deleteMessage(id: ID!): Boolean!

    addReaction(messageId: ID!, emoji: String!): Message!

    # Channel mutations

    createChannel(input: CreateChannelInput!): Channel!

    joinChannel(channelId: ID!): Channel!

    leaveChannel(channelId: ID!): Boolean!

    inviteToChannel(channelId: ID!, userId: ID!): Boolean!

    # Call mutations

    startCall(participantIds: [ID!]!, type: CallType!): Call!

    endCall(callId: ID!): Call!

    joinCall(callId: ID!): Call!

    # File mutations

    uploadFile(input: UploadFileInput!): File!

    deleteFile(id: ID!): Boolean!

    # Network mutations

    registerNode(input: RegisterNodeInput!): PeerNode!

    stakeTokens(nodeId: ID!, amount: String!): PeerNode!

    claimRewards(nodeId: ID!): String!

  }

  input SendMessageInput {

    recipientId: ID

    channelId: ID

    content: String!

    encrypted: Boolean!

    encryptionKey: String

    threadId: String

  }

  input CreateChannelInput {

    name: String!

    description: String

    isPublic: Boolean!

    isQuantumSecure: Boolean!

    memberIds: [ID!]

  }

  input UploadFileInput {

    name: String!

    size: Int!

    mimeType: String!

    ipfsHash: String!

    encryptionKey: String

  }

  input RegisterNodeInput {

    peerId: String!

    address: String!

    stakeAmount: String!

  }

  type AuthPayload {

    token: String!

    refreshToken: String!

    user: User!

  }

  type NetworkStatus {

    nodeCount: Int!

    messageCount: Int!

    activeUsers: Int!

    networkHealth: Float!

    averageLatency: Float!

  }

  type NodeMetrics {

    messagesRelayed: Int!

    bandwidthUsed: Int!

    uptime: Float!

    earnings: String!

    reputation: Int!

  }

`;

// Resolvers

const resolvers = {

  Query: {

    me: async (_: any, __: any, context: any) => {

      if (!context.user) throw new Error(’Not authenticated’);

      return context.user;

    },

    messages: async (_: any, { channelId, userId, limit, offset }: any) => {

      // Fetch messages from database

      const messages = await fetchMessages({ channelId, userId, limit, offset });

      return messages;

    },

    channels: async (_: any, { userId }: any) => {

      const channels = await fetchUserChannels(userId);

      return channels;

    },

    networkStatus: async () => {

      const status = await getNetworkStatus();

      return status;

    },

  },

  Mutation: {

    authenticate: async (_: any, { address, signature }: any) => {

      // Verify signature

      const message = `Sign in to QuantumMesh: ${Date.now()}`;

      const recoveredAddress = ethers.verifyMessage(message, signature);

      if (recoveredAddress.toLowerCase() !== address.toLowerCase()) {

        throw new Error(’Invalid signature’);

      }

      // Get or create user

      let user = await getUserByAddress(address);

      if (!user) {

        user = await createUser({ address });

      }

      // Generate tokens

      const token = jwt.sign(

        { userId: user.id, address },

        process.env.JWT_SECRET!,

        { expiresIn: ‘1h’ }

      );

      const refreshToken = jwt.sign(

        { userId: user.id, address },

        process.env.JWT_REFRESH_SECRET!,

        { expiresIn: ‘7d’ }

      );

      return { token, refreshToken, user };

    },

    sendMessage: async (_: any, { input }: any, context: any) => {

      if (!context.user) throw new Error(’Not authenticated’);

      // Rate limiting

      try {

        await rateLimiter.consume(context.user.id);

      } catch {

        throw new Error(’Rate limit exceeded’);

      }

      const message = {

        id: uuidv4(),

        senderId: context.user.id,

        ...input,

        timestamp: new Date(),

        status: ‘PENDING’,

      };

      // Save to database

      const savedMessage = await saveMessage(message);

      // Publish to subscribers

      pubsub.publish(’MESSAGE_RECEIVED’, { 

        messageReceived: savedMessage 

      });

      // Send to P2P network

      await sendToP2PNetwork(savedMessage);

      return savedMessage;

    },

    createChannel: async (_: any, { input }: any, context: any) => {

      if (!context.user) throw new Error(’Not authenticated’);

      const channel = {

        id: uuidv4(),

        ...input,

        admins: [context.user.id],

        members: [context.user.id, ...(input.memberIds || [])],

        createdAt: new Date(),

      };

      const savedChannel = await saveChannel(channel);

      return savedChannel;

    },

  },

  Subscription: {

    messageReceived: {

      subscribe: () => pubsub.asyncIterator([’MESSAGE_RECEIVED’]),

    },

    userStatusChanged: {

      subscribe: () => pubsub.asyncIterator([’USER_STATUS_CHANGED’]),

    },

  },

};

// Helper functions (stubs - implement with actual database)

async function fetchMessages(params: any) {

  return [];

}

async function fetchUserChannels(userId: string) {

  return [];

}

async function getNetworkStatus() {

  return {

    nodeCount: 100,

    messageCount: 10000,

    activeUsers: 500,

    networkHealth: 0.98,

    averageLatency: 87,

  };

}

async function getUserByAddress(address: string) {

  return null;

}

async function createUser(data: any) {

  return { id: uuidv4(), ...data, createdAt: new Date() };

}

async function saveMessage(message: any) {

  return message;

}

async function saveChannel(channel: any) {

  return channel;

}

async function sendToP2PNetwork(message: any) {

  console.log(’Sending to P2P network:’, message);

}

// Server setup

async function startServer() {

  const app = express();

  const httpServer = http.createServer(app);

  const schema = makeExecutableSchema({ typeDefs, resolvers });

  // WebSocket server for subscriptions

  const wsServer = new WebSocketServer({

    server: httpServer,

    path: ‘/graphql’,

  });

  const serverCleanup = useServer({ schema }, wsServer);

  const server = new ApolloServer({

    schema,

    plugins: [

      ApolloServerPluginDrainHttpServer({ httpServer }),

      {

        async serverWillStart() {

          return {

            async drainServer() {

              await serverCleanup.dispose();

            },

          };

        },

      },

    ],

  });

  await server.start();

  app.use(

    ‘/graphql’,

    cors(),

    bodyParser.json(),

    expressMiddleware(server, {

      context: async ({ req }) => {

        const token = req.headers.authorization?.replace(’Bearer ‘, ‘’);

        if (token) {

          try {

            const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;

            const user = await getUserByAddress(decoded.address);

            return { user };

          } catch (error) {

            console.error(’Invalid token:’, error);

          }

        }

        return {};

      },

    })

  );

  const PORT = process.env.PORT || 4000;

  httpServer.listen(PORT, () => {

    console.log(`🚀 Server ready at http://localhost:${PORT}/graphql`);

    console.log(`🔌 WebSocket ready at ws://localhost:${PORT}/graphql`);

  });

}

startServer().catch(console.error);