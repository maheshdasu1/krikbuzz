import { useEffect, useState } from 'react';
import { api } from '../api';
import { Page } from '../components';

export default function Privacy() {
  const [contact, setContact] = useState(null);
  useEffect(() => { api.get('/auth/config').then(response => setContact(response.data.contactEmail)).catch(() => {}); }, []);
  return (
    <Page>
      <article className="policy">
        <h1>Privacy Policy</h1>
        <p className="muted-copy">Last updated: 27 December 2026</p>
        <p>Krikbuzz Live is an independent cricket score and fan game website. This page explains what we collect and why.</p>

        <h2>What we collect</h2>
        <ul>
          <li><b>Account details:</b> your name and email address. Passwords are stored only as a one-way hash.</li>
          <li><b>Google sign-in:</b> if you use it, we receive your name, email address and whether Google has verified it. We never receive your Google password.</li>
          <li><b>Your activity:</b> your predictions, points and chat messages. Your name, points and messages are visible to other visitors.</li>
          <li><b>Security data:</b> temporary sign-in codes and password reset links, and your IP address, used to limit abuse.</li>
        </ul>

        <h2>How we use it</h2>
        <p>Only to run your account, send sign-in codes and password reset emails, show the leaderboard and chat, and keep the site safe. We do not sell your data or show adverts.</p>

        <h2>Services that process data for us</h2>
        <ul>
          <li><b>Render</b> hosts the website and <b>Neon</b> stores the database.</li>
          <li><b>Google</b> provides Google sign-in and delivers our emails through Gmail.</li>
          <li><b>Google Gemini</b> may check chat messages for abuse and help answer match questions, so that text can be sent to it.</li>
          <li><b>Google Fonts</b> supplies the typefaces, so your browser contacts Google when pages load.</li>
        </ul>

        <h2>Browser storage</h2>
        <p>We keep your sign-in token and name in your browser's local storage so you stay logged in. Signing out removes them. Google may set its own cookies if you use Google sign-in.</p>

        <h2>Keeping and deleting data</h2>
        <p>We keep your account until you ask us to delete it. You can ask for a copy of your data, a correction or deletion at any time.</p>

        <h2>Contact</h2>
        <p>{contact ? <>Email <a href={`mailto:${contact}`}>{contact}</a>.</> : 'Contact the site administrator.'}</p>

        <h2>Changes</h2>
        <p>If this policy changes, we will update the date above.</p>
      </article>
    </Page>
  );
}
