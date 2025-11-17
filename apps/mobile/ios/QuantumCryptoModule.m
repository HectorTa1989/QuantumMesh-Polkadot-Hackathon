// apps/mobile/ios/QuantumCryptoModule.m

// Native iOS module for quantum cryptography

#import “QuantumCryptoModule.h”

#import <React/RCTLog.h>

#import <CommonCrypto/CommonCrypto.h>

#import “KyberObjC.h”

#import “DilithiumObjC.h”

@implementation QuantumCryptoModule

RCT_EXPORT_MODULE();

- (NSArray<NSString *> *)supportedEvents {

    return @[@”keyRotated”, @”encryptionComplete”, @”decryptionComplete”];

}

RCT_EXPORT_METHOD(initialize:(RCTPromiseResolveBlock)resolve

                  rejecter:(RCTPromiseRejectBlock)reject) {

    @try {

        // Initialize quantum crypto libraries

        [KyberObjC initialize];

        [DilithiumObjC initialize];

        resolve(@{@”status”: @”initialized”});

    } @catch (NSException *exception) {

        reject(@”init_failed”, exception.reason, nil);

    }

}

RCT_EXPORT_METHOD(generateKeyPair:(NSString *)algorithm

                  resolver:(RCTPromiseResolveBlock)resolve

                  rejecter:(RCTPromiseRejectBlock)reject) {

    @try {

        NSDictionary *keyPair;

        if ([algorithm isEqualToString:@”Kyber768”]) {

            keyPair = [KyberObjC generateKeyPair768];

        } else if ([algorithm isEqualToString:@”Dilithium3”]) {

            keyPair = [DilithiumObjC generateKeyPair3];

        } else {

            reject(@”invalid_algorithm”, @”Unsupported algorithm”, nil);

            return;

        }

        resolve(@{

            @”publicKey”: keyPair[@”publicKey”],

            @”privateKey”: keyPair[@”privateKey”]

        });

    } @catch (NSException *exception) {

        reject(@”keygen_failed”, exception.reason, nil);

    }

}

RCT_EXPORT_METHOD(encrypt:(NSDictionary *)params

                  resolver:(RCTPromiseResolveBlock)resolve

                  rejecter:(RCTPromiseRejectBlock)reject) {

    @try {

        NSString *plaintext = params[@”plaintext”];

        NSString *publicKey = params[@”publicKey”];

        NSString *nonce = params[@”nonce”];

        // Perform Kyber encapsulation

        NSDictionary *encapsulation = [KyberObjC encapsulate:publicKey];

        NSString *sharedSecret = encapsulation[@”sharedSecret”];

        NSString *encapsulatedKey = encapsulation[@”ciphertext”];

        // Use shared secret for symmetric encryption (AES-256-GCM)

        NSData *plaintextData = [plaintext dataUsingEncoding:NSUTF8StringEncoding];

        NSData *keyData = [[NSData alloc] initWithBase64EncodedString:sharedSecret options:0];

        NSData *nonceData = [[NSData alloc] initWithBase64EncodedString:nonce options:0];

        // Encrypt with AES-256-GCM

        NSMutableData *ciphertext = [NSMutableData dataWithLength:plaintextData.length + kCCBlockSizeAES128];

        NSMutableData *tag = [NSMutableData dataWithLength:16];

        size_t numBytesEncrypted = 0;

        CCCryptorStatus cryptStatus = CCCryptorGCMOneshotEncrypt(

            kCCAlgorithmAES,

            kCCKeySizeAES256,

            keyData.bytes, keyData.length,

            nonceData.bytes, nonceData.length,

            nil, 0,  // No additional authenticated data

            plaintextData.bytes, plaintextData.length,

            ciphertext.mutableBytes,

            tag.mutableBytes, tag.length

        );

        if (cryptStatus == kCCSuccess) {

            NSString *ciphertextBase64 = [[ciphertext subdataWithRange:NSMakeRange(0, plaintextData.length)] base64EncodedStringWithOptions:0];

            NSString *tagBase64 = [tag base64EncodedStringWithOptions:0];

            resolve(@{

                @”ciphertext”: [NSString stringWithFormat:@”%@.%@”, ciphertextBase64, tagBase64],

                @”encapsulatedKey”: encapsulatedKey

            });

            [self sendEventWithName:@”encryptionComplete” body:@{@”success”: @YES}];

        } else {

            reject(@”encryption_failed”, @”AES encryption failed”, nil);

        }

    } @catch (NSException *exception) {

        reject(@”encrypt_failed”, exception.reason, nil);

    }

}

RCT_EXPORT_METHOD(decrypt:(NSDictionary *)params

                  resolver:(RCTPromiseResolveBlock)resolve

                  rejecter:(RCTPromiseRejectBlock)reject) {

    @try {

        NSString *ciphertext = params[@”ciphertext”];

        NSString *encapsulatedKey = params[@”encapsulatedKey”];

        NSString *privateKey = params[@”privateKey”];

        NSString *nonce = params[@”nonce”];

        // Decapsulate to get shared secret

        NSString *sharedSecret = [KyberObjC decapsulate:encapsulatedKey withPrivateKey:privateKey];

        // Split ciphertext and tag

        NSArray *parts = [ciphertext componentsSeparatedByString:@”.”];

        if (parts.count != 2) {

            reject(@”invalid_ciphertext”, @”Invalid ciphertext format”, nil);

            return;

        }

        NSData *ciphertextData = [[NSData alloc] initWithBase64EncodedString:parts[0] options:0];

        NSData *tagData = [[NSData alloc] initWithBase64EncodedString:parts[1] options:0];

        NSData *keyData = [[NSData alloc] initWithBase64EncodedString:sharedSecret options:0];

        NSData *nonceData = [[NSData alloc] initWithBase64EncodedString:nonce options:0];

        // Decrypt with AES-256-GCM

        NSMutableData *plaintext = [NSMutableData dataWithLength:ciphertextData.length];

        CCCryptorStatus cryptStatus = CCCryptorGCMOneshotDecrypt(

            kCCAlgorithmAES,

            kCCKeySizeAES256,

            keyData.bytes, keyData.length,

            nonceData.bytes, nonceData.length,

            nil, 0,  // No additional authenticated data

            ciphertextData.bytes, ciphertextData.length,

            plaintext.mutableBytes,

            tagData.bytes, tagData.length

        );

        if (cryptStatus == kCCSuccess) {

            NSString *plaintextString = [[NSString alloc] initWithData:plaintext encoding:NSUTF8StringEncoding];

            resolve(plaintextString);

            [self sendEventWithName:@”decryptionComplete” body:@{@”success”: @YES}];

        } else {

            reject(@”decryption_failed”, @”AES decryption failed or authentication failed”, nil);

        }

    } @catch (NSException *exception) {

        reject(@”decrypt_failed”, exception.reason, nil);

    }

}

RCT_EXPORT_METHOD(sign:(NSDictionary *)params

                  resolver:(RCTPromiseResolveBlock)resolve

                  rejecter:(RCTPromiseRejectBlock)reject) {

    @try {

        NSString *message = params[@”message”];

        NSString *privateKey = params[@”privateKey”];

        NSString *signature = [DilithiumObjC sign:message withPrivateKey:privateKey];

        resolve(signature);

    } @catch (NSException *exception) {

        reject(@”sign_failed”, exception.reason, nil);

    }

}

RCT_EXPORT_METHOD(verify:(NSDictionary *)params

                  resolver:(RCTPromiseResolveBlock)resolve

                  rejecter:(RCTPromiseRejectBlock)reject) {

    @try {

        NSString *message = params[@”message”];

        NSString *signature = params[@”signature”];

        NSString *publicKey = params[@”publicKey”];

        BOOL isValid = [DilithiumObjC verify:signature 

                                   forMessage:message 

                                 withPublicKey:publicKey];

        resolve(@(isValid));

    } @catch (NSException *exception) {

        reject(@”verify_failed”, exception.reason, nil);

    }

}

RCT_EXPORT_METHOD(hash:(NSString *)input

                  resolver:(RCTPromiseResolveBlock)resolve

                  rejecter:(RCTPromiseRejectBlock)reject) {

    @try {

        NSData *inputData = [input dataUsingEncoding:NSUTF8StringEncoding];

        uint8_t digest[CC_SHA256_DIGEST_LENGTH];

        CC_SHA256(inputData.bytes, (CC_LONG)inputData.length, digest);

        NSMutableString *hash = [NSMutableString stringWithCapacity:CC_SHA256_DIGEST_LENGTH * 2];

        for (int i = 0; i < CC_SHA256_DIGEST_LENGTH; i++) {

            [hash appendFormat:@”%02x”, digest[i]];

        }

        resolve(hash);

    } @catch (NSException *exception) {

        reject(@”hash_failed”, exception.reason, nil);

    }

}

@end