import Link from "next/link";
import { Logo } from "@/components/Logo";

export const metadata = { title: "How we handle your data" };

export default function Page() {
  return (
    <main className="privacy">
      <Link href="/" aria-label="RepNest home"><Logo size={34} /></Link>
      <h1 className="wide">How we handle your data</h1>
      <h2>What we keep</h2>
      <p>The answers you give us, such as age, height, weight, goal and food choices, plus your diet plan, your workout plan, the workouts and cardio you log, the workouts you missed, the food you log, and the recipes you add. We use them only to work out your target and plans, and to show you your own progress.</p>
      <h2>Without an account</h2>
      <p>You can try the demo, the BMI calculator and the recipes. Anything you enter stays in your own browser. We do not receive it.</p>
      <h2>With an account</h2>
      <p>A copy is kept in our database so you can use it on other devices. Each account can only open its own data, apart from the few details listed in the next part. We also keep your email address, so you can log in and reset your password. If you use Google, we receive your name, email address and profile picture from Google, but not your Google password.</p>
      <p>The database and login are run by Supabase. Google handles Google sign-in and delivers our emails.</p>
      <h2>What our admin page shows</h2>
      <p>The person who runs RepNest has an admin page. It shows each person’s name if they used Google, their email address, the date they joined, when they were last active, and how many workouts and food days they logged in the last 7 days. This helps us see whether RepNest is being used and is working.</p>
      <p>It does not show your weight, age, goal, answers, meals, exercises or recipes.</p>
      <h2>Where the website runs</h2>
      <p>The website is hosted by Vercel. Like any web host, it handles each visit and may keep short technical records, such as your internet address and the page you opened.</p>
      <h2>Meal photos</h2>
      <p>When you choose to add food from a photo, the photo is made smaller in your browser, which also removes the place it was taken. It is then sent through our server to Cloudflare, whose AI lists the foods in it. We do not keep the photo. Cloudflare says it does not keep photos after answering, apart from rare legal or safety cases, and does not use them to train AI.</p>
      <p>We count how many photos you use each day, because the free AI service has a limit. Old counts are deleted. The foods you add are saved like any other food you log.</p>
      <h2>Calorie estimates</h2>
      <p>When you ask for an estimate for a food that is not in our list, we send its name, its portion size and whether you said it is veg or non-veg to the same Cloudflare AI. Nothing about you is sent with it. We count estimates in the same way as photos.</p>
      <h2>Exercise videos</h2>
      <p>The videos are on YouTube. Nothing loads from YouTube until you tap play. After that, YouTube can see your visit and may store data in your browser, under its own privacy policy.</p>
      <h2>What we do not do</h2>
      <p>We do not show ads, sell your data or track you around the web.</p>
      <h2>Deleting it</h2>
      <p>Open Account and choose Delete my account. This removes your account and everything saved in it. Without an account, clear this site’s data in your browser.</p>
      <p><Link href="/account">Go to my account</Link></p>
    </main>
  );
}
