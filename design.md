# Mythos Mobile App Design

## Overview
Mythos is a secure, privacy-first messaging platform that facilitates anonymous peer-to-peer communication with integrated payment processing. Users connect via random nicknames, exchange encrypted messages, and complete transactions through Stripe's secure payment infrastructure.

## Screen List

1. **Onboarding Screen** — Initial app entry with anonymous nickname generation
2. **Home Screen** — Dashboard showing active conversations and payment status
3. **Conversation Screen** — Message thread with encrypted messaging interface
4. **Payment Setup Screen** — Stripe PaymentIntent configuration and card entry
5. **Payment Confirmation Screen** — Transaction status and receipt
6. **Settings Screen** — User preferences, data retention, and security options
7. **Message Detail Screen** — Full message view with metadata and encryption status

## Primary Content and Functionality

### Onboarding Screen
- **Content**: Welcome message, random nickname generation, terms acceptance
- **Functionality**: Generate anonymous identity, store PIN locally, initialize Firebase auth
- **Layout**: Centered content with large call-to-action button

### Home Screen
- **Content**: List of active conversations, pending payments, quick stats
- **Functionality**: Tap to open conversation, initiate new chat, view payment history
- **Layout**: Tab-based navigation (Conversations, Payments, Settings)

### Conversation Screen
- **Content**: Message thread, sender/receiver nicknames, timestamps, encryption indicators
- **Functionality**: Send/receive encrypted messages, initiate payment, view message history
- **Layout**: Message list with input field at bottom, pull-to-refresh

### Payment Setup Screen
- **Content**: Stripe card input form, amount entry, recipient info
- **Functionality**: Create PaymentIntent, validate card, hold payment pending confirmation
- **Layout**: Form fields with clear labeling, security badges

### Payment Confirmation Screen
- **Content**: Transaction ID, amount, recipient, timestamp, status
- **Functionality**: Confirm payment, view receipt, return to conversation
- **Layout**: Card-based layout with status indicator

### Settings Screen
- **Content**: Data retention policy, encryption settings, account info
- **Functionality**: Adjust auto-delete window (default 10 days), view privacy policy
- **Layout**: List of toggles and settings options

### Message Detail Screen
- **Content**: Full message content, sender/receiver, encryption metadata, timestamp
- **Functionality**: Copy message, report, delete locally
- **Layout**: Expanded view with metadata footer

## Key User Flows

### Flow 1: Start Anonymous Chat
1. User launches app → Onboarding Screen
2. System generates random nickname (e.g., "SilverFox_2847")
3. User accepts terms → Home Screen
4. User taps "New Chat" → Conversation Screen (empty, waiting for peer)

### Flow 2: Send Encrypted Message
1. User on Conversation Screen
2. Types message in input field
3. Taps send button
4. Message encrypted client-side, stored in Firestore
5. Peer receives notification, message decrypts on their device

### Flow 3: Complete Payment
1. User on Conversation Screen
2. Taps "Send Payment" button → Payment Setup Screen
3. Enters amount and card details
4. System creates PaymentIntent (pending state)
5. User confirms → Payment Confirmation Screen
6. Stripe processes transaction
7. Firebase Cloud Function validates and completes payment
8. Confirmation sent to peer

### Flow 4: Auto-Delete Messages
1. Messages stored with creation timestamp
2. Firebase Cloud Function runs every 24 hours
3. Messages older than 10 days (or user-set window) purged
4. Metadata retained for transaction history

## Color Choices

| Element | Light Mode | Dark Mode | Purpose |
|---------|-----------|-----------|---------|
| Primary | #0a7ea4 | #0a7ea4 | Accent, buttons, links |
| Background | #ffffff | #151718 | Screen background |
| Surface | #f5f5f5 | #1e2022 | Cards, elevated surfaces |
| Foreground | #11181C | #ECEDEE | Primary text |
| Muted | #687076 | #9BA1A6 | Secondary text, hints |
| Border | #E5E7EB | #334155 | Dividers, borders |
| Success | #22C55E | #4ADE80 | Payment confirmed, message sent |
| Warning | #F59E0B | #FBBF24 | Payment pending, expiring messages |
| Error | #EF4444 | #F87171 | Payment failed, errors |

## Design Principles

- **Privacy First**: All messaging is end-to-end encrypted; no plaintext stored on servers
- **Minimal UI**: Clean, focused interface with one-handed mobile usage in mind
- **Trust Indicators**: Clear encryption status, payment confirmation, and security badges
- **Responsive**: Adapts to portrait orientation (9:16) with safe area handling
- **Accessibility**: High contrast, readable fonts, clear touch targets (min 44pt)
