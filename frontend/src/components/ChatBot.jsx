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
    <div className="glass-panel rounded-2xl border border-glass-border overflow-hidden h-[600px] flex flex-col bg-white">
      {/* Chat header */}
      <div className="p-4 border-b border-slate-200 bg-slate-50/50 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl border border-indigo-100">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-slate-800 text-sm">Ask AI Analytics</h3>
            <p className="text-[10px] text-slate-500">Query the attendance system using Natural Language</p>
          </div>
        </div>
        <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-lg">
          <Database className="w-3.5 h-3.5 text-slate-450" />
          <span className="text-[9px] text-slate-500 font-bold font-mono">SQLite/Postgres</span>
        </div>
      </div>

      {/* Message History Viewport */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-slate-50/30">
        {messages.map((msg, index) => (
          <div key={index} className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] rounded-2xl p-4 text-sm leading-relaxed border ${
              msg.sender === "user" 
                ? "bg-indigo-600 text-white border-indigo-500/20 rounded-tr-none shadow-sm" 
                : msg.error
                  ? "bg-red-50 border-red-200 text-red-655 rounded-tl-none flex gap-2.5"
                  : "bg-white border-slate-200 text-slate-700 rounded-tl-none shadow-sm"
            }`}>
              {msg.error && <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />}
              
              <div className="whitespace-pre-line font-medium leading-relaxed">{msg.text}</div>
              
              {/* Bot Meta Blocks (SQL Query & Raw Results Table) */}
              {msg.sender === "bot" && !msg.error && (msg.sql || (msg.results && msg.results.length > 0)) && (
                <div className="mt-4 pt-3 border-t border-slate-200 space-y-3.5">
                  {/* SQL query collapse display */}
                  {msg.sql && <SQLCollapse sql={msg.sql} />}
 
                  {/* Tabular data results */}
                  {msg.results && msg.results.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[10px] font-bold text-slate-450 tracking-wider uppercase flex items-center gap-1 font-sans">
                        <Database className="w-3 h-3 text-slate-400" /> Query Results ({msg.results.length} rows)
                      </p>
                      <div className="overflow-x-auto rounded-lg border border-slate-200">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 font-bold text-slate-500">
                              {Object.keys(msg.results[0]).map((key) => (
                                <th key={key} className="py-2 px-3 capitalize font-mono text-[10px]">
                                  {key.replace("_", " ")}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 bg-white">
                            {msg.results.slice(0, 10).map((row, rIdx) => (
                              <tr key={rIdx} className="hover:bg-slate-50/50">
                                {Object.values(row).map((val, cIdx) => (
                                  <td key={cIdx} className="py-2 px-3 text-slate-650 font-mono text-[11px] truncate max-w-[150px]">
                                    {val === null ? <span className="text-slate-400">null</span> : String(val)}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        {msg.results.length > 10 && (
                          <div className="bg-slate-55 text-[10px] text-slate-500 py-1.5 px-3 text-center border-t border-slate-200 font-sans">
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
            <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-none p-4 shadow-sm flex items-center gap-3">
              <div className="flex space-x-1.5">
                <div className="w-2.5 h-2.5 bg-indigo-650 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                <div className="w-2.5 h-2.5 bg-indigo-650 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                <div className="w-2.5 h-2.5 bg-indigo-650 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
              </div>
              <span className="text-xs text-slate-500 font-semibold">AI is scanning database schemas and executing query...</span>
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Input bar */}
      <form onSubmit={handleSendMessage} className="p-4 border-t border-slate-200 bg-slate-50/30 flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask a question about database..."
          disabled={loading}
          className="flex-1 bg-white border border-slate-200 rounded-xl py-2.5 px-4 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-indigo-500 transition disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-550 disabled:opacity-40 text-white rounded-xl font-bold flex items-center justify-center gap-1.5 transition shadow-sm"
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
    <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-3 py-2 text-left text-[10px] font-bold text-slate-500 hover:text-slate-800 transition uppercase tracking-wider font-sans bg-slate-100/50"
      >
        <span className="flex items-center gap-1.5 font-mono">
          <Terminal className="w-3.5 h-3.5 text-indigo-600" /> Compiled SQL statement
        </span>
        {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
      </button>
      {open && (
        <div className="p-3 border-t border-slate-200 bg-white overflow-x-auto text-[11px] font-mono text-indigo-700 whitespace-pre-wrap leading-relaxed">
          {sql}
        </div>
      )}
    </div>
  );
}
