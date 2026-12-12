# StudyHub

StudyHub is a student workspace for organizing subjects, assignments, and reminders.

## Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The App Router pages are:

- `/dashboard`
- `/subjects`
- `/assignments`
- `/reminders`
- `/settings`

## Firebase setup

1. Copy `.env.local.example` to `.env.local` and add the Firebase Web API key from the Firebase
   Console. The Firebase project settings are prefilled in the example file.
2. In Firebase Console, enable **Authentication → Sign-in method → Email/Password**.
3. Create a **Cloud Firestore** database and publish the rules from `firestore.rules`.
4. Restart the Next.js development server after changing environment variables.

To publish the rules with the Firebase CLI instead, authenticate once and deploy the configured
rules file:

```bash
npx firebase-tools login
npx firebase-tools deploy --only firestore:rules
```

Firebase configuration uses `NEXT_PUBLIC_` variables because the Firebase Web SDK runs in the
browser. These values identify the Firebase project; access to user data is restricted by the
Firestore rules and each user's Authentication UID.

## Data storage

Subjects, assignments, and reminders are saved in Firestore under the signed-in user's UID. Existing
local browser data is imported into the first account that signs in on that browser. The Settings
page shows the account and provides a confirmed cloud-data reset action.

Assignments also store `startDate`, `startReminderDays`, and `startReminderType`. Legacy assignment
records are normalized to use their due date as the default start date.

## Validation

```bash
npm run lint
npm run build
```
