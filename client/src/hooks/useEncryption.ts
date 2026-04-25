import { useRef, useState } from "react";
import {
  generateECDHKeyPair,
  exportPublicKeyJWK,
  completeKeyExchange,
  encryptMessage,
  decryptMessage,
  EncryptionContext,
  initializeEncryptionContext,
} from "../../../shared/crypto";

export interface UseEncryptionReturn {
  encryptionContext: EncryptionContext | null;
  isInitialized: boolean;
  isKeyExchangeComplete: boolean;
  error: string | null;
  initializeEncryption: () => Promise<void>;
  completeKeyExchangeWithParticipant: (otherPublicKeyJWK: JsonWebKey) => Promise<void>;
  encryptText: (message: string) => Promise<{ encrypted: string; iv: string }>;
  decryptText: (encrypted: string, iv: string) => Promise<string>;
  getPublicKeyJWK: () => Promise<JsonWebKey | null>;
}

/**
 * Hook for managing E2E encryption in a chat room
 * Handles ECDH key exchange and AES-GCM encryption/decryption
 */
export function useEncryption(): UseEncryptionReturn {
  const [encryptionContext, setEncryptionContext] = useState<EncryptionContext | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [isKeyExchangeComplete, setIsKeyExchangeComplete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const encryptionContextRef = useRef<EncryptionContext | null>(null);
  const publicKeyJWKRef = useRef<JsonWebKey | null>(null);

  const initializeEncryption = async () => {
    try {
      setError(null);
      const context = await initializeEncryptionContext();
      encryptionContextRef.current = context;
      setEncryptionContext(context);

      // Export and cache public key for sharing
      const publicKeyJWK = await exportPublicKeyJWK(context.myKeyPair.publicKey);
      publicKeyJWKRef.current = publicKeyJWK;

      setIsInitialized(true);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to initialize encryption";
      setError(message);
      console.error("Encryption initialization error:", err);
    }
  };

  const completeKeyExchangeWithParticipant = async (otherPublicKeyJWK: JsonWebKey) => {
    try {
      const context = encryptionContextRef.current;
      if (!context) {
        throw new Error("Encryption not initialized");
      }

      setError(null);
      await completeKeyExchange(context, otherPublicKeyJWK);
      setEncryptionContext({ ...context });
      setIsKeyExchangeComplete(true);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to complete key exchange";
      setError(message);
      console.error("Key exchange error:", err);
      throw err;
    }
  };

  const encryptText = async (message: string) => {
    try {
      const context = encryptionContextRef.current;
      if (!context?.sharedKey) {
        throw new Error("Shared key not established. Complete key exchange first.");
      }

      setError(null);
      return await encryptMessage(context.sharedKey, message);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to encrypt message";
      setError(message);
      console.error("Encryption error:", err);
      throw err;
    }
  };

  const decryptText = async (encrypted: string, iv: string) => {
    try {
      const context = encryptionContextRef.current;
      if (!context?.sharedKey) {
        throw new Error("Shared key not established. Complete key exchange first.");
      }

      setError(null);
      return await decryptMessage(context.sharedKey, encrypted, iv);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to decrypt message";
      setError(message);
      console.error("Decryption error:", err);
      throw err;
    }
  };

  const getPublicKeyJWK = async () => {
    const context = encryptionContextRef.current;
    if (!publicKeyJWKRef.current && context) {
      publicKeyJWKRef.current = await exportPublicKeyJWK(
        context.myKeyPair.publicKey
      );
    }
    return publicKeyJWKRef.current;
  };

  return {
    encryptionContext,
    isInitialized,
    isKeyExchangeComplete,
    error,
    initializeEncryption,
    completeKeyExchangeWithParticipant,
    encryptText,
    decryptText,
    getPublicKeyJWK,
  };
}
