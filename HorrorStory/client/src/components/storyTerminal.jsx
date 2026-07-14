import { useEffect, useRef, useState, useCallback } from "react";
import "./terminal.css";

const SUGGESTIONS = [
  "A small town where everyone forgets your name at midnight.",
  "An abandoned hospital with a pager that still beeps your number.",
  "A mirror that moves even when you don't.",
  "A shadow appears in photos but not in real life.",
];

export default function StoryTerminal() {
  const [sessions, setSessions] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [readProgress, setReadProgress] = useState(0);
  const [toast, setToast] = useState(null);

  const chatRef = useRef(null);
  const activeSession = sessions.find((s) => s.id === activeId);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  const newChat = () => {
    const newSession = { id: Date.now(), title: "New Story", messages: [] };
    setSessions((prev) => [newSession, ...prev]);
    setActiveId(newSession.id);
    setSidebarOpen(false);
  };

  useEffect(() => {
    if (sessions.length === 0) newChat();
  }, []);

  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [activeSession?.messages]);

  const handleScroll = useCallback(() => {
    const el = chatRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    const max = scrollHeight - clientHeight;
    setReadProgress(max > 0 ? (scrollTop / max) * 100 : 0);
  }, []);

  const deleteChat = (id) => {
    const updated = sessions.filter((s) => s.id !== id);
    setSessions(updated);
    if (id === activeId) setActiveId(updated.length ? updated[0].id : null);
  };

  const sendMessage = async (overridePrompt) => {
    const prompt = (overridePrompt ?? input).trim();
    if (!prompt || loading || !activeSession) return;

    if (!overridePrompt) setInput("");

    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeId
          ? {
              ...s,
              messages: [...s.messages, { role: "user", content: prompt }],
              title: s.messages.length === 0 ? prompt.slice(0, 30) + (prompt.length > 30 ? "…" : "") : s.title,
            }
          : s
      )
    );
    setLoading(true);

    try {
      const res = await fetch("http://localhost:5000/api/story/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const data = await res.json();
      const story = data.story;

      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeId
            ? { ...s, messages: [...s.messages, { role: "assistant", content: "" }] }
            : s
        )
      );

      let i = 0;
      const interval = setInterval(() => {
        i++;
        setSessions((prev) =>
          prev.map((s) => {
            if (s.id !== activeId) return s;
            const msgs = [...s.messages];
            const lastIndex = msgs.length - 1;
            msgs[lastIndex].content = story.slice(0, i);
            return { ...s, messages: msgs };
          })
        );
        if (i >= story.length) {
          clearInterval(interval);
          setLoading(false);
        }
      }, 12);
    } catch {
      setLoading(false);
    }
  };

  const suggestPrompt = () => {
    const s = SUGGESTIONS[Math.floor(Math.random() * SUGGESTIONS.length)];
    setInput(s);
  };

  const copyText = (text) => {
    navigator.clipboard.writeText(text);
    showToast("Copied to clipboard");
  };

  const copyLast = () => {
    const last = activeSession?.messages.slice().reverse().find((m) => m.role === "assistant");
    if (last) copyText(last.content);
  };

  const downloadStory = (text, index) => {
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nightmare-script-${index + 1}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Story downloaded");
  };

  const shareStory = async (text) => {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Nightmare Script", text });
        showToast("Shared successfully");
      } catch {
        copyText(text);
      }
    } else {
      copyText(text);
    }
  };

  const regenerateStory = (msgIndex) => {
    if (loading) return;
    const msgs = activeSession?.messages ?? [];
    let userPrompt = null;
    for (let i = msgIndex - 1; i >= 0; i--) {
      if (msgs[i].role === "user") {
        userPrompt = msgs[i].content;
        break;
      }
    }
    if (userPrompt) sendMessage(userPrompt);
  };

  const clearChat = () => {
    setSessions((prev) =>
      prev.map((s) => (s.id === activeId ? { ...s, messages: [] } : s))
    );
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const hasMessages = (activeSession?.messages.length ?? 0) > 0;

  return (
    <div className="layout">
      {toast && <div className="toast">{toast}</div>}

      {/* NAVBAR */}
      <nav className="navbar">
        <div className="navbar__brand">
          <button className="navbar__menu" onClick={() => setSidebarOpen(!sidebarOpen)} aria-label="Toggle history">
            <span /><span /><span />
          </button>
          <div className="navbar__logo">
            <span className="navbar__logo-icon">☠</span>
            <div>
              <h1 className="navbar__title">Nightmare Script</h1>
              <p className="navbar__tagline">AI Horror Story Generator</p>
            </div>
          </div>
        </div>
        <div className="navbar__actions">
          <button className="btn-ghost" onClick={suggestPrompt}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"/></svg>
            Inspire Me
          </button>
          <button className="btn-ghost" onClick={copyLast} disabled={!hasMessages}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
            Copy
          </button>
          <button className="btn-ghost" onClick={clearChat} disabled={!hasMessages}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>
            Clear
          </button>
          <button className="btn-glow" onClick={newChat}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14M5 12h14"/></svg>
            <span className="btn-label">New Story</span>
          </button>
        </div>
      </nav>

      <div className="layout__body">
        {/* SIDEBAR / HISTORY */}
        <aside className={`sidebar ${sidebarOpen ? "sidebar--open" : ""}`}>
          <div className="sidebar__header">
            <h2 className="sidebar__heading">Story Archives</h2>
            <span className="sidebar__count">{sessions.length} session{sessions.length !== 1 ? "s" : ""}</span>
          </div>
          <button className="sidebar__new" onClick={newChat}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14M5 12h14"/></svg>
            New Story
          </button>
          <div className="sidebar__list">
            {sessions.map((s) => (
              <div key={s.id} className={`sidebar__item ${s.id === activeId ? "active" : ""}`}>
                <button className="sidebar__text" onClick={() => { setActiveId(s.id); setSidebarOpen(false); }}>
                  <span className="sidebar__item-icon">📜</span>
                  <span className="sidebar__item-title">{s.title}</span>
                  <span className="sidebar__item-meta">{s.messages.length} msg{s.messages.length !== 1 ? "s" : ""}</span>
                </button>
                <button className="sidebar__delete" onClick={() => deleteChat(s.id)} aria-label="Delete session">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
                </button>
              </div>
            ))}
          </div>
        </aside>

        {sidebarOpen && <div className="sidebar__overlay" onClick={() => setSidebarOpen(false)} />}

        {/* MAIN */}
        <main className="main">
          {/* READING PROGRESS */}
          {hasMessages && (
            <div className="read-progress" aria-hidden="true">
              <div className="read-progress__bar" style={{ width: `${readProgress}%` }} />
            </div>
          )}

          {/* CHAT / STORY AREA */}
          <div className="chat" ref={chatRef} onScroll={handleScroll}>
            {/* HERO — shown when no messages */}
            {!hasMessages && (
              <section className="hero">
                <div className="hero__badge">Powered by AI</div>
                <h2 className="hero__title">Enter the Darkness</h2>
                <p className="hero__subtitle">
                  Craft bone-chilling horror stories with cinematic prose.
                  Describe your nightmare — we'll bring it to life.
                </p>
                <div className="hero__prompts">
                  {SUGGESTIONS.map((s, i) => (
                    <button key={i} className="hero__prompt-card" onClick={() => setInput(s)}>
                      <span className="hero__prompt-num">0{i + 1}</span>
                      <span>{s}</span>
                    </button>
                  ))}
                </div>
                <div className="hero__stats">
                  <div className="hero__stat">
                    <span className="hero__stat-value">300</span>
                    <span className="hero__stat-label">Max Characters</span>
                  </div>
                  <div className="hero__stat-divider" />
                  <div className="hero__stat">
                    <span className="hero__stat-value">∞</span>
                    <span className="hero__stat-label">Stories</span>
                  </div>
                  <div className="hero__stat-divider" />
                  <div className="hero__stat">
                    <span className="hero__stat-value">AI</span>
                    <span className="hero__stat-label">Powered</span>
                  </div>
                </div>
              </section>
            )}

            {/* MESSAGES */}
            {activeSession?.messages.map((msg, i) => {
              const isTyping = msg.role === "assistant" && loading && i === activeSession.messages.length - 1;
              const isComplete = msg.role === "assistant" && msg.content && !isTyping;

              if (msg.role === "user") {
                return (
                  <div key={i} className="message message--user fade-in">
                    <div className="message__label">Your Prompt</div>
                    <div className="message__bubble message__bubble--user">
                      <p>{msg.content}</p>
                    </div>
                  </div>
                );
              }

              return (
                <div key={i} className="message message--story fade-in">
                  <div className="story-card glass-card">
                    <div className="story-card__header">
                      <div className="story-card__badge">
                        <span className="story-card__pulse" />
                        Horror Story
                      </div>
                      <div className={`story-card__count ${msg.content.length > 300 ? "warning" : ""}`}>
                        {msg.content.length}/300
                      </div>
                    </div>
                    <div className="story-card__body">
                      <p className="story-card__text">
                        {msg.content}
                        {isTyping && <span className="cursor">▌</span>}
                      </p>
                    </div>
                    {isComplete && (
                      <div className="story-card__actions">
                        <button className="action-btn" onClick={() => copyText(msg.content)} title="Copy">
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
                          Copy
                        </button>
                        <button className="action-btn" onClick={() => downloadStory(msg.content, i)} title="Download">
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>
                          Download
                        </button>
                        <button className="action-btn" onClick={() => shareStory(msg.content)} title="Share">
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.59 13.51l6.83 3.98M15.41 6.51l-6.82 3.98"/></svg>
                          Share
                        </button>
                        <button className="action-btn action-btn--accent" onClick={() => regenerateStory(i)} title="Regenerate">
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 4v6h6M23 20v-6h-6"/><path d="M20.49 9A9 9 0 005.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 013.51 15"/></svg>
                          Regenerate
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {loading && !activeSession?.messages.some((m, i) => m.role === "assistant" && i === activeSession.messages.length - 1) && (
              <div className="loading-indicator fade-in">
                <div className="loading-indicator__dots">
                  <span /><span /><span />
                </div>
                <p>Summoning your nightmare…</p>
              </div>
            )}
          </div>

          {/* INPUT */}
          <div className="input-area glass-card">
            <div className="input-area__wrapper">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Describe your horror scenario… (Enter to send, Shift+Enter for new line)"
                rows={2}
                disabled={loading}
              />
              <button
                className="btn-glow btn-send"
                onClick={() => sendMessage()}
                disabled={loading || !input.trim()}
              >
                {loading ? (
                  <span className="btn-send__loading">
                    <span className="btn-send__spinner" />
                    Writing
                  </span>
                ) : (
                  <>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/></svg>
                    Generate
                  </>
                )}
              </button>
            </div>
            <p className="input-area__hint">
              Press <kbd>Enter</kbd> to generate · <kbd>Shift</kbd>+<kbd>Enter</kbd> for new line
            </p>
          </div>

          {/* FOOTER */}
          <footer className="footer">
            <div className="footer__inner">
              <p className="footer__brand">Nightmare Script</p>
              <p className="footer__copy">© 2026 Horror Story AI Agent · Built by Rashmi Sharma</p>
              <div className="footer__links">
                <span>Generate</span>
                <span className="footer__dot">·</span>
                <span>Archive</span>
                <span className="footer__dot">·</span>
                <span>Share</span>
              </div>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}
