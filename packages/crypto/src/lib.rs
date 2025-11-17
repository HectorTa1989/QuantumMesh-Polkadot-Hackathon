// packages/crypto/src/lib.rs

// Quantum-resistant cryptography implementation using liboqs

use oqs::{kem::Kem, sig::Sig};

use ring::aead::{Aad, LessSafeKey, Nonce, UnboundKey, AES_256_GCM};

use serde::{Deserialize, Serialize};

use std::error::Error;

use thiserror::Error;

#[derive(Error, Debug)]

pub enum CryptoError {

    #[error(”Key generation failed: {0}”)]

    KeyGenerationError(String),

    #[error(”Encryption failed: {0}”)]

    EncryptionError(String),

    #[error(”Decryption failed: {0}”)]

    DecryptionError(String),

    #[error(”Signature verification failed”)]

    SignatureVerificationError,

}

#[derive(Debug, Clone, Serialize, Deserialize)]

pub struct QuantumKeyPair {

    pub public_key: Vec<u8>,

    pub secret_key: Vec<u8>,

    pub algorithm: String,

}

#[derive(Debug, Clone, Serialize, Deserialize)]

pub struct EncryptedMessage {

    pub ciphertext: Vec<u8>,

    pub encapsulated_key: Vec<u8>,

    pub nonce: Vec<u8>,

    pub signature: Vec<u8>,

}

pub struct QuantumCrypto {

    kem: Kem,

    sig: Sig,

}

impl QuantumCrypto {

    pub fn new() -> Result<Self, Box<dyn Error>> {

        let kem = Kem::new(”Kyber768”)?;

        let sig = Sig::new(”Dilithium3”)?;

        Ok(Self { kem, sig })

    }

    pub fn generate_kem_keypair(&self) -> Result<QuantumKeyPair, CryptoError> {

        let (public_key, secret_key) = self.kem.keypair().map_err(|e| {

            CryptoError::KeyGenerationError(e.to_string())

        })?;

        Ok(QuantumKeyPair {

            public_key: public_key.into_vec(),

            secret_key: secret_key.into_vec(),

            algorithm: “Kyber768”.to_string(),

        })

    }

    pub fn generate_signing_keypair(&self) -> Result<QuantumKeyPair, CryptoError> {

        let (public_key, secret_key) = self.sig.keypair().map_err(|e| {

            CryptoError::KeyGenerationError(e.to_string())

        })?;

        Ok(QuantumKeyPair {

            public_key: public_key.into_vec(),

            secret_key: secret_key.into_vec(),

            algorithm: “Dilithium3”.to_string(),

        })

    }

    pub fn encrypt_message(

        &self,

        message: &[u8],

        recipient_public_key: &[u8],

        sender_signing_key: &[u8],

    ) -> Result<EncryptedMessage, CryptoError> {

        // Generate shared secret using Kyber

        let (ciphertext, shared_secret) = self.kem

            .encapsulate(recipient_public_key)

            .map_err(|e| CryptoError::EncryptionError(e.to_string()))?;

        // Use shared secret for AES encryption

        let key = &shared_secret.into_vec()[..32];

        let unbound_key = UnboundKey::new(&AES_256_GCM, key)

            .map_err(|e| CryptoError::EncryptionError(e.to_string()))?;

        let key = LessSafeKey::new(unbound_key);

        // Generate nonce

        let nonce_bytes = rand::random::<[u8; 12]>();

        let nonce = Nonce::assume_unique_for_key(nonce_bytes);

        // Encrypt message

        let mut encrypted = message.to_vec();

        key.seal_in_place_append_tag(nonce, Aad::empty(), &mut encrypted)

            .map_err(|e| CryptoError::EncryptionError(e.to_string()))?;

        // Sign the encrypted message

        let signature = self.sig

            .sign(&encrypted, sender_signing_key)

            .map_err(|e| CryptoError::EncryptionError(e.to_string()))?;

        Ok(EncryptedMessage {

            ciphertext: encrypted,

            encapsulated_key: ciphertext.into_vec(),

            nonce: nonce_bytes.to_vec(),

            signature: signature.into_vec(),

        })

    }

    pub fn decrypt_message(

        &self,

        encrypted_msg: &EncryptedMessage,

        recipient_secret_key: &[u8],

        sender_public_key: &[u8],

    ) -> Result<Vec<u8>, CryptoError> {

        // Verify signature

        self.sig

            .verify(&encrypted_msg.ciphertext, &encrypted_msg.signature, sender_public_key)

            .map_err(|_| CryptoError::SignatureVerificationError)?;

        // Decapsulate to get shared secret

        let shared_secret = self.kem

            .decapsulate(&encrypted_msg.encapsulated_key, recipient_secret_key)

            .map_err(|e| CryptoError::DecryptionError(e.to_string()))?;

        // Decrypt using AES

        let key = &shared_secret.into_vec()[..32];

        let unbound_key = UnboundKey::new(&AES_256_GCM, key)

            .map_err(|e| CryptoError::DecryptionError(e.to_string()))?;

        let key = LessSafeKey::new(unbound_key);

        let nonce = Nonce::assume_unique_for_key(

            encrypted_msg.nonce.as_slice().try_into()

                .map_err(|_| CryptoError::DecryptionError(”Invalid nonce”.to_string()))?

        );

        let mut decrypted = encrypted_msg.ciphertext.clone();

        key.open_in_place(nonce, Aad::empty(), &mut decrypted)

            .map_err(|e| CryptoError::DecryptionError(e.to_string()))?;

        // Remove tag

        let msg_len = decrypted.len() - AES_256_GCM.tag_len();

        decrypted.truncate(msg_len);

        Ok(decrypted)

    }

}

#[cfg(test)]

mod tests {

    use super::*;

    #[test]

    fn test_quantum_encryption() {

        let crypto = QuantumCrypto::new().unwrap();

        let alice_kem = crypto.generate_kem_keypair().unwrap();

        let alice_sig = crypto.generate_signing_keypair().unwrap();

        let message = b”Hello, Quantum World!”;

        let encrypted = crypto.encrypt_message(

            message,

            &alice_kem.public_key,

            &alice_sig.secret_key,

        ).unwrap();

        let decrypted = crypto.decrypt_message(

            &encrypted,

            &alice_kem.secret_key,

            &alice_sig.public_key,

        ).unwrap();

        assert_eq!(message.to_vec(), decrypted);

    }

}