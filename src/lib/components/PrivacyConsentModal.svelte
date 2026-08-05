<script lang="ts">
  import { LockKeyhole, ShieldCheck } from '@lucide/svelte';
  let { onAccept, onDecline }: { onAccept: () => void; onDecline: () => void } = $props();
</script>

<div class="consent-backdrop" role="presentation">
  <div class="consent-modal" role="dialog" aria-modal="true" aria-labelledby="consent-title">
    <header class="consent-head">
      <span class="consent-icon"><ShieldCheck size={24}/></span>
      <div>
        <h2 id="consent-title">Data Protection &amp; Privacy Consent</h2>
        <p>Rainbow Tourism Group (RTG) is committed to protecting your privacy and personal information. By proceeding with registration, you consent to the following:</p>
      </div>
    </header>

    <div class="consent-copy">
      <section><h3>1. Information Collection</h3><p>We collect and process your business information including company details, contact information, registration documents, and other data necessary for supplier registration and qualification.</p></section>
      <section><h3>2. Use of Information</h3><p>Your information will be used to:</p><ul><li>Process and evaluate your supplier registration application</li><li>Maintain your supplier profile and account</li><li>Communicate important updates and notifications</li><li>Comply with legal and regulatory requirements</li><li>Improve our procurement processes and services</li></ul></section>
      <section><h3>3. Data Security</h3><p>We implement appropriate technical and organizational measures to protect your personal data against unauthorized access, alteration, disclosure, or destruction.</p></section>
      <section><h3>4. Data Sharing</h3><p>Your information may be shared with authorized RTG personnel and relevant departments solely for procurement and supplier management purposes. We do not sell or share your data with third parties for marketing purposes.</p></section>
      <section><h3>5. Data Retention</h3><p>We retain your information for as long as necessary to fulfill the purposes outlined above and comply with legal obligations. Rejected applications may be retained for 30 days before being permanently deleted.</p></section>
      <section><h3>6. Your Rights</h3><p>You have the right to:</p><ul><li>Access and review your personal data</li><li>Request corrections to inaccurate information</li><li>Request deletion of your data, subject to legal requirements</li><li>Withdraw consent at any time, which may affect your registration</li></ul></section>
      <section><h3>7. Supplier Code of Conduct</h3><p>By registering as an RTG supplier, you commit to operate in alignment with RTG’s Supplier Code of Conduct. Key expectations include:</p><ul><li>Compliance with all applicable laws and regulations</li><li>Fair labour practices, including no forced labour, child labour, or discrimination</li><li>Safe and healthy working conditions for employees and contractors</li><li>Ethical business conduct, including anti-bribery and anti-corruption practices</li><li>Responsible sourcing and sustainable operations that reduce environmental harm</li><li>Accurate records, truthful declarations, and cooperation during due diligence reviews</li></ul></section>
      <section><h3>8. Contact</h3><p>For questions about this privacy policy or to exercise your rights, please contact our procurement team at <a href="mailto:procurement@rtg.com">procurement@rtg.com</a>.</p></section>
      <div class="consent-notice"><LockKeyhole size={18}/><strong>By clicking “I Accept,” you acknowledge that you have read, understood, and agree to the data protection terms and supplier conduct expectations described above.</strong></div>
    </div>

    <footer><button class="btn secondary" type="button" onclick={onDecline}>Decline</button><button class="btn" type="button" onclick={onAccept}>I Accept</button></footer>
  </div>
</div>

<style>
  .consent-backdrop { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; padding: 22px; background: rgba(4, 16, 31, .78); backdrop-filter: blur(3px); }
  .consent-modal { width: min(760px, 100%); max-height: min(850px, calc(100vh - 44px)); display: grid; grid-template-rows: auto minmax(0, 1fr) auto; overflow: hidden; background: white; border-radius: 16px; box-shadow: 0 26px 80px rgba(0,0,0,.34); }
  .consent-head { display: flex; gap: 15px; padding: 24px 26px 18px; border-bottom: 1px solid var(--line); }
  .consent-head h2 { color: var(--navy); font-size: 1.35rem; }
  .consent-head p { margin: 7px 0 0; color: var(--muted); font-size: .9rem; }
  .consent-icon { width: 43px; height: 43px; flex: 0 0 43px; display: grid; place-items: center; border-radius: 50%; background: #fff1ce; color: #9b6200; }
  .consent-copy { overflow-y: auto; padding: 20px 27px; display: grid; gap: 17px; color: #536074; }
  .consent-copy section { display: grid; gap: 5px; }
  .consent-copy h3 { color: #29364a; font-size: .94rem; letter-spacing: 0; }
  .consent-copy p { margin: 0; font-size: .88rem; line-height: 1.55; }
  .consent-copy ul { margin: 3px 0 0; padding-left: 22px; font-size: .88rem; line-height: 1.65; }
  .consent-copy a { color: var(--blue); text-decoration: underline; }
  .consent-notice { display: flex; align-items: flex-start; gap: 10px; padding: 13px; border: 1px solid #efd48d; border-radius: 9px; background: #fff9e9; color: #72500a; font-size: .84rem; line-height: 1.5; }
  .consent-notice :global(svg) { flex: 0 0 auto; margin-top: 2px; }
  footer { display: flex; flex-direction: row-reverse; gap: 10px; padding: 15px 25px; background: #f5f7f9; border-top: 1px solid var(--line); }
  @media (max-width: 560px) { .consent-backdrop { padding: 10px; } .consent-modal { max-height: calc(100vh - 20px); } .consent-head, .consent-copy { padding-left: 18px; padding-right: 18px; } footer .btn { flex: 1; } }
</style>
