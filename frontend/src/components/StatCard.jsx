import React from "react";

export default function StatCard({ title, value, subtext, icon: Icon, color = "purple" }) {
  const glowClass = 
    color === "purple" ? "neon-glow-purple border-purple-500/20" :
    color === "blue" ? "neon-glow-blue border-blue-500/20" :
    color === "green" ? "neon-glow-green border-green-500/20" :
    "border-slate-500/20";

  const iconColorClass = 
    color === "purple" ? "text-purple-400 bg-purple-500/10" :
    color === "blue" ? "text-blue-400 bg-blue-500/10" :
    color === "green" ? "text-green-400 bg-green-500/10" :
    "text-slate-400 bg-slate-500/10";

  return (
    <div className={`glass-card p-6 rounded-2xl border transition-all duration-300 hover:scale-[1.02] ${glowClass}`}>
      <div className="flex justify-between items-start">
        <div>
          <p className="text-sm font-medium text-slate-400 tracking-wide uppercase">{title}</p>
          <h3 className="text-3xl font-bold mt-2 text-white font-sans">{value}</h3>
          {subtext && <p className="text-xs text-slate-500 mt-1">{subtext}</p>}
        </div>
        <div className={`p-3 rounded-xl ${iconColorClass}`}>
          <Icon className="w-6 h-6" />
        </div>
      </div>
    </div>
  );
}
