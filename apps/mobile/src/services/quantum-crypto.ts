// apps/mobile/src/services/quantum-crypto.ts

// Quantum cryptography service for React Native

import { NativeModules, NativeEventEmitter } from ‘react-native’;

import EncryptedStorage from ‘react-native-encrypted-storage’;

import { randomBytes } from ‘react-native-crypto’;

import RNFS from ‘react-native-fs’;

const { QuantumCryptoModule } = NativeModules;

const quantumEmitter = new NativeEventEmitter(QuantumCryptoModule);

export interface QuantumKeyPair {

  publicKey: string;

  privateKey: string;

  algorithm: ‘Kyber768’ | ‘Dilithium3’;

  createdAt: number;

  fingerprint: string;

}

export interface EncryptedMessage {

  ciphertext: string;

  encapsulatedKey: string;

  nonce: string;

  signature: string;

  algorithm: string;

}

class QuantumCryptoService {

  private keyPair: QuantumKeyPair | null = null;

  private isInitialized = false;

  private readonly STORAGE_KEY = ‘quantum_keypair’;

  private readonly KEY_ROTATION_INTERVAL = 24 * 60 * 60 * 1000; // 24 hours

  async initialize(): Promise<void> {

    if (this.isInitialized) return;

    try {

      // Load native quantum crypto library

      await QuantumCryptoModule.initialize();

      // Load or generate key pair

      await this.loadOrGenerateKeyPair();

      // Setup key rotation

      this.setupKeyRotation();

      this.isInitialized = true;

    } catch (error) {

      console.error(’Failed to initialize quantum crypto:’, error);

      throw error;

    }

  }

  private async loadOrGenerateKeyPair(): Promise<void> {

    try {

      // Try to load existing key pair

      const storedKeyPair = await EncryptedStorage.getItem(this.STORAGE_KEY);

      if (storedKeyPair) {

        this.keyPair = JSON.parse(storedKeyPair);

        // Check if key needs rotation

        if (this.shouldRotateKey()) {

          await this.rotateKeyPair();

        }

      } else {

        // Generate new key pair

        await this.generateKeyPair();

      }

    } catch (error) {

      console.error(’Failed to load key pair:’, error);

      await this.generateKeyPair();

    }

  }

  private shouldRotateKey(): boolean {

    if (!this.keyPair) return true;

    const age = Date.now() - this.keyPair.createdAt;

    return age > this.KEY_ROTATION_INTERVAL;

  }

  private setupKeyRotation(): void {

    setInterval(async () => {

      if (this.shouldRotateKey()) {

        await this.rotateKeyPair();

      }

    }, 60 * 60 * 1000); // Check every hour

  }

  async generateKeyPair(): Promise<QuantumKeyPair> {

    try {

      const result = await QuantumCryptoModule.generateKeyPair(’Kyber768’);

      const keyPair: QuantumKeyPair = {

        publicKey: result.publicKey,

        privateKey: result.privateKey,

        algorithm: ‘Kyber768’,

        createdAt: Date.now(),

        fingerprint: await this.generateFingerprint(result.publicKey),

      };

      this.keyPair = keyPair;

      // Store securely

      await EncryptedStorage.setItem(

        this.STORAGE_KEY,

        JSON.stringify(keyPair)

      );

      return keyPair;

    } catch (error) {

      console.error(’Failed to generate key pair:’, error);

      throw error;

    }

  }

  async rotateKeyPair(): Promise<void> {

    const oldKeyPair = this.keyPair;

    const newKeyPair = await this.generateKeyPair();

    // Notify about key rotation

    quantumEmitter.emit(’keyRotated’, {

      oldFingerprint: oldKeyPair?.fingerprint,

      newFingerprint: newKeyPair.fingerprint,

    });

  }

  async encrypt(

    plaintext: string,

    recipientPublicKey?: string

  ): Promise<EncryptedMessage> {

    if (!this.keyPair) {

      throw new Error(’Quantum crypto not initialized’);

    }

    try {

      const publicKey = recipientPublicKey || this.keyPair.publicKey;

      const nonce = randomBytes(24).toString(’base64’);

      // Quantum-resistant encryption

      const encrypted = await QuantumCryptoModule.encrypt({

        plaintext,

        publicKey,

        nonce,

      });

      // Sign the message

      const signature = await QuantumCryptoModule.sign({

        message: encrypted.ciphertext,

        privateKey: this.keyPair.privateKey,

      });

      return {

        ciphertext: encrypted.ciphertext,

        encapsulatedKey: encrypted.encapsulatedKey,

        nonce,

        signature,

        algorithm: this.keyPair.algorithm,

      };

    } catch (error) {

      console.error(’Encryption failed:’, error);

      throw error;

    }

  }

  async decrypt(encryptedMessage: EncryptedMessage): Promise<string> {

    if (!this.keyPair) {

      throw new Error(’Quantum crypto not initialized’);

    }

    try {

      // Verify signature first

      const isValid = await QuantumCryptoModule.verify({

        message: encryptedMessage.ciphertext,

        signature: encryptedMessage.signature,

        publicKey: this.keyPair.publicKey,

      });

      if (!isValid) {

        throw new Error(’Invalid signature’);

      }

      // Decrypt the message

      const plaintext = await QuantumCryptoModule.decrypt({

        ciphertext: encryptedMessage.ciphertext,

        encapsulatedKey: encryptedMessage.encapsulatedKey,

        privateKey: this.keyPair.privateKey,

        nonce: encryptedMessage.nonce,

      });

      return plaintext;

    } catch (error) {

      console.error(’Decryption failed:’, error);

      throw error;

    }

  }

  async encryptFile(filePath: string): Promise<string> {

    try {

      const fileContent = await RNFS.readFile(filePath, ‘base64’);

      const encrypted = await this.encrypt(fileContent);

      const encryptedPath = `${RNFS.DocumentDirectoryPath}/encrypted_${Date.now()}.qm`;

      await RNFS.writeFile(

        encryptedPath,

        JSON.stringify(encrypted),

        ‘utf8’

      );

      return encryptedPath;

    } catch (error) {

      console.error(’File encryption failed:’, error);

      throw error;

    }

  }

  async decryptFile(encryptedPath: string): Promise<string> {

    try {

      const encryptedContent = await RNFS.readFile(encryptedPath, ‘utf8’);

      const encrypted = JSON.parse(encryptedContent);

      const decrypted = await this.decrypt(encrypted);

      const decryptedPath = `${RNFS.DocumentDirectoryPath}/decrypted_${Date.now()}`;

      await RNFS.writeFile(decryptedPath, decrypted, ‘base64’);

      return decryptedPath;

    } catch (error) {

      console.error(’File decryption failed:’, error);

      throw error;

    }

  }

  private async generateFingerprint(publicKey: string): Promise<string> {

    const hash = await QuantumCryptoModule.hash(publicKey);

    return hash.substring(0, 16).toUpperCase();

  }

  getPublicKey(): string | null {

    return this.keyPair?.publicKey || null;

  }

  getFingerprint(): string | null {

    return this.keyPair?.fingerprint || null;

  }

  async exportKeyPair(): Promise<string> {

    if (!this.keyPair) {

      throw new Error(’No key pair available’);

    }

    return JSON.stringify(this.keyPair);

  }

  async importKeyPair(exportedKeyPair: string): Promise<void> {

    try {

      const keyPair = JSON.parse(exportedKeyPair);

      this.keyPair = keyPair;

      await EncryptedStorage.setItem(

        this.STORAGE_KEY,

        JSON.stringify(keyPair)

      );

    } catch (error) {

      console.error(’Failed to import key pair:’, error);

      throw error;

    }

  }

}

export const QuantumCrypto = new QuantumCryptoService();