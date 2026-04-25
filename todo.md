# SecureChat: E2E Encrypted Messenger - Project TODO

## Core Features

### Phase 1: Architecture & Setup
- [x] Research and finalize E2E encryption architecture (ECDH + AES-GCM)
- [x] Finalize tech stack and dependencies

### Phase 2: Database & Infrastructure
- [x] Create database schema (chat_rooms, messages, participants, media)
- [x] Setup WebSocket infrastructure for real-time messaging
- [x] Configure S3 storage for media files

### Phase 3: E2E Encryption & Messages
- [x] Implement ECDH key exchange protocol (client-side)
- [x] Implement AES-GCM encryption/decryption (client-side)
- [x] Create message encryption/decryption utilities
- [x] Implement message persistence with encrypted storage
- [x] Create tRPC procedures for message operations

### Phase 4: Media Sharing
- [x] Implement image upload handler (JPEG, PNG, GIF, WebP)
- [x] Implement audio upload handler (MP3, WAV, OGG, M4A)
- [x] Implement video upload handler (MP4, WebM)
- [x] Setup S3 storage integration with signed URLs
- [x] Create media metadata storage in database
- [x] Implement media preview components

### Phase 5: Real-time Messaging
- [ ] Setup WebSocket server for real-time updates
- [ ] Implement message broadcasting to room participants
- [ ] Implement optimistic updates on client-side
- [ ] Handle connection/reconnection logic
- [ ] Implement message delivery confirmation

### Phase 6: UI/UX - Instagram-inspired Dark Theme
- [ ] Create chat room landing page with room creation
- [ ] Implement chat room join flow (no signup required)
- [ ] Build chat message bubble UI (sender/receiver alignment)
- [ ] Implement inline media previews (images, audio, video)
- [ ] Create message input area with media upload buttons
- [ ] Implement auto-scroll to latest messages
- [ ] Add smooth animations and transitions
- [ ] Polish dark theme colors and typography
- [ ] Implement responsive design for mobile

### Phase 7: Notifications & Polish
- [ ] Implement owner notification on new participant join
- [ ] Implement owner notification on first message in room
- [ ] Add error handling and user feedback
- [ ] Test encryption/decryption flow
- [ ] Test media upload and streaming
- [ ] Test real-time messaging

### Phase 8: Deployment
- [ ] Create checkpoint for first release
- [ ] Prepare GitHub deployment configuration
- [ ] Test live deployment

## Technical Requirements

- [x] Project initialized with web-db-user scaffold
- [ ] E2E encryption using Web Crypto API (ECDH + AES-GCM)
- [ ] WebSocket for real-time messaging
- [ ] S3-compatible storage for media
- [ ] Database schema for rooms, messages, participants, media
- [ ] No authentication system (display name in localStorage)
- [ ] Permanent shareable room links
- [ ] Message persistence in database
- [ ] Media signed URLs
- [ ] Owner notifications

## Known Constraints

- No user authentication required
- All encryption happens client-side
- Media only accessible via signed URLs
- Room links never expire
- Display names stored in localStorage only
