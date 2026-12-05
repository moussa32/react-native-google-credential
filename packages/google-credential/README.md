# React Native Google Credential

Open-source Google credential sign-in for React Native and Expo applications.

Use one typed API to acquire a Google ID token across Android, iOS, and web:

- **Android:** Credential Manager with Google ID credentials.
- **iOS:** Native Google Sign-In.
- **Web:** Google Identity Services.

The package gives Android applications a modern alternative to legacy Google
Sign-In token acquisition while keeping application code consistent across
every supported platform.

## Why this package?

- One TypeScript API and one credential result shape.
- Android Credential Manager instead of deprecated Android Google Sign-In APIs.
- Native account selection on Android and iOS.
- Google Identity Services and FedCM support on web.
- React Native TurboModule support.
- Expo config plugin and development-build support.
- Firebase Auth, Supabase, and Clerk integrations.
- Custom integration factories for backends and advanced provider flows.

## Installation

```bash
npm install @pricava/react-native-google-credential
```

```bash
yarn add @pricava/react-native-google-credential
```

```bash
pnpm add @pricava/react-native-google-credential
```

## Basic usage

```ts
import { signInWithGoogleCredential } from "@pricava/react-native-google-credential";

const credential = await signInWithGoogleCredential({
  webClientId: process.env.GOOGLE_WEB_CLIENT_ID!,
  iosClientId: process.env.GOOGLE_IOS_CLIENT_ID,
});

await authenticate({
  idToken: credential.idToken,
});
```

The package selects the correct native or web implementation internally. Your
application does not need to branch on `Platform.OS`.

## Platform support

| Platform | Credential experience | Implementation |
| --- | --- | --- |
| Android | Native Google account picker | Android Credential Manager |
| iOS | Native Google sign-in | GoogleSignIn iOS SDK |
| Web | Google account prompt | Google Identity Services |
| Expo web | Web account prompt | Google Identity Services |
| Expo development build | Native platform flow | React Native native module |

Expo Go's native app cannot load custom native modules. Use Expo web to test the
web implementation or an Expo development build to test Android Credential
Manager and native Google Sign-In on iOS.

## Browser login (1.1.0)

For explicit browser sign-in, render Google's official button directly in the
page. Existing root API calls continue to use One Tap on web, which can be
unavailable when there is no Google session or prompts are disabled.

```tsx
import { GoogleSignInButton, createSupabaseGoogleAuth } from
  '@pricava/react-native-google-credential/web';

// Create once or memoize in React. Keep native screens on existing entry points.
const authenticate = createSupabaseGoogleAuth({ supabase, webClientId });

<GoogleSignInButton
  authenticate={authenticate}
  onSuccess={({ data, error }) => { /* Check error, then use data.session. */ }}
  onError={(error) => { /* Handle acquisition/thrown exchange errors. */ }}
/>;
```

The browser entry point also provides Clerk and generic Firebase adapter factories,
a non-React renderer, structured errors and explicit server-side redirect mode.
It adds no fallback dialog. Safari One Tap ITP support defaults to enabled.
For iOS browsers, follow Google's redirect requirement and the server-side session
handoff in the [web guide](https://react-native-google-credential.vercel.app/docs/web).
Popup callbacks alone do not guarantee iOS browser support.

## Authentication adapters

Many authentication providers default to browser-based social OAuth in React
Native applications. These helpers connect the native Google account experience
to the provider session.

### Firebase Auth

Install matching versions of React Native Firebase App and Auth. This package
supports Auth `23.8.8`, `24.0.x`, `24.1.1`, `25.x`, and `26.x`. React Native
Firebase `24.1.0` is excluded because of its upstream iOS startup regression.

```bash
npm install @react-native-firebase/app @react-native-firebase/auth
```

```ts
import { getAuth } from "@react-native-firebase/auth";
import { createFirebaseGoogleAuth } from "@pricava/react-native-google-credential/adapters/firebase";

const signInWithGoogle = createFirebaseGoogleAuth({
  auth: getAuth(),
  webClientId,
  iosClientId,
});
```

Expo applications must also follow React Native Firebase's native installation
instructions. Its iOS linkage differs by major version, so use the setup for
the exact App/Auth version installed in your application.

### Supabase

```ts
import { createSupabaseGoogleAuth } from "@pricava/react-native-google-credential/adapters/supabase";

const signInWithGoogle = createSupabaseGoogleAuth({
  supabase,
  webClientId,
  iosClientId,
});
```

### Clerk

```ts
import { createClerkGoogleAuth } from "@pricava/react-native-google-credential/adapters/clerk";

const signInWithGoogle = createClerkGoogleAuth({
  clerk,
  webClientId,
  iosClientId,
  callbackOptions: {
    signInFallbackRedirectUrl: "/",
  },
});
```

Each provider also exposes a custom integration factory for backend exchanges,
analytics, account linking, and manual provider flows.

## Configuration

Create a Google OAuth Web client for the ID token audience. iOS also requires an
iOS OAuth client and its reversed client ID URL scheme.

```text
GOOGLE_WEB_CLIENT_ID=...
GOOGLE_IOS_CLIENT_ID=...
GOOGLE_IOS_URL_SCHEME=...
```

For Android, register the package name and signing certificate fingerprints in
Google Cloud or Firebase. For web, register every authorized JavaScript origin.

## Advanced options

```ts
const credential = await signInWithGoogleCredential({
  webClientId,
  iosClientId,
  nonce,
  android: {
    flow: "sign-in-button",
    accountFilter: "authorized-first",
    autoSelect: true,
  },
  web: {
    autoSelect: true,
    useFedCm: true,
  },
});
```

Lower-level exports such as `signInAsync`, `isAvailableAsync`, and
`clearCredentialStateAsync` remain available for advanced usage.

## Documentation

See the [project documentation](https://react-native-google-credential.vercel.app/docs)
for platform setup, Expo configuration, adapters, API details, and
troubleshooting.

## Project direction

The core package remains focused on reliable Google credential acquisition.
Provider adapters will continue expanding so applications can preserve a native
Google sign-in experience with their preferred authentication platform.

## License

MIT
