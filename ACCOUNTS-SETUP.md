# Switching on accounts

Everything here is free. No card is needed for Supabase's Free plan.
Menu names on these sites change now and then, so look for the closest match.

## Part 1: Supabase (keeps the accounts and saved data)

1. Go to https://supabase.com/dashboard and sign up.
2. Create a new project called `RepNest` on the **Free** plan. Pick the region closest to you. Let it generate a database password and keep that somewhere safe. The website does not need it.
3. Open **SQL Editor**, paste everything from `supabase/setup.sql`, and press **Run**.
4. Open **Authentication > URL Configuration**:
   - Site URL: `http://localhost:3000`
   - Add this Redirect URL: `http://localhost:3000/**`
5. Open **Authentication > Sign In / Providers > Email**. Leave **Confirm email** on and set the minimum password length to 8.
6. Copy the file `.env.example`, name the copy `.env.local`, and fill in two values:
   - The project URL, which looks like `https://something.supabase.co`
   - The **publishable** key from **Settings > API Keys**. It starts with `sb_publishable_`

The publishable key is made to be seen in a browser. The rules in `setup.sql` decide what it can reach.
Never use, share or paste the **secret** key (`sb_secret_`) anywhere in this project.

Email sign-up now works, but only for the email addresses of people in your Supabase team, and only 2 emails an hour. That is enough for testing.

## Part 2: Google sign-in

1. Go to https://console.cloud.google.com/auth/overview and create a project called `RepNest`.
2. Fill in the app name and your email. For the audience, choose **External**.
3. Under **Audience**, add your own Gmail address as a test user.
4. Under **Data Access**, make sure these are listed: `openid`, `userinfo.email`, `userinfo.profile`. Add nothing else.
5. Under **Clients**, create a client of type **Web application**:
   - Authorized JavaScript origin: `http://localhost:3000`
   - Authorized redirect URI: copy the callback URL shown in Supabase under **Authentication > Sign In / Providers > Google**
6. Copy the Client ID and Client Secret into that same Supabase Google page and switch it on. The Client Secret goes there only.

## Later, before the public can use it

- Put the live web address in the Supabase Site URL and Redirect URLs, and in the Google client.
- In Google, publish the app so anyone can sign in, not only test users.
- In Supabase, set up your own email sender (SMTP) so everyone gets their emails. A Gmail account with an app password is free.
- Then open **Authentication > Emails > Templates** and paste in our two emails, so their links work on any device:
  - **Confirm sign up**: `supabase/emails/confirm.html`, with the subject `Confirm your email for RepNest`
  - **Reset password**: `supabase/emails/reset.html`, with the subject `Choose a new RepNest password`
  - The links go to the Site URL, so put the live web address there first.
- Supabase pauses a free project after one week without use. You can restart it from the dashboard.
