# Mythos Project TODO

## Core Features

### Phase 1: Stripe PaymentIntent Handshake
- [x] Create Stripe API client module with PaymentIntent creation
- [x] Implement payment handshake logic (pending state until messaging confirmation)
- [x] Add payment validation and error handling
- [x] Create payment status tracking in Firestore

### Phase 2: Firebase Auth & Messaging
- [x] Implement Firebase anonymous auth with random nickname generation
- [x] Create Firestore schema for encrypted message storage
- [x] Implement client-side message encryption/decryption
- [x] Add message thread management and retrieval
- [x] Create PIN-based authentication for user ledger access

### Phase 3: Firebase Cloud Function (10-Day Auto-Delete)
- [x] Deploy Cloud Function for scheduled message purging
- [x] Implement 24-hour cron trigger
- [x] Add configurable retention window (default 10 days)
- [x] Create logging and audit trail for deletions
- [x] Test deletion logic with sample data

### Phase 4: Firebase Security Rules
- [x] Lock down Firestore rules for anonymous users
- [x] Implement PIN-based access control
- [x] Restrict message access to conversation participants
- [x] Prevent cross-user data leakage
- [x] Add rate limiting and abuse prevention

### Phase 5: Mobile App UI
- [ ] Build Onboarding Screen with nickname generation
- [ ] Build Home Screen with conversation list
- [ ] Build Conversation Screen with message display
- [ ] Build Payment Setup Screen with Stripe integration
- [ ] Build Payment Confirmation Screen
- [ ] Build Settings Screen with retention options
- [ ] Implement tab navigation

### Phase 6: Integration & Testing
- [ ] Wire Stripe SDK to mobile app
- [ ] Wire Firebase SDK to mobile app
- [ ] Test end-to-end payment flow
- [ ] Test message encryption/decryption
- [ ] Test auto-delete functionality
- [ ] Security audit and penetration testing

## Known Issues

- None yet

## Completed

- [x] Project scaffolding and structure
- [x] Design documentation
