"use client";

import { useState, useSyncExternalStore } from "react";
import { install, installState, listenInstall, serverInstallState } from "@/lib/install";
import { Icon } from "./Icon";

const Iphone = () => (
  <ol className="steps">
    <li>Tap <Icon name="share" size={20} /> <b>Share</b>. If you do not see it, first tap the lines <Icon name="lines" size={20} /> or dots <Icon name="dots" size={20} stroke={4} /> next to the address.</li>
    <li>Scroll down and tap <b>Add to Home Screen</b>.</li>
    <li>Keep <b>Open as Web App</b> on if you see it, then tap <b>Add</b>.</li>
  </ol>
);
const Android = () => (
  <ol className="steps">
    <li>In Chrome, tap the three dots <Icon name="dotsUp" size={20} stroke={4} /> at the top right.</li>
    <li>Tap <b>Add to Home screen</b> or <b>Install app</b>.</li>
    <li>Tap <b>Install</b> or <b>Add</b>.</li>
  </ol>
);

/** Shows how to add the site to the home screen of this device. Hidden once the site is open as an app. */
export function InstallCard({ place }: { place: "home" | "account" }) {
  const { device, inside, offer, installed, opened } = useSyncExternalStore(listenInstall, installState, serverInstallState);
  const [busy, setBusy] = useState(false);
  if (opened) return null;
  const go = async () => { setBusy(true); try { await install(); } catch { /* The steps stay on screen. */ } setBusy(false); };

  const how = installed ? <p className="tip" role="status"><strong>RepNest is installed</strong>Open it from your home screen or your list of apps.</p>
    : inside ? <p className="tip"><strong>Open RepNest in your browser first</strong>You are inside another app, which cannot add it. Open its menu and choose to open this page in {device === "iphone" ? "Safari" : "Chrome"}.</p>
    : <>
        {offer && <button type="button" className="btn btn-wide" disabled={busy} onClick={() => void go()}><Icon name="phone" size={20} />Install RepNest</button>}
        {device === "iphone" ? <><Iphone /><p className="small">You may need to log in once more in the app.</p></>
          : device === "android" ? !offer && <Android />
          : <div className="install-both"><div><h3>iPhone</h3><Iphone /></div><div><h3>Android</h3><Android /></div></div>}
      </>;

  return place === "home" ? (
    <section className="wrap split install" id="install">
      <div>
        <h2 className="wide">Keep RepNest on your home screen</h2>
        <p>Open it with one tap, like any other app. It is free, there is nothing to download from a store, and it works on iPhone and Android.</p>
      </div>
      <div className="install-card">{how}</div>
    </section>
  ) : (
    <section className="backup install" id="install">
      <h2>Add RepNest to your phone</h2>
      <p>Open it with one tap from your home screen, like any other app.</p>
      <div className="install-card">{how}</div>
    </section>
  );
}
