/**
 * End-to-End Encryption Utilities
 * Implements ECDH key exchange and AES-GCM encryption/decryption
 * All encryption happens client-side before data is sent to the server
 */

/**
 * Generate an ECDH key pair for key exchange
 * Uses P-256 curve for good balance between security and performance
 */
export async function generateECDHKeyPair(): Promise<CryptoKeyPair> {
  return await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true, // exportable - needed to share public key
    ["deriveKey"] // only used for key derivation
  );
}

/**
 * Export public key as JSON Web Key format for transmission
 */
export async function exportPublicKeyJWK(publicKey: CryptoKey): Promise<JsonWebKey> {
  return await crypto.subtle.exportKey("jwk", publicKey);
}

/**
 * Import a public key from JSON Web Key format
 */
export async function importPublicKeyJWK(jwk: JsonWebKey): Promise<CryptoKey> {
  return await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "ECDH", namedCurve: "P-256" },
    true,
    []
  );
}

/**
 * Derive a shared AES-GCM key from ECDH key exchange
 * Both parties independently derive the same shared key
 */
export async function deriveSharedKey(
  myPrivateKey: CryptoKey,
  theirPublicKey: CryptoKey
): Promise<CryptoKey> {
  return await crypto.subtle.deriveKey(
    { name: "ECDH", public: theirPublicKey },
    myPrivateKey,
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"]
  );
}

/**
 * Encrypt a message using AES-GCM
 * Returns base64-encoded encrypted data with IV prepended
 * Format: [IV (12 bytes) | Ciphertext]
 */
export async function encryptMessage(
  key: CryptoKey,
  message: string
): Promise<{ encrypted: string; iv: string }> {
  // Generate random 12-byte IV (nonce)
  const iv = crypto.getRandomValues(new Uint8Array(12));

  // Encode message to bytes
  const encoded = new TextEncoder().encode(message);

  // Encrypt using AES-GCM
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoded
  );

  // Convert to base64 for storage/transmission
  const ciphertextArray = Array.from(new Uint8Array(ciphertext));
  const encryptedBase64 = btoa(String.fromCharCode(...ciphertextArray));
  const ivArray = Array.from(iv);
  const ivBase64 = btoa(String.fromCharCode(...ivArray));

  return { encrypted: encryptedBase64, iv: ivBase64 };
}

/**
 * Decrypt a message using AES-GCM
 * Expects base64-encoded encrypted data and IV
 */
export async function decryptMessage(
  key: CryptoKey,
  encryptedBase64: string,
  ivBase64: string
): Promise<string> {
  try {
    // Decode from base64
    const ciphertext = Uint8Array.from(atob(encryptedBase64), (c) =>
      c.charCodeAt(0)
    );
    const iv = Uint8Array.from(atob(ivBase64), (c) => c.charCodeAt(0));

    // Decrypt using AES-GCM
    const plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      ciphertext
    );

    // Convert back to string
    return new TextDecoder().decode(plaintext);
  } catch (error) {
    console.error("Decryption failed:", error);
    throw new Error("Failed to decrypt message. It may have been tampered with.");
  }
}

/**
 * Encrypt binary data (for media files)
 * Returns base64-encoded encrypted data with IV prepended
 */
export async function encryptBinaryData(
  key: CryptoKey,
  data: ArrayBuffer
): Promise<{ encrypted: string; iv: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));

  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    data
  );

  const ciphertextArray = Array.from(new Uint8Array(ciphertext));
  const encryptedBase64 = btoa(String.fromCharCode(...ciphertextArray));
  const ivArray = Array.from(iv);
  const ivBase64 = btoa(String.fromCharCode(...ivArray));

  return { encrypted: encryptedBase64, iv: ivBase64 };
}

/**
 * Decrypt binary data (for media files)
 */
export async function decryptBinaryData(
  key: CryptoKey,
  encryptedBase64: string,
  ivBase64: string
): Promise<ArrayBuffer> {
  try {
    const ciphertext = Uint8Array.from(atob(encryptedBase64), (c) =>
      c.charCodeAt(0)
    );
    const iv = Uint8Array.from(atob(ivBase64), (c) => c.charCodeAt(0));

    return await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      ciphertext
    );
  } catch (error) {
    console.error("Binary decryption failed:", error);
    throw new Error("Failed to decrypt data. It may have been tampered with.");
  }
}

/**
 * Generate a simple hash of data for verification
 * Uses SHA-256 for consistency checking
 */
export async function hashData(data: string): Promise<string> {
  const encoded = new TextEncoder().encode(data);
  const hashBuffer = await crypto.subtle.digest("SHA-256", encoded);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return btoa(String.fromCharCode(...hashArray));
}

/**
 * Type definitions for encryption context
 */
export interface EncryptionContext {
  myKeyPair: CryptoKeyPair;
  sharedKey: CryptoKey | null;
  otherParticipantPublicKey: CryptoKey | null;
}

/**
 * Initialize encryption context for a room
 */
export async function initializeEncryptionContext(): Promise<EncryptionContext> {
  const myKeyPair = await generateECDHKeyPair();
  return {
    myKeyPair,
    sharedKey: null,
    otherParticipantPublicKey: null,
  };
}

/**
 * Complete key exchange and derive shared key
 */
export async function completeKeyExchange(
  context: EncryptionContext,
  otherPublicKeyJWK: JsonWebKey
): Promise<CryptoKey> {
  const otherPublicKey = await importPublicKeyJWK(otherPublicKeyJWK);
  context.otherParticipantPublicKey = otherPublicKey;

  const sharedKey = await deriveSharedKey(
    context.myKeyPair.privateKey,
    otherPublicKey
  );
  context.sharedKey = sharedKey;

  return sharedKey;
}
