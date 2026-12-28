'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Send, Sparkles } from 'lucide-react';
import { studioConfig } from '@/content/data/config';

const SERVICE_ID = process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID ?? '';
const TEMPLATE_ID = process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID ?? '';
const PUBLIC_KEY = process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY ?? '';

type Form = { name: string; email: string; subject: string; message: string };
const EMPTY: Form = { name: '', email: '', subject: '', message: '' };

/**
 * Contact form — sends via EmailJS REST (client-side; public keys only).
 * Submissions land in the studio inbox using the existing EmailJS template.
 */
export function ContactForm() {
  const [form, setForm] = useState<Form>(EMPTY);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(false);
  const [polishing, setPolishing] = useState(false);
  const [polished, setPolished] = useState<'' | 'done' | 'failed'>('');
  const thanks = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (sent) thanks.current?.focus(); }, [sent]);   // the form is gone: say so to a screen reader

  // Rewrite the message via the server AI route (key stays server-side).
  const polish = async () => {
    if (!form.message.trim() || polishing) return;
    setPolishing(true);
    setPolished('');
    try {
      const res = await fetch('/api/leo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task: 'polish', input: form.message }),
      });
      const data = await res.json();
      if (data.text) setForm((p) => ({ ...p, message: data.text }));
      setPolished(data.text ? 'done' : 'failed');
    } catch {
      setPolished('failed'); // the original message stays in the box
    } finally {
      setPolishing(false);
    }
  };

  const change = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => setForm((p) => ({ ...p, [e.target.name]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError(false);
    try {
      const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: SERVICE_ID,
          template_id: TEMPLATE_ID,
          user_id: PUBLIC_KEY,
          template_params: {
            name: form.name,
            email: form.email,
            subject: form.subject,
            message: form.message,
          },
        }),
      });
      if (!res.ok) throw new Error('send failed');
      setSent(true);
      setForm(EMPTY);
    } catch {
      setError(true);
    } finally {
      setSending(false);
    }
  };

  if (sent) return (
    <div className="clay grid place-items-center gap-4 p-10 text-center">
      <h2 ref={thanks} tabIndex={-1} className="text-3xl outline-none">Message sent</h2>
      <p className="text-lg text-pearl/90">Thanks for writing. You’ll get a reply by email.</p>
      <div className="flex flex-wrap justify-center gap-3"><Link href="/games" className="btn btn-gold">See the games</Link><button type="button" onClick={() => setSent(false)} className="btn">Send another</button></div>
    </div>
  );

  const input = (name: 'name' | 'email' | 'subject', label: string, type = 'text', auto = 'off') => (
    <label className="grid gap-1.5 font-bold">{label}
      <input name={name} type={type} autoComplete={auto} value={form[name]} onChange={change} required className="field font-medium" />
    </label>
  );
  return (
    <form className="clay grid gap-5 p-7 sm:p-9" onSubmit={submit}>
      <div className="grid gap-5 sm:grid-cols-2">
        {input('name', 'Your name', 'text', 'name')}
        {input('email', 'Your email', 'email', 'email')}
      </div>
      {input('subject', 'Subject')}
      <label className="grid gap-1.5 font-bold">Message
        <textarea name="message" rows={6} value={form.message} onChange={change} required className="field font-medium" />
      </label>
      {error ? <p role="alert" className="rounded-2xl bg-[#ffe9e4] px-4 pb-2 pt-3 font-bold text-[#8c1d2f]">That didn’t send. Please email {studioConfig.contactEmail} instead.</p> : null}
      {/* Always on the page, or a screen reader misses the change. */}
      <p role="status" className={polished === 'failed' ? 'font-bold text-pearl/90' : 'sr-only'}>{polished === 'failed' ? 'Couldn’t tidy it up just now. Your message is unchanged, and you can still send it.' : polished === 'done' ? 'Your message has been rewritten. Read it before you send it.' : ''}</p>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={sending} className="btn btn-gold"><Send />{sending ? 'Sending…' : 'Send message'}</button>
        <button type="button" onClick={polish} disabled={polishing || !form.message.trim()} className="btn"><Sparkles />{polishing ? 'Rewriting…' : 'Tidy up my writing'}</button>
      </div>
    </form>
  );
}
