import { useState, useRef, useEffect, useCallback } from "react";
import {
  Send, GraduationCap, User, BookOpen, DollarSign, BookMarked,
  Calendar, Clock, Building2, Phone, Trash2, Home, Bus, Bot, Menu, X,
} from "lucide-react";

interface ChatMessage {
  id: string;
  role: "user" | "bot";
  text: string;
  timestamp: Date;
  isStreaming?: boolean;
}

const WELCOME_TEXT =
  "Assalamu Alaikum!\n\nWelcome to IQRA University Intelligent AI Assistant.\n\nI can help you with admissions, fee structure, scholarships, transport, hostel facilities, campus services, programs, GPA/CGPA, AI & CS guidance, examinations, internships and complete student guidance.\n\nHow may I assist you today?";

const QUICK_ACTIONS = [
  { label: "Admissions", icon: GraduationCap, query: "What is the admission process at IQRA University?" },
  { label: "Fee Structure", icon: DollarSign, query: "What is the fee structure at IQRA University?" },
  { label: "Programs", icon: BookMarked, query: "What programs and courses are offered at IQRA University?" },
  { label: "Scholarships", icon: BookOpen, query: "Tell me about scholarships available at IQRA University" },
  { label: "Hostel", icon: Home, query: "Tell me about hostel facility at IQRA University" },
  { label: "Transport", icon: Bus, query: "Tell me about transport service at IQRA University" },
  { label: "Exam Schedule", icon: Calendar, query: "What is the exam schedule and grading system?" },
  { label: "Timetable", icon: Clock, query: "What are the class timings and semester system?" },
  { label: "Campus Services", icon: Building2, query: "What campus services and labs are available?" },
  { label: "Contact", icon: Phone, query: "What is the contact information for IQRA University?" },
] as const;

const SUGGESTED_QUESTIONS = [
  "Admission Process",
  "Scholarships",
  "Hostel Facility",
  "Transport Service",
  "Fee Structure",
] as const;

function uid(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function fmtTime(d: Date): string {
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good Morning";
  if (h < 17) return "Good Afternoon";
  return "Good Evening";
}

function makeWelcome(): ChatMessage {
  return { id: "welcome", role: "bot", text: WELCOME_TEXT, timestamp: new Date() };
}

function MessageBubble({ msg }: { msg: ChatMessage }) {
  const isBot = msg.role === "bot";
  return (
    <div className={`msg-row ${isBot ? "msg-row--bot" : "msg-row--user"}`}>
      {isBot && (
        <div className="avatar avatar--bot">
          <img src="/pic.png" alt="IQRA AI" className="bot-avatar-img"
            onError={(e) => { e.currentTarget.src = "https://cdn-icons-png.flaticon.com/512/4712/4712109.png"; }} />
        </div>
      )}
      <div className={`msg-body ${isBot ? "msg-body--bot" : "msg-body--user"}`}>
        <div className={`bubble ${isBot ? "bubble--bot" : "bubble--user"} ${msg.isStreaming ? "bubble--streaming" : ""}`}>
          <p className="msg-text">{msg.text}{msg.isStreaming && <span style={{ opacity: 0.6, marginLeft: 2 }}>▋</span>}</p>
        </div>
        <div className={`msg-meta ${!isBot ? "msg-meta--user" : ""}`}>
          <time>{fmtTime(msg.timestamp)}</time>
          {!isBot && <span className="tick">✓✓</span>}
        </div>
      </div>
      {!isBot && (
        <div className="avatar avatar--user">
          <User size={15} />
        </div>
      )}
    </div>
  );
}

function TypingIndicator() {
  return (
    <div className="msg-row msg-row--bot">
      <div className="avatar avatar--bot">
        <img src="/pic.png" alt="AI" className="bot-avatar-img"
          onError={(e) => { e.currentTarget.src = "https://cdn-icons-png.flaticon.com/512/4712/4712109.png"; }} />
      </div>
      <div className="msg-body msg-body--bot">
        <div className="bubble bubble--bot bubble--typing">
          <span className="typing-dot" />
          <span className="typing-dot" />
          <span className="typing-dot" />
        </div>
        <div className="typing-labels">
          <span>IQRA AI is typing</span>
          <span className="typing-sep">•</span>
          <span>Thinking...</span>
        </div>
      </div>
    </div>
  );
}

export default function ChatPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([makeWelcome()]);
  const [isPending, setIsPending] = useState(false);
  const [inputValue, setInputValue] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [conversationId, setConversationId] = useState<number | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, isPending]);
  useEffect(() => { inputRef.current?.focus(); }, []);
  useEffect(() => {
    const handleResize = () => { if (window.innerWidth >= 768) setSidebarOpen(false); };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const sendMessage = useCallback(async (text: string): Promise<void> => {
    const trimmed = text.trim();
    if (!trimmed || isPending) return;

    const userMessage: ChatMessage = { id: uid(), role: "user", text: trimmed, timestamp: new Date() };
    setMessages((prev) => [...prev, userMessage]);
    setInputValue("");
    setIsPending(true);
    setSidebarOpen(false);

    try {
      let convId = conversationId;

      if (!convId) {
        const title = trimmed.length > 50 ? trimmed.slice(0, 50) + "..." : trimmed;
        const res = await fetch("https://iqra-chatbot-production.up.railway.app/api/gemini/conversations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title }),
        });
        if (!res.ok) throw new Error("Failed to create conversation");
        const conv = await res.json();
        convId = conv.id;
        setConversationId(conv.id);
      }

      const streamRes = await fetch(`https://iqra-chatbot-production.up.railway.app/api/gemini/conversations/${convId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: trimmed }),
      });

      if (!streamRes.ok) throw new Error("Failed to send message");

      const botMsgId = uid();
      setMessages((prev) => [...prev, { id: botMsgId, role: "bot", text: "", timestamp: new Date(), isStreaming: true }]);
      setIsPending(false);

      if (streamRes.body) {
        const reader = streamRes.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let fullText = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              try {
                const data = JSON.parse(line.slice(6));
                if (data.content) {
                  fullText += data.content;
                  const snapshot = fullText;
                  setMessages((prev) => prev.map((m) => m.id === botMsgId ? { ...m, text: snapshot } : m));
                }
                if (data.done) {
                  setMessages((prev) => prev.map((m) => m.id === botMsgId ? { ...m, isStreaming: false } : m));
                }
                if (data.error) {
                  setMessages((prev) => prev.map((m) => m.id === botMsgId ? { ...m, text: data.error, isStreaming: false } : m));
                }
              } catch { /* ignore parse errors */ }
            }
          }
        }
        setMessages((prev) => prev.map((m) => m.id === botMsgId ? { ...m, isStreaming: false } : m));
      }
    } catch {
      setIsPending(false);
      setMessages((prev) => [
        ...prev,
        {
          id: uid(), role: "bot",
          text: "I'm sorry, I encountered an error. Please try again.\n\nHelpline: 021-111-264-264\nEmail: info@iqra.edu.pk",
          timestamp: new Date(),
        },
      ]);
    }
  }, [isPending, conversationId]);

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(inputValue);
    }
  }

  function clearChat() {
    setMessages([makeWelcome()]);
    setInputValue("");
    setIsPending(false);
    setSidebarOpen(false);
    setConversationId(null);
    inputRef.current?.focus();
  }

  const today = new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });

  return (
    <>
      {sidebarOpen && <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} />}
      <div className="chatbot-root">
        <aside className={`sidebar ${sidebarOpen ? "sidebar--open" : ""}`}>
          <button className="sidebar-close-btn" onClick={() => setSidebarOpen(false)}><X size={20} /></button>
          <div className="sidebar-top-banner">
            <img src="/campus.jpg" alt="IQRA Campus" className="sidebar-campus-img"
              onError={(e) => { e.currentTarget.src = "https://images.unsplash.com/photo-1562774053-701939374585?q=80&w=1200&auto=format&fit=crop"; }} />
            <div className="sidebar-overlay" />
            
          </div>
          <div className="sidebar-header"><span className="sidebar-title">Quick Actions</span></div>
          <div className="sidebar-nav">
            {QUICK_ACTIONS.map(({ label, icon: Icon, query }) => (
              <button key={label} className="quick-btn" onClick={() => sendMessage(query)} disabled={isPending}>
                <span className="quick-btn__icon"><Icon size={16} /></span>
                <span className="quick-btn__label">{label}</span>
              </button>
            ))}
          </div>
          <div className="sidebar-footer">
            <button className="clear-btn" onClick={clearChat}><Trash2 size={14} /><span>Clear Chat</span></button>
          </div>
        </aside>

        <div className="main">
          <header className="chat-header">
            <div className="chat-header__brand">
              <button className="hamburger-btn" onClick={() => setSidebarOpen(true)}><Menu size={22} /></button>
              <div className="iu-logo-wrapper">
                <img src="/LOGO.png" alt="IQRA University" className="real-logo"
                  onError={(e) => { e.currentTarget.src = "https://upload.wikimedia.org/wikipedia/en/thumb/0/0f/Iqra_University_logo.png/220px-Iqra_University_logo.png"; }} />
              </div>
              <div>
                <div className="chat-header__title">IQRA University AI Assistant</div>
                <div className="chat-header__subtitle">Smart Student Support System</div>
                <div className="chat-header__status"><span className="status-dot" /><span>Online • Available 24/7</span></div>
              </div>
            </div>
            <div className="chat-header__badge"><Bot size={13} /><span>AI Powered</span></div>
          </header>

          <section className="welcome-section">
            <div className="welcome-top">
              <div className="welcome-left">
                <div className="welcome-script">Welcome to</div>
                <h1 className="welcome-title">IQRA UNIVERSITY</h1>
                <div className="welcome-divider" />
                <div className="platform-badge"><span>✦</span>Intelligent Student Assistance Platform<span>✦</span></div>
                <p className="welcome-subtitle">Your 24/7 AI assistant for admissions, academics, campus life, facilities, policies and student guidance.</p>
              </div>
              <div className="welcome-date">{today}</div>
            </div>
          </section>

          <main className="messages-area">
            <div className="date-sep"><span>Today — {getGreeting()}</span></div>
            {messages.length <= 1 && (
              <div className="suggested-questions">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button key={q} onClick={() => sendMessage(q)} disabled={isPending}>{q}</button>
                ))}
              </div>
            )}
            {messages.map((msg) => <MessageBubble key={msg.id} msg={msg} />)}
            {isPending && <TypingIndicator />}
            <div ref={bottomRef} />
          </main>

          <div className="input-area">
            <div className="input-row">
              <input
                id="chat-input" ref={inputRef} type="text" className="chat-input"
                placeholder="Ask anything about IQRA University..."
                value={inputValue} onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown} disabled={isPending} autoComplete="off" maxLength={500}
              />
              <button className="send-btn" onClick={() => sendMessage(inputValue)} disabled={isPending || !inputValue.trim()}>
                <Send size={18} />
              </button>
            </div>
          </div>

          <footer className="chat-footer">
            <div className="footer-left">© 2026 IQRA University. All Rights Reserved.</div>
            <div className="footer-links">
              <a href="https://www.iqra.edu.pk" target="_blank" rel="noreferrer">Website</a>
              <a href="https://www.facebook.com/IUMainCampus/" target="_blank" rel="noreferrer">Facebook</a>
              <a href="https://www.instagram.com/iqra_university/" target="_blank" rel="noreferrer">Instagram</a>
              <a href="https://www.linkedin.com/school/iqra-university-official/people" target="_blank" rel="noreferrer">LinkedIn</a>
            </div>
          </footer>
        </div>
      </div>
    </>
  );
}
