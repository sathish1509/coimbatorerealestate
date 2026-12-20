import React from 'react';
import { Helmet } from 'react-helmet-async';
import { useApp } from '@/shared/context/AppContext';
import { PageShell } from '@/shared/components/layout/PageShell';

export default function PrivacyPage() {
  const { settings } = useApp();

  const sections = [
    {
      title: 'What I collect',
      body: 'Your name, phone number, email (optional), your enquiry details, and—once you sign in—which land listings you view and when you view them.',
    },
    {
      title: 'Why I collect it',
      body: 'Only to contact you about your enquiries, follow up on lands you are interested in, arrange site visits, and improve our listings.',
    },
    {
      title: 'How it is stored & who sees it',
      body: 'In your account, you see only your own enquiries, saved lands, and profile. To manage follow-ups, the owner keeps a customer tag, private follow-up notes, and a next follow-up date that only the owner can access. View records older than 18 months are automatically deleted.',
    },
    {
      title: 'Sharing',
      body: 'I do not sell or share your details with third parties for marketing, and no third-party analytics trackers are used.',
    },
    {
      title: 'Your choices & deletion',
      body: 'You can request deletion at any time by using Delete my account in your Profile or by calling or messaging the owner. Deleting your account removes your profile, saved lands, view history, and login phone number, and anonymises any past enquiry records. Deleted data may remain in routine backups until they expire.',
    },
    {
      title: 'Contact',
      body: `${settings.phone} · ${settings.email} · Coimbatore, Tamil Nadu`,
    },
  ];

  return (
    <PageShell>
      <Helmet>
        <title>Privacy Policy — {settings.business_name}</title>
        <meta name="description" content={`Privacy policy for ${settings.business_name}.`} />
      </Helmet>

      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-10 pb-20">
        <div className="max-w-[720px]">
          <h1 className="font-serif font-medium text-[clamp(34px,5vw,48px)] leading-tight text-[#1B1F1D]">
            Privacy policy
          </h1>
          <div className="text-xs text-[#5E6A64] mt-2 mb-7">Last updated: December 2026</div>

          <div className="space-y-5">
            {sections.map((s) => (
              <section key={s.title}>
                <h2 className="font-serif text-[22px] font-semibold text-[#12332A] mb-1">
                  {s.title}
                </h2>
                <p className="text-sm text-[#5E6A64] leading-relaxed">{s.body}</p>
              </section>
            ))}
          </div>
        </div>
      </div>
    </PageShell>
  );
}

