import React from "react";

export default function StatCard({ title, value, subtext, icon: Icon, color = "purple" }) {
  const glowClass = 
    color === "purple" ? "neon-glow-purple border-indigo-100" :
    color === "blue" ? "neon-glow-blue border-sky-100" :
    color === "green" ? "neon-glow-green border-emerald-100" :
    "border-slate-100";

  const iconColorClass = 
    color === "purple" ? "text-indigo-600 bg-indigo-50" :
    color === "blue" ? "text-sky-600 bg-sky-50" :
    color === "green" ? "text-emerald-600 bg-emerald-50" :
    "text-slate-600 bg-slate-50";

  return (
    <div className={`glass-card p-6 rounded-2xl border transition-all duration-300 hover:shadow-md hover:scale-[1.01] ${glowClass}`}>
      <div className="flex justify-between items-start">
        <div>
          <p className="text-xs font-semibold text-slate-500 tracking-wider uppercase">{title}</p>
          <h3 className="text-3xl font-extrabold mt-2.5 text-slate-800 font-sans">{value}</h3>
          {subtext && <p className="text-xs text-slate-400 mt-1.5">{subtext}</p>}
        </div>
        <div className={`p-3 rounded-xl ${iconColorClass}`}>
          <Icon className="w-5.5 h-5.5" />
        </div>
      </div>
    </div>
  );
}
