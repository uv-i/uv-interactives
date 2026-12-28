'use client';

import { useState } from 'react';

/**
 * Idea Forge — playful AI game-concept generator. Calls /api/leo (forge task);
 * the Gemini key stays server-side. Degrades to an honest message when offline.
 */
export function IdeaForge() {
  const [prompt, setPrompt] = useState('');
  const [idea, setIdea] = useState('');
  const [loading, setLoading] = useState(false);

  const generate = async (e: React.FormEvent) => {
    e.preventDefault();
    const input = prompt.trim();
    if (!input || loading) return;
    setLoading(true);
    setIdea('');
    try {
      const res = await fetch('/api/leo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task: 'forge', input }),
      });
      const data = await res.json();
      setIdea(data.text ?? 'No idea came back. Try again in a moment.');
    } catch {
      setIdea('No idea came back. Try again in a moment.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="clay grid gap-8 p-7 sm:p-10 md:grid-cols-2">
      <form onSubmit={generate}>
        <h2 className="text-4xl">Stuck for an idea?</h2>
        <label htmlFor="forge" className="mb-5 mt-3 block text-lg text-pearl/90">Name a mood or two genres, and the AI writes you a small game to prototype.</label>
        <input id="forge" maxLength={200} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="cyberpunk farming sim" className="field" />
        <button type="submit" disabled={loading} className="btn btn-gold mt-5">{loading ? 'Thinking…' : 'Give me an idea'}</button>
      </form>
      <div aria-live="polite" className="field flex min-h-[200px] flex-col justify-center p-6">
        {idea ? <div className="grid gap-3 text-lg">{idea.split('\n').filter((l) => l.trim()).map((line, i) => {
          const m = line.match(/^\W*([A-Z ]+):\W*(.+)$/);   // "BUILD FIRST: a cube that…"
          if (!m) return <p key={i}>{line}</p>;
          return m[1] === 'TITLE' ? <h3 key={i} className="text-3xl">{m[2]}</h3>
            : <p key={i}><b className="text-gold">{m[1][0] + m[1].slice(1).toLowerCase()}:</b> {m[2]}</p>;
        })}</div>
          : <p className="text-center text-pearl/80">{loading ? 'Mixing it up…' : 'Your game idea lands here.'}</p>}
      </div>
    </section>
  );
}
