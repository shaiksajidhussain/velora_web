import type { ReactNode } from 'react'
import { toast } from '../App'
import { Ext, Page } from './InfoPages'

/* Installing on iPhone with no computer, using siboot X. Reached from the Install page. */

const SIBOOT = 'https://github.com/iamgasgass/sibootX'
const INSTALL_LINE = 'curl -fsSL https://raw.githubusercontent.com/iamgasgass/sibootX/main/ashell/install.sh | sh'

/** A command to type, with a button that copies it: these are read on the phone that runs them. */
function Cmd({ children }: { children: string }) {
  const copy = () => navigator.clipboard.writeText(children).then(() => toast('Copied'), () => toast('Select the text to copy it'))
  return (
    <div className="cmd">
      <code>{children}</code>
      <button type="button" className="btn small" onClick={copy}>Copy</button>
    </div>
  )
}

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="guide-table">
      <table>
        <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

const Steps = ({ items }: { items: ReactNode[] }) => <ol className="steps">{items.map((s, i) => <li key={i}>{s}</li>)}</ol>
const List = ({ items }: { items: ReactNode[] }) => <ul>{items.map((s, i) => <li key={i}>{s}</li>)}</ul>

const QA: [string, string][] = [
  ['Is this method completely free?', 'Yes. A paid Apple Developer membership is not required.'],
  ['Do I need SideStore?', 'No. siboot X can install and refresh compatible IPA files directly.'],
  ['Do I need iLoader X?', 'No. iLoader X is an optional graphical signing app.'],
  ['Do I need a laptop?', 'Not for this on-device installation and refresh, on supported devices.'],
  ['Can I install unlimited apps?', "Apple's three-app limit still applies to standalone apps signed with a free account. LiveContainer can host more compatible apps."],
  ['Does this remove the seven-day expiry?', 'No. It gives you a way to renew apps before they expire.'],
  ['What happens if all my sideloaded apps expire?', 'a-Shell mini still opens, because it is an App Store app. You can start siboot X from it and re-sign your apps.'],
  ['Is this immune to Apple server issues?', 'No. Apple sign-in, anisette servers and future iOS changes can still affect signing.'],
]

export default function SideloadPage() {
  return (
    <Page eyebrow="Install without a computer" doc="Install on iPhone without a computer" title="Sideload on iPhone for free, with no computer"
      lead="Install, sign and refresh IPA files on your iPhone or iPad using siboot X, a-Shell mini, LocalDevVPN and Apple Shortcuts.">
      <div className="callout"><strong>This needs iOS or iPadOS 27 or later.</strong> On iOS 26, use <a href="#/install">the computer method</a> instead.</div>

      <h2>Why use this method?</h2>
      <List items={[
        'Completely free, with no paid Apple Developer membership.',
        'No Windows PC or Mac, and no weekly USB connection.',
        'Install your own IPA files straight from the Files app.',
        'Refresh apps with Apple Shortcuts.',
        'All three free sideloading slots stay available, because siboot X does not take one.',
        'Works with LiveContainer.',
        'Recover expired apps without a computer, as long as Apple sign-in is working.',
      ]} />

      <h2>1. What you need</h2>
      <List items={[
        'An iPhone or iPad with iOS/iPadOS 27 or later.',
        'A free Apple Account.',
        'A Wi-Fi connection.',
        'The IPA files you want to install.',
      ]} />
      <Table head={['App', 'Get it']} rows={[
        ['a-Shell mini', <Ext href="https://apps.apple.com/app/id1543537943">App Store</Ext>],
        ['LocalDevVPN', <Ext href="https://apps.apple.com/app/id6755608044">App Store</Ext>],
        ['Apple Shortcuts', <Ext href="https://apps.apple.com/app/id1462947752">App Store</Ext>],
        ['siboot X', <Ext href={SIBOOT}>GitHub</Ext>],
      ]} />

      <h2>2. Turn on Developer Mode</h2>
      <Steps items={[
        <>Open <strong>Settings</strong>, then <strong>Privacy &amp; Security</strong>.</>,
        <>Scroll down to <strong>Developer Mode</strong> and turn it on.</>,
        'Restart your device when asked, then confirm that you want Developer Mode on.',
      ]} />
      <p>If you cannot see Developer Mode, carry on to the pairing step and look again.</p>

      <h2>3. Set up LocalDevVPN</h2>
      <Steps items={[
        <>Open LocalDevVPN and tap <strong>Connect</strong>.</>,
        'Allow the VPN configuration, using Face ID or your passcode.',
        'Check that the VPN shows as connected.',
      ]} />
      <p>If another VPN gets in the way, disconnect it.</p>

      <h2>4. Install siboot X</h2>
      <p>Open a-Shell mini, paste this command and press Return:</p>
      <Cmd>{INSTALL_LINE}</Cmd>
      <p>It downloads what it needs and opens siboot X. Allow <strong>Local Network</strong> access when asked.</p>
      <div className="callout"><strong>Security.</strong> This runs a script made by someone else, and siboot X will ask for your Apple Account password. Only use the official <Ext href={SIBOOT}>siboot X repository</Ext>, look over a script before you run it, and consider using a spare Apple Account.</div>

      <h2>5. Pair your device</h2>
      <Steps items={[
        <>In siboot X, choose <strong>Start Pairing</strong>. A pairing code appears.</>,
        'Keep the Picture-in-Picture window open.',
        <>Open <strong>Settings</strong>, <strong>Privacy &amp; Security</strong>, <strong>Developer Mode</strong>.</>,
        <>Choose <strong>Pair with siboot X</strong>.</>,
        'Enter your device passcode and the six-digit pairing code.',
        'Go back to siboot X.',
      ]} />
      <p>You normally only do this once.</p>

      <h2>6. Sign in with your Apple Account</h2>
      <Steps items={[
        'Open the install or account screen in siboot X.',
        'Enter your Apple Account email and password.',
        'Complete two-factor authentication if asked.',
        'Let the signing continue.',
      ]} />
      <div className="callout"><strong>Certificate limit.</strong> If siboot X asks you to revoke a certificate, be careful: apps signed with it, on this or another device, may stop opening. Only revoke it if you know which apps use it.</div>

      <h2>7. Install your first IPA</h2>
      <Steps items={[
        <>Download the IPA from a source you trust. For VELORA, use the <a href="#/download">Download page</a>.</>,
        'Save it in the Files app.',
        <>Open siboot X, go to <strong>Install</strong> and choose <strong>Custom .ipa</strong>.</>,
        'Pick your file, check the options, then start signing and installing.',
        'Open the app from your Home Screen.',
      ]} />
      <p>Keep a-Shell mini open while it installs. VELORA then appears on your Home Screen and under <strong>My Apps</strong> in siboot X.</p>

      <h2>8. Trust the developer profile</h2>
      <p>If iOS says <strong>Untrusted Developer</strong>, open Settings, General, <strong>VPN &amp; Device Management</strong>, choose the developer profile and trust it. Then open the app again. You may not need this every time.</p>

      <h2>9. Refresh your apps</h2>
      <p>Apps signed with a free Apple Account expire after about seven days. To renew them, connect LocalDevVPN, open a-Shell mini and run:</p>
      <Cmd>sibootx refresh</Cmd>
      <p>Look for a success message such as <strong>Refreshed VELORA, LiveContainer.</strong></p>
      <p>To open siboot X again and see how long each app has left under <strong>My Apps</strong>, run:</p>
      <Cmd>sibootx</Cmd>
      <p>Only apps installed or added through siboot X are refreshed.</p>

      <h2>10. Make a refresh shortcut</h2>
      <p>In Shortcuts, create a new shortcut called <strong>Auto Refresh Apps</strong> with these actions:</p>
      <Table head={['Order', 'Action', 'Setting']} rows={[
        ['1', 'Set VPN', 'Connect LocalDevVPN'],
        ['2', 'Wait', '10 seconds'],
        ['3', 'Execute Command (a-Shell mini)', <><code>sibootx refresh</code>, with “Open the app” on</>],
        ['4', 'Show Result', 'Optional'],
      ]} />
      <p>Save it, then run it once by hand to check that it works.</p>

      <h2>11. Refresh every day automatically</h2>
      <Steps items={[
        <>In Shortcuts, open <strong>Automation</strong> and create a new personal automation.</>,
        <>Choose <strong>Time of Day</strong>, pick a time such as 2:00 AM, and set it to repeat daily.</>,
        <>Choose <strong>Run Immediately</strong>.</>,
        <>Pick the <strong>Auto Refresh Apps</strong> shortcut and save.</>,
      ]} />
      <p>You can add a Wi-Fi check before the refresh to make it more reliable.</p>
      <div className="callout"><strong>Test it first.</strong> iOS may not run this while the device is locked. Try it with the screen locked before you rely on it.</div>

      <h2>12. Add siboot X to your Home Screen</h2>
      <Steps items={[
        <>Create a new shortcut called <strong>siboot X</strong>.</>,
        'Add the action that connects LocalDevVPN, then a short wait.',
        <>Add a-Shell mini's <strong>Execute Command</strong> with <code>sibootx</code>, and turn on “Open the app”.</>,
        <>Open the shortcut's details and choose <strong>Add to Home Screen</strong>. Pick an icon if you like.</>,
      ]} />

      <h2>13. More apps with LiveContainer</h2>
      <p>A free account allows three sideloaded apps at once. siboot X runs inside a-Shell mini, so it does not use one. For example: VELORA, INKU and LiveContainer, which can run more compatible apps inside it.</p>
      <p>Download the standalone IPA from <Ext href="https://github.com/LiveContainer/LiveContainer/releases/latest">LiveContainer releases</Ext> and install it with siboot X. If you already have LiveContainer, back up its data first, and keep the same bundle identifier and signing identity if you can.</p>

      <h2>14. Using both an iPhone and an iPad</h2>
      <p>You can repeat this on a compatible iPad, but signing separately with the same free Apple Account can cause certificate conflicts. Consider one Apple Account for signing on the iPhone and another for the iPad. Your main iCloud account does not need to change.</p>
      <p>Some signing tools can also move your existing certificate and private key between devices securely. Never revoke a certificate another device is using.</p>

      <h2>15. If something goes wrong</h2>
      <h3>HTTP 503, Service Temporarily Unavailable</h3>
      <p>Usually Apple sign-in or the anisette server. Check the anisette setting, try another server you trust, don't keep retrying the sign-in, and check the project's GitHub for updates.</p>
      <h3>Request timed out</h3>
      <p>Check your internet, reconnect LocalDevVPN, make sure a-Shell mini has Local Network permission, and keep it open while signing.</p>
      <h3>Maximum number of installed apps reached</h3>
      <p>You have three sideloaded apps already. Back up its data, then remove one you don't need.</p>
      <h3>Certificate error 7460</h3>
      <p>Apple may be refusing another development certificate. Look at your existing certificates before revoking anything.</p>
      <h3>The refresh shortcut fails</h3>
      <p>Check LocalDevVPN is connected, make the wait longer, make sure the a-Shell mini action opens the app, and run it by hand. iOS may be blocking it while locked.</p>
      <h3>An app is missing from the refresh list</h3>
      <p>Apps installed with other tools may not show up. Import the original IPA into siboot X, keeping the same bundle identifier, after backing up the app's data.</p>

      <h2>16. Questions</h2>
      <div className="faq">
        {QA.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
      </div>

      <h2>Credits</h2>
      <p>This guide uses projects made by the community:</p>
      <List items={[
        <><Ext href={SIBOOT}>siboot X</Ext> by iamgasgass</>,
        <><Ext href="https://github.com/FrizzleM/siboot">The original siboot</Ext> by FrizzleM</>,
        <><Ext href="https://github.com/iamgasgass/iLoaderX">iLoader X</Ext> and its <Ext href="https://iamgasgass.github.io/iLoaderX/install.html">installation guide</Ext></>,
        'a-Shell mini, LocalDevVPN and LiveContainer',
      ]} />
      <p>VELORA is not affiliated with Apple or with the developers of these sideloading tools.</p>
      <p><a className="btn" href="#/download">Download VELORA</a> <a className="btn" href="#/install">Other ways to install</a></p>
    </Page>
  )
}
