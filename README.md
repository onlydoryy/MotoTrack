# MotoTrack

MotoTrack is a web app for keeping the records of your cars and motorcycles in one place: vehicle details, service history with receipts, documents, and motor tax and NCT expiry dates. Each person signs in to their own account, and their garage is stored in Supabase so it is available on any device.

Built with React, TypeScript and Vite, with Supabase for accounts, the database, file storage and Edge Functions.

## Features

- **Accounts.** Email and password sign-up and sign-in, a profile with a photo, and Dark and Bright appearance settings.
- **My Garage.** Add, edit and remove vehicles, each with a photo and its key details.
- **Service history.** Record services and repairs with the odometer reading, and attach receipt images.
- **Documents.** Organise each vehicle's documents in your own folders. Documents added with a file are uploaded to private storage and can be downloaded again.
- **Personal documents.** A separate area for documents that belong to you rather than to a vehicle.
- **Motor tax and NCT.** Status tiles with expiry dates you set yourself, plus links to the official checking sites. See [docs/REGISTRATION_LOOKUP.md](docs/REGISTRATION_LOOKUP.md).
- **Shared vehicles.** Give another account access to the same vehicle, for example a couple sharing a car. Both can view and edit everything. See [Sharing access to a vehicle](#sharing-access-to-a-vehicle).
- **Send a copy to a buyer.** Send an independent copy of a vehicle's record to another MotoTrack account. See [Sending a copy](#sending-a-copy).
- **Import from older versions.** Vehicles saved in the browser by earlier versions of MotoTrack can be imported into your account.
- **Irish registration lookup (experimental).** Fill in vehicle details from an Irish number plate. This has not been tested with live provider credentials. See [docs/REGISTRATION_LOOKUP.md](docs/REGISTRATION_LOOKUP.md).

## Getting started

You need Node.js and a Supabase project.

1. Install dependencies:

   ```powershell
   npm install
   ```

2. Copy `.env.example` to `.env.local` and fill in your Supabase project URL and publishable key:

   ```
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
   ```

   Only these two values belong in the frontend. Never put a service-role key or provider username in a `VITE_` variable. Without them, the app shows a setup screen instead of the sign-in page.

3. Set up the database and functions (see [Supabase setup](#supabase-setup)).

4. Start the dev server:

   ```powershell
   npm run dev
   ```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the Vite dev server. |
| `npm run build` | Type-checks and builds the app into `dist/`. |
| `npm run lint` | Runs ESLint. |
| `npm run preview` | Serves the built `dist/` folder locally. |

## Supabase setup

### Database

Apply the migrations in `supabase/migrations` in filename order, either with the Supabase CLI (`supabase db push`) or by running each file in the SQL editor:

| Migration | Adds |
| --- | --- |
| `20261119000100_profile_photos.sql` | The private `profile-photos` bucket (JPEG, PNG or WebP, up to 2 MB). |
| `20261119000200_personal_documents.sql` | The `personal_documents` table. |
| `20261126144000_cloud_garage.sql` | The garage tables (`vehicles`, `service_records`, `vehicle_documents`, `service_receipts`, `vehicle_document_folders`), the private `mototrack-files` bucket, and the `save_mototrack_garage` and `load_mototrack_garage` functions. |
| `20261126160000_preserve_imported_service_mileage.sql` | Keeps original odometer readings and service history when importing older records. |
| `20261126163000_vehicle_sharing.sql` | The private `mototrack_private` schema and the vehicle-sharing tables and functions. |
| `20261126171000_vehicle_share_offers.sql` | Share offers that the recipient must accept before the copy reaches their garage. |
| `20261203120000_shared_vehicles.sql` | Shared vehicles: the `vehicle_members` table, membership-based access rules, invitations and per-member favourites. |

Every table has row-level security, so an account can read and change only the vehicles it is a member of, and their files. A garage save runs as one transaction and checks a revision number, so an older device cannot overwrite a newer edit.

### Edge Functions

| Function | Used for | Secrets |
| --- | --- | --- |
| `share-vehicle` | Sending a vehicle copy to another account. | Uses `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, which Supabase provides to Edge Functions automatically. |
| `vehicle-lookup` | Irish registration lookup. | `REGCHECK_USERNAME`. See [docs/REGISTRATION_LOOKUP.md](docs/REGISTRATION_LOOKUP.md). |

Deploy them with the Supabase CLI:

```powershell
supabase functions deploy share-vehicle
```

```powershell
supabase functions deploy vehicle-lookup
```

## How data is stored

- Vehicle details, service history, document folders and personal documents are stored in Supabase Postgres.
- Vehicle photos, receipt images and uploaded documents are stored in the private `mototrack-files` bucket, at `{uploader}/vehicles/{vehicle}/…`. Everyone who shares the vehicle can open its files, whoever uploaded them. Profile photos are stored in `profile-photos`.
- Earlier versions of MotoTrack kept vehicles in the browser (localStorage key `mototrack-vehicles`). When you sign in on a browser that still has those records, MotoTrack offers **Import browser records**. Once the import succeeds, the browser copy is removed.

## Sharing access to a vehicle

Use this when several people look after the same vehicle, for example a couple sharing a car. Everyone with access works on one record and has equal rights.

1. In **Manage Garage**, open the vehicle, choose **Share access** and enter the other person's MotoTrack email address. They need a verified MotoTrack account, and so do you.
2. They see the vehicle under **Add vehicle?** in their **Manage Garage**, and choose **Join vehicle** or **Decline**.
3. Once they join, you both see and edit the same details, service history, receipts, documents and folders. Either of you can invite more people or send a copy to a buyer. Favourites stay personal.
4. **Remove from my garage** takes the vehicle out of your garage only; the others keep it. The vehicle and its records are deleted only when the last person removes it. Deleting your MotoTrack account works the same way.

If two people edit the same vehicle at once, the second save is refused with a message to reload, so nobody's changes are silently overwritten. Open garages refresh every 30 seconds and when you return to the tab.

MotoTrack does not verify legal ownership; sharing access only controls who can see and edit the record.

## Sending a copy

MotoTrack does not verify or transfer legal ownership. Sending a copy gives the recipient an independent copy of a vehicle's record, which they can use as the starting point for their own records. Later changes on either side are not shared.

1. In **Manage Garage**, open the vehicle, choose **Send a copy** and enter the buyer's MotoTrack email address. The buyer needs a verified MotoTrack account.
2. Choose whether to include service receipts and documents. The vehicle details, photo and service history are always included.
3. The buyer sees the vehicle under **Add vehicle?** in their **Manage Garage**, with who sent it. It reaches their garage only when they choose **Add vehicle**.
4. Your own vehicle and its records stay in your garage unchanged. Sending the same vehicle to the same person again does not create a second copy.

## Project layout

```
src/
  App.tsx               Main app: garage, vehicle pages, service history, documents
  AuthGate.tsx          Sign-in, sign-up and the setup screen
  AccountProfile.tsx    Profile and appearance settings
  ManageGarage.tsx      Vehicle list, sharing access, sending copies and incoming offers
  PersonalDocuments.tsx Personal documents
  lib/
    supabase.ts         Supabase client
    cloudGarage.ts      Loading, saving and importing the garage
    useCloudGarage.ts   Garage state and the browser-records import
    useVehicleOffers.ts Incoming copies and shared-vehicle invitations
    legacyGarage.ts     Reading records saved by older versions
supabase/
  migrations/           Database schema, policies and functions
  functions/            Edge Functions (share-vehicle, vehicle-lookup)
docs/                   Feature notes
```
