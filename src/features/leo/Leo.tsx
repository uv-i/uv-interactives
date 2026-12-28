'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Send, X } from 'lucide-react';
import { chatbot } from '@/content/data/chatbot';
import Image from 'next/image';

type ChatMsg = { role: 'user' | 'assistant'; text: string; links?: PageLink[] };
type PageLink = { route: string; label: string };

const CYCLE_MS = 90_000;

function shuffleIndices(len: number): number[] {
  const arr = Array.from({ length: len }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const PAGE_LINKS: { keywords: string[]; route: string; label: string }[] = [
  { keywords: ['dev lab', '/lab', 'teaching', 'unity tutorial', 'coin rush', 'oop pillars', 'learn'], route: '/lab', label: 'Dev Lab' },
  { keywords: ['guess in 10', 'mergeverse', 'uv originals', 'our games', 'games page', 'in development'], route: '/games', label: 'Games' },
  { keywords: ['contact', 'get in touch', 'reach out', 'send a message', 'email'], route: '/contact', label: 'Contact' },
];

function extractLinks(text: string): PageLink[] {
  const lower = text.toLowerCase();
  const found: PageLink[] = [];
  for (const p of PAGE_LINKS) {
    if (p.keywords.some((k) => lower.includes(k)) && !found.find((f) => f.route === p.route)) {
      found.push({ route: p.route, label: p.label });
    }
  }
  return found;
}

export function Leo() {
  const router = useRouter();
  const pathname = usePathname();

  const [open, setOpen] = useState(false);
  const [showBubble, setShowBubble] = useState(false);
  const [factIndex, setFactIndex] = useState(0);
  const [messages, setMessages] = useState<ChatMsg[]>([
    { role: 'assistant', text: chatbot.intros[0] },
  ]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const box = useRef<HTMLDivElement>(null), field = useRef<HTMLInputElement>(null), launcher = useRef<HTMLButtonElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const queueRef = useRef<number[]>([]);
  const cycleRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, open]);

  // Small screens: the button steps aside while you read down, and is back as soon as you scroll up.
  const [away, setAway] = useState(false);
  useEffect(() => {
    let last = scrollY;
    const move = () => { if (Math.abs(scrollY - last) < 12) return; setAway(scrollY > last && scrollY > 120); last = scrollY; };
    addEventListener('scroll', move, { passive: true }); return () => removeEventListener('scroll', move);
  }, []);

  // Into the chat when it opens, back to the lion on Escape. On a phone the box itself is focused: the text field would throw the keyboard up.
  useEffect(() => {
    if (!open) return;
    (matchMedia('(pointer: coarse)').matches ? box : field).current?.focus({ preventScroll: true });
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); launcher.current?.focus(); } };
    addEventListener('keydown', esc); return () => removeEventListener('keydown', esc);
  }, [open]);

  // Idle teaser bubble — Fisher-Yates queue, advances every CYCLE_MS.
  useEffect(() => {
    if (open) return;
    if (pathname === '/lab' || pathname === '/games') return;

    const advance = () => {
      if (queueRef.current.length === 0) queueRef.current = shuffleIndices(chatbot.facts.length);
      setFactIndex(queueRef.current.shift()!);
    };

    const idle = setTimeout(() => {
      advance();
      setShowBubble(true);
      cycleRef.current = setInterval(advance, CYCLE_MS);
    }, 6000);

    return () => {
      clearTimeout(idle);
      if (cycleRef.current) { clearInterval(cycleRef.current); cycleRef.current = null; }
    };
  }, [open, pathname]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || typing) return;
    const history = messages.map(({ role, text: t }) => ({ role, text: t }));
    setMessages((m) => [...m, { role: 'user', text }]);
    setInput('');
    setTyping(true);
    try {
      const res = await fetch('/api/leo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task: 'chat', input: text, history }),
      });
      const data = await res.json();
      const reply = data.text ?? "Leo's quiet right now -- try the Contact page!";
      setMessages((m) => [...m, { role: 'assistant', text: reply, links: extractLinks(reply) }]);
    } catch {
      setMessages((m) => [...m, { role: 'assistant', text: "Leo can't connect right now. Try the Contact page!" }]);
    } finally {
      setTyping(false);
    }
  };

  const dismiss = () => {
    if (cycleRef.current) { clearInterval(cycleRef.current); cycleRef.current = null; }
    setShowBubble(false);
  };

  const fact = chatbot.facts[factIndex];
  const go = (route: string) => { router.push(route); setOpen(false); setShowBubble(false); };

  const lion = <Image src="/uv-mark.png" alt="" width={24} height={38} />;
  return (
    <>
      <AnimatePresence>
        {showBubble && !open && fact && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} className="clay fixed bottom-28 right-6 z-40 hidden w-72 p-5 md:block [@media(max-height:520px)]:!hidden">
            <button type="button" aria-label="Dismiss" onClick={dismiss} className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full hover:text-gold"><X className="h-4 w-4" /></button>
            <p className="mb-1 font-bold text-gold">Leo</p>
            <p key={factIndex} className="pr-4">{fact.text}</p>
            <button type="button" className="link mt-2" onClick={() => { dismiss(); if (fact.route) go(fact.route); else setOpen(true); }}>{fact.routeLabel ?? 'Ask Leo'}</button>
          </motion.div>
        )}
      </AnimatePresence>

      <button ref={launcher} type="button" aria-label={open ? 'Close Leo' : 'Ask Leo, the guide'} aria-expanded={open} onClick={() => { setOpen(!open); setShowBubble(false); }} className="btn btn-gold leo-btn fixed bottom-6 right-6 z-40 h-16 w-16 rounded-full p-0" data-away={(away && !open) || undefined}>
        {open ? <X /> : lion}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div ref={box} tabIndex={-1} role="dialog" aria-label="Chat with Leo" initial={{ opacity: 0, y: 24, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 24, scale: 0.96 }}
            className="clay fixed leo-box bottom-28 right-6 z-40 flex h-[min(28rem,calc(100dvh-13rem))] w-[min(23rem,calc(100vw-3rem))] flex-col overflow-hidden">
            <div className="flex items-center gap-3 px-5 pb-3 pt-5">{lion}<div><p className="text-xl font-extrabold leading-tight">Leo</p><p className="text-pearl/90">AI guide to this site</p></div></div>
            <div role="log" aria-label="Messages" tabIndex={0} className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-5 py-2">
              {messages.map((m, i) => (
                <div key={i} className={m.role === 'user' ? 'text-right' : ''}>
                  <span className={`inline-block max-w-[88%] whitespace-pre-wrap rounded-2xl px-4 pb-2 pt-2.5 text-left ${m.role === 'user' ? 'bg-[#ffa21f] text-ink' : 'bg-[--well]'}`}>{m.text}</span>
                  {m.links?.length ? <div className="mt-2 flex flex-wrap gap-2">{m.links.map((l) => <button key={l.route} type="button" onClick={() => go(l.route)} className="pill">{l.label}</button>)}</div> : null}
                </div>
              ))}
              {typing && <p className="text-pearl/90">Leo is typing…</p>}
              <div ref={endRef} />
            </div>
            <form onSubmit={send} className="flex items-center gap-2 p-4">
              <input ref={field} value={input} onChange={(e) => setInput(e.target.value)} maxLength={1000} placeholder="Ask about the site or making games" aria-label="Message Leo" className="field" />
              <button type="submit" disabled={typing} aria-label="Send" className="pill btn-gold w-12 shrink-0 px-0"><Send /></button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
