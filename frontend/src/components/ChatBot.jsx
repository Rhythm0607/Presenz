import React, { useState, useRef, useEffect } from "react";
import axios from "axios";
import { Send, Terminal, Database, MessageSquare, ShieldAlert, Sparkles, ChevronDown, ChevronUp } from "lucide-react";

export default function ChatBot() {
  const [messages, setMessages] = useState([
    {
      sender: "bot",
      text: "Hello! I am your AI Attendance Analytics assistant. Ask me questions about student registrations or attendance records using natural language.\n\nExamples:\n• 'How many students are enrolled in Computer Science?'\n• 'List all students who were late or absent this week.'\n• 'Show me the attendance details for student STU12345.'",
      sql: "",
      results: null
    }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const chatEndRef = useRef(null);

  // Auto scroll to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userMessage = input.trim();
    setInput("");
    
    // Add user message to state
    setMessages(prev => [...prev, { sender: "user", text: userMessage }]);
    setLoading(true);

    try {
      const response = await axios.post("http://localhost:8000/chat/query", {
        question: userMessage
      });

      const { answer, sql, results } = response.data;

      // Add assistant response to state
      setMessages(prev => [...prev, {
        sender: "bot",
        text: answer,
        sql: sql,
        results: results
      }]);

    } catch (err) {
      console.error("Chat error:", err);
      let errMsg = "Failed to query the database. Please ensure the backend server and LLM are running.";
      if (err.response?.data?.detail) {
        errMsg = `Error: ${err.response.data.detail}`;
      }
      setMessages(prev => [...prev, {
        sender: "bot",
        text: errMsg,
        error: true
      }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="glass-panel rounded-2xl border border-glass-border overflow-hidden h-[600px] flex flex-col">
      {/* Chat header */}
      <div className="p-4 border-b border-glass-border bg-slate-950/20 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-purple-500/10 text-purple-400 rounded-xl border border-purple-500/15">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-white text-sm">Ask AI Analytics</h3>
            <p className="text-[10px] text-slate-500">Query the attendance system using Natural Language</p>
          </div>
        </div>
        <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 px-2.5 py-1 rounded-lg">
          <Database className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-[9px] text-slate-400 font-semibold font-mono">SQLite/Postgres</span>
        </div>
      </div>

      {/* Message History Viewport */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-slate-950/5">
        {messages.map((msg, index) => (
          <div key={index} className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] rounded-2xl p-4 text-sm leading-relaxed border ${
              msg.sender === "user" 
                ? "bg-purple-600 text-white border-purple-500/25 rounded-tr-none shadow-lg shadow-purple-600/10" 
                : msg.error
                  ? "bg-red-500/5 border-red-500/15 text-red-400 rounded-tl-none flex gap-2.5"
                  : "bg-slate-900/80 border-slate-800 text-slate-200 rounded-tl-none shadow-md"
            }`}>
              {msg.error && <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />}
              
              <div className="whitespace-pre-line font-medium leading-relaxed">{msg.text}</div>
              
              {/* Bot Meta Blocks (SQL Query & Raw Results Table) */}
              {msg.sender === "bot" && !msg.error && (msg.sql || (msg.results && msg.results.length > 0)) && (
                <div className="mt-4 pt-3 border-t border-slate-800/80 space-y-3.5">
                  {/* SQL query collapse display */}
                  {msg.sql && <SQLCollapse sql={msg.sql} />}

                  {/* Tabular data results */}
                  {msg.results && msg.results.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[10px] font-bold text-slate-500 tracking-wider uppercase flex items-center gap-1 font-sans">
                        <Database className="w-3 h-3" /> Query Results ({msg.results.length} rows)
                      </p>
                      <div className="overflow-x-auto rounded-lg border border-slate-800/80">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-slate-950/40 border-b border-slate-800 font-bold text-slate-400">
                              {Object.keys(msg.results[0]).map((key) => (
                                <th key={key} className="py-2 px-3 capitalize font-mono text-[10px]">
                                  {key.replace("_", " ")}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/40 bg-slate-950/10">
                            {msg.results.slice(0, 10).map((row, rIdx) => (
                              <tr key={rIdx} className="hover:bg-slate-900/30">
                                {Object.values(row).map((val, cIdx) => (
                                  <td key={cIdx} className="py-2 px-3 text-slate-300 font-mono text-[11px] truncate max-w-[150px]">
                                    {val === null ? <span className="text-slate-600">null</span> : String(val)}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        {msg.results.length > 10 && (
                          <div className="bg-slate-950/20 text-[10px] text-slate-500 py-1.5 px-3 text-center border-t border-slate-800 font-sans">
                            Showing top 10 records. Query returned {msg.results.length} total rows.
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl rounded-tl-none p-4 shadow-md flex items-center gap-3">
              <div className="flex space-x-1.5">
                <div className="w-2.5 h-2.5 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                <div className="w-2.5 h-2.5 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                <div className="w-2.5 h-2.5 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
              </div>
              <span className="text-xs text-slate-400 font-medium">AI is scanning database schemas and executing query...</span>
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Input bar */}
      <form onSubmit={handleSendMessage} className="p-4 border-t border-glass-border bg-slate-950/20 flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask a question about database..."
          disabled={loading}
          className="flex-1 bg-slate-900 border border-slate-800 rounded-xl py-2.5 px-4 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-500 transition disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="px-5 py-2.5 bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white rounded-xl font-bold flex items-center justify-center gap-1.5 transition shadow-md shadow-purple-600/10"
        >
          <Send className="w-4 h-4" /> Send
        </button>
      </form>
    </div>
  );
}

// SQL query collapse block component
function SQLCollapse({ sql }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950/30">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-3 py-2 text-left text-[10px] font-bold text-slate-400 hover:text-white transition uppercase tracking-wider font-sans bg-slate-950/15"
      >
        <span className="flex items-center gap-1.5 font-mono">
          <Terminal className="w-3.5 h-3.5 text-purple-400" /> Compiled SQL statement
        </span>
        {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
      </button>
      {open && (
        <div className="p-3 border-t border-slate-800 bg-slate-950/80 overflow-x-auto text-[11px] font-mono text-purple-300 whitespace-pre-wrap leading-relaxed">
          {sql}
        </div>
      )}
    </div>
  );
}
