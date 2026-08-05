<script lang="ts">
  import { ArrowRight, Building2, FileCheck2, ShieldCheck, BarChart3, MessagesSquare, Clock3 } from '@lucide/svelte';
  const features = [
    { icon: Building2, title: 'Guided registration', description: 'A clear, step-by-step application tailored to your type of business.' },
    { icon: FileCheck2, title: 'Document management', description: 'Upload, replace, and track required compliance documents securely.' },
    { icon: Clock3, title: 'Expiry reminders', description: 'See upcoming expiries early and keep your supplier status in good standing.' },
    { icon: MessagesSquare, title: 'Direct communication', description: 'Keep procurement conversations and requests together in one thread.' },
    { icon: ShieldCheck, title: 'Protected information', description: 'Role-based access and Row Level Security protect supplier records.' },
    { icon: BarChart3, title: 'Application visibility', description: 'Follow each review milestone and always know what happens next.' }
  ];
</script>

<svelte:head><title>Become an RTG Supplier</title></svelte:head>

<section class="hero">
  <nav class="public-nav">
    <div class="container split">
      <a href="/" class="brand"><img class="brand-logo" src="/RTG%20Logo.png" alt="RTG Logo"/><span>Supplier Portal</span></a>
      <div class="cluster">
        <a class="small" href="/vendor/login">Supplier login</a>
        <form method="POST" action="/register?/startNew"><button class="btn sm" type="submit">Register now</button></form>
      </div>
    </div>
  </nav>
  <div class="container">
    <div class="hero-copy">
      <p class="eyebrow" style="color:#f0d7a7">Rainbow Tourism Group Procurement</p>
      <h1>Build the future of hospitality <em>with us.</em></h1>
      <p>Register your business, submit compliance documents, and manage your relationship with one of Zimbabwe's leading hospitality groups—all in one secure place.</p>
      <div class="hero-actions">
        <form method="POST" action="/register?/startNew"><button class="btn" type="submit">Start registration <ArrowRight size={18}/></button></form>
        <a class="btn secondary" href="/vendor/login">Continue an application</a>
      </div>
    </div>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="section-head">
      <p class="eyebrow">A simpler supplier journey</p>
      <h2>Everything you need, from first application to ongoing compliance.</h2>
    </div>
    <div class="grid-3">
      {#each features as item}
        {@const Icon = item.icon}
        <article class="card feature">
          <div class="icon"><Icon size={22}/></div>
          <h3>{item.title}</h3>
          <p class="muted">{item.description}</p>
        </article>
      {/each}
    </div>
  </div>
</section>

<section class="section" style="background:#eaf4f8">
  <div class="container split" style="align-items:end;flex-wrap:wrap">
    <div class="section-head" style="margin:0">
      <p class="eyebrow">Ready to work with RTG?</p>
      <h2>Start your supplier registration today.</h2>
      <p class="muted">You can save your progress and return whenever you need to.</p>
    </div>
    <form method="POST" action="/register?/startNew"><button class="btn" type="submit">Create supplier account <ArrowRight size={18}/></button></form>
  </div>
</section>

<footer style="background:#06172d;color:#a9bdcd;padding:35px 0">
  <div class="container split small">
    <span>© {new Date().getFullYear()} Rainbow Tourism Group</span>
    <a href="/admin/login">Procurement administration</a>
  </div>
</footer>
